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
                    .setType("image/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true)
                    .putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp"});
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
                for(int i=0;i<clip.getItemCount();i++) files.add(clip.getItemAt(i).getUri());
            } else files.add(data.getData());
        }
        files.removeIf(u -> u == null || !"content".equals(u.getScheme()) ||
            "com.deani77.framenotes.share".equals(u.getAuthority()));
        picker.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
        picker = null;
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
                    if (encoded.length()>6_666_668) throw new IOException();
                    byte[] bytes = Base64.decode(encoded,Base64.NO_WRAP);
                    if (bytes.length<1_000_000 || bytes.length>5_000_000 || bytes[0]!=-1 || bytes[1]!=-40 || bytes[2]!=-1) throw new IOException();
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
