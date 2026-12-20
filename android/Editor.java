package com.deani77.framenotes;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public final class Editor extends Activity {
    private static final String MEDIA_LOCATION = android.Manifest.permission.ACCESS_MEDIA_LOCATION;
    private static final int PHOTO_LOCATION_REQUEST = 21;
    private List<Uri> pendingSelection;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            web.setOnApplyWindowInsetsListener((v,insets) -> {
                android.graphics.Insets bars = insets.getInsets(android.view.WindowInsets.Type.systemBars()
                    | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return insets;
            });
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
                startActivityForResult(pick,1);
                return true;
            }
        });
        web.addJavascriptInterface(new Export(),"FrameNotes");
        web.loadUrl("file:///android_asset/editor.html");
    }

    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if (code != 1 || picker == null) return;
        List<Uri> files = new ArrayList<>();
        if (result == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) {
                if (clip.getItemCount()>PhotoImport.MAX_FILES) {
                    android.widget.Toast.makeText(this,"Choose up to 4 photos at a time.",android.widget.Toast.LENGTH_LONG).show();
                    deliver(files);
                    return;
                }
                for(int i=0;i<clip.getItemCount();i++) files.add(clip.getItemAt(i).getUri());
            } else files.add(data.getData());
        }
        files.removeIf(u -> u == null || !"content".equals(u.getScheme()) ||
            "com.deani77.framenotes.share".equals(u.getAuthority()));
        if (files.isEmpty()) {
            deliver(files);
            return;
        }
        if (hasPhotoLocation()) {
            openSelection(files);
        } else if (!getPreferences(MODE_PRIVATE).getBoolean("askedPhotoLocation",false)) {
            pendingSelection = files;
            new android.app.AlertDialog.Builder(this)
                .setTitle("Use the place recorded in your photos?")
                .setMessage("Photo Frame reads GPS saved in selected pictures to suggest a place offline. Exports omit precise coordinates unless you choose to keep them. You can also type a name. Your current location is never used.")
                .setPositiveButton("Continue",(dialog,button) -> {
                    getPreferences(MODE_PRIVATE).edit().putBoolean("askedPhotoLocation",true).apply();
                    requestPermissions(new String[]{MEDIA_LOCATION},PHOTO_LOCATION_REQUEST);
                })
                .setNegativeButton("Skip",(dialog,button) -> resumeSelection())
                .setOnCancelListener(dialog -> resumeSelection()).show();
        } else {
            openSelection(files);
        }
    }

    private boolean hasPhotoLocation() {
        return checkSelfPermission(MEDIA_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==PHOTO_LOCATION_REQUEST) resumeSelection();
    }

    private void resumeSelection() {
        List<Uri> files=pendingSelection;
        pendingSelection=null;
        if(files!=null && picker!=null) openSelection(files);
    }

    private void openSelection(List<Uri> files) {
        boolean original = hasPhotoLocation();
        worker.execute(() -> {
            List<Uri> originals=new ArrayList<>();
            for(Uri file:files) {
                if(isDestroyed()) return;
                Uri selected = original ? originalIfReadable(file) : file;
                Uri prepared=PhotoImport.prepare(this,selected);
                if(prepared!=null) originals.add(prepared);
            }
            runOnUiThread(() -> {
                if(originals.size()<files.size())
                    android.widget.Toast.makeText(this,"Skipped unreadable or oversized photos. Maximum 32 MB, 32 megapixels and 8192 pixels per side.",android.widget.Toast.LENGTH_LONG).show();
                deliver(originals);
            });
        });
    }

    private Uri originalIfReadable(Uri selected) {
        // Convert only the selected document. A provider may deny access to
        // the mapped MediaStore URI even when the document itself is readable.
        try {
            Uri media = MediaStore.AUTHORITY.equals(selected.getAuthority())
                    ? selected : MediaStore.getMediaUri(this,selected);
            if(media!=null && MediaStore.AUTHORITY.equals(media.getAuthority())) {
                Uri original=MediaStore.setRequireOriginal(media);
                try(InputStream input=getContentResolver().openInputStream(original)) {
                    if(input!=null && input.read()!=-1) return original;
                }
            }
        } catch(IOException | RuntimeException ignored) {
            // Cloud documents and some SAF providers only expose a normal stream.
        }
        return selected;
    }

    private void deliver(List<Uri> files) {
        if(picker==null || isDestroyed()) return;
        ValueCallback<Uri[]> callback=picker;
        picker=null;
        callback.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
    }

    private void finishExport(String error) {
        runOnUiThread(() -> {
            if (!isDestroyed()) web.evaluateJavascript("window.exportFinished("+JSONObject.quote(error)+")",null);
        });
    }

    public final class Export {
        @JavascriptInterface public void exportJPEG(String action,String encoded) {
            worker.execute(() -> {
                try {
                    if (encoded.length()>42_666_668) throw new IOException();
                    byte[] bytes = Base64.decode(encoded,Base64.NO_WRAP);
                    if (bytes.length<3 || bytes.length>32_000_000 || bytes[0]!=-1 || bytes[1]!=-40 || bytes[2]!=-1) throw new IOException();
                    if ("save".equals(action)) {
                        save(bytes);
                        finishExport("");
                    } else if ("share".equals(action)) {
                        Uri uri = PhotoProvider.prepare(Editor.this,bytes);
                        runOnUiThread(() -> {
                            Intent send = new Intent(Intent.ACTION_SEND).setType("image/jpeg")
                                .putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            send.setClipData(ClipData.newRawUri("Frame Notes",uri));
                            startActivity(Intent.createChooser(send,"Share photo"));
                            finishExport("");
                        });
                    } else throw new IOException();
                } catch(Exception error) { finishExport("Unable to export JPEG. Check available storage."); }
            });
        }
    }

    private void save(byte[] bytes) throws IOException {
        ContentResolver resolver = getContentResolver();
        ContentValues values = new ContentValues();
        values.put("_display_name","FrameNotes-"+System.currentTimeMillis()+".jpg");
        values.put("mime_type","image/jpeg");
        values.put("relative_path","Pictures/Frame Notes");
        values.put("is_pending",1);
        Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,values);
        if (uri == null) throw new IOException();
        try {
            try (OutputStream out = resolver.openOutputStream(uri)) { out.write(bytes); }
            values.clear();
            values.put("is_pending",0);
            if (resolver.update(uri,values,null,null)!=1) throw new IOException();
        } catch(Exception e) {
            resolver.delete(uri,null,null);
            throw new IOException(e);
        }
    }

    @Override protected void onDestroy() {
        worker.shutdown();
        web.destroy();
        super.onDestroy();
    }
}
