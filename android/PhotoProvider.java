package com.deani77.framenotes;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.UUID;

public final class PhotoProvider extends ContentProvider {
    static Uri prepare(Context context,byte[] data) throws IOException {
        File file = newImage(context);
        try(FileOutputStream out = new FileOutputStream(file)){out.write(data);}
        return uriFor(file);
    }
    static File newImage(Context context) {
        File dir = new File(context.getCacheDir(),"shared");
        dir.mkdirs();
        File[] files = dir.listFiles();
        if(files!=null) for(File old:files)
            if(old.lastModified()<System.currentTimeMillis()-86400000L) old.delete();
        return new File(dir,UUID.randomUUID()+".jpg");
    }
    static Uri uriFor(File file) {
        return Uri.parse("content://com.deani77.framenotes.share/"+file.getName());
    }
    private File file(Uri uri) {
        String name = uri.getLastPathSegment();
        if(name==null || !name.matches("(?:reduced-)?[0-9a-f-]{36}[.]jpg")) throw new IllegalArgumentException();
        return new File(new File(getContext().getCacheDir(),"shared"),name);
    }
    public boolean onCreate(){return true;}
    public String getType(Uri uri){return "image/jpeg";}
    public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if(!"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri uri,String[] columns,String where,String[] args,String sort) {
        if(columns==null) columns=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor cursor=new MatrixCursor(columns);
        MatrixCursor.RowBuilder row=cursor.newRow();
        File image=file(uri);
        for(String col:columns) row.add(OpenableColumns.SIZE.equals(col)?image.length():
            OpenableColumns.DISPLAY_NAME.equals(col)?image.getName():null);
        return cursor;
    }
    public Uri insert(Uri uri,ContentValues v){throw new UnsupportedOperationException();}
    public int delete(Uri uri,String s,String[] a){throw new UnsupportedOperationException();}
    public int update(Uri uri,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
}
