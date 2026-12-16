package com.deani77.framenotes;

import android.content.ContentResolver;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.media.ExifInterface;
import android.net.Uri;
import java.io.*;
import java.util.Locale;

final class PhotoImport {
    private PhotoImport() {}

    // Android's image codecs can read camera formats that WebView cannot.
    // Keep ordinary web images untouched for EXIF, transparency and maker notes.
    static Uri prepare(Context context, Uri selected) {
        ContentResolver resolver = context.getContentResolver();
        try {
            String mime = resolver.getType(selected);
            if (mime!=null) {
                switch (mime.toLowerCase(Locale.ROOT)) {
                    case "image/jpeg": case "image/jpg": case "image/png":
                    case "image/gif": case "image/webp": case "image/bmp":
                        return selected;
                }
            }
            ImageDecoder.Source source = ImageDecoder.createSource(resolver,selected);
            boolean[] reduced = {false};
            Bitmap bitmap = ImageDecoder.decodeBitmap(source,(decoder,info,src) -> {
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int width=info.getSize().getWidth(), height=info.getSize().getHeight();
                double ratio=Math.min(1.0, Math.min(6000.0/Math.max(width,height),
                    Math.sqrt(12000000.0/((double)width*height))));
                reduced[0] = ratio<1;
                if (ratio<1) decoder.setTargetSize(Math.max(1,(int)(width*ratio)),
                    Math.max(1,(int)(height*ratio)));
            });
            try {
                File image = PhotoProvider.newImage(context);
                if (reduced[0]) image = new File(image.getParentFile(),"reduced-"+image.getName());
                try (OutputStream stream = new FileOutputStream(image)) {
                    if (!bitmap.compress(Bitmap.CompressFormat.JPEG,98,stream))
                        throw new IOException("Could not convert image");
                }
                copyDetails(resolver,selected,image);
                return PhotoProvider.uriFor(image);
            } finally {
                bitmap.recycle();
            }
        } catch (IOException | RuntimeException unsupported) {
            // Let WebView try the selected file if Android's decoder cannot read it.
            return selected;
        }
    }

    private static void copyDetails(ContentResolver resolver,Uri uri,File image) {
        // ImageDecoder has already applied rotation. Only copy editor inputs.
        try (InputStream in=resolver.openInputStream(uri)) {
            if(in==null)return;
            ExifInterface src=new ExifInterface(in);
            ExifInterface dst=new ExifInterface(image);
            for(String key:new String[]{"Make","Model","LensModel","PhotographicSensitivity",
                    "ISOSpeedRatings","FNumber","ExposureTime","FocalLength","DateTimeOriginal",
                    "DateTimeDigitized","GPSLatitude","GPSLatitudeRef","GPSLongitude","GPSLongitudeRef"}){
                String value=src.getAttribute(key);
                if(value!=null) dst.setAttribute(key,value);
            }
            dst.saveAttributes();
        } catch(IOException | RuntimeException ignored) {
            // Metadata is optional and some providers return a single-use stream.
        }
    }
}
