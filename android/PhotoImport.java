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
    static final int MAX_FILES = 4;
    private static final int MAX_BYTES = 32_000_000;

    // Some document providers return a pipe with no declared length.
    private static boolean withinBudget(ContentResolver resolver, Uri uri) throws IOException {
        try (android.content.res.AssetFileDescriptor fd = resolver.openAssetFileDescriptor(uri,"r")) {
            if (fd == null) return false;
            long length = fd.getLength();
            if (length >= 0) return length <= MAX_BYTES;
            try (InputStream input = fd.createInputStream()) {
                byte[] buffer = new byte[65536];
                int total = 0;
                while (total <= MAX_BYTES) {
                    int n = input.read(buffer,0,Math.min(buffer.length,MAX_BYTES+1-total));
                    if (n < 0) return true;
                    if (n == 0) return false;
                    total += n;
                }
                return false;
            }
        }
    }

    private static final class UseOriginal extends RuntimeException {}
    private static final class TooLarge extends RuntimeException {}

    // Android's image codecs can read camera formats that WebView cannot.
    // Keep ordinary web images untouched for EXIF, transparency and maker notes.
    static Uri prepare(Context context, Uri selected) {
        ContentResolver resolver = context.getContentResolver();
        try {
            if (!withinBudget(resolver,selected)) return null;
        } catch (IOException | RuntimeException unavailable) {
            return null;
        }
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
            Bitmap bitmap = ImageDecoder.decodeBitmap(source,(decoder,info,src) -> {
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int width=info.getSize().getWidth(), height=info.getSize().getHeight();
                if (width>8192 || height>8192 || (long)width*height>32_000_000)
                    throw new TooLarge();
                // A provider may label an original camera JPEG as generic binary.
                // Route it unchanged through the same web checks as other JPEGs.
                if ("image/jpeg".equals(info.getMimeType())) throw new UseOriginal();
                double ratio=Math.min(1.0, Math.min(6000.0/Math.max(width,height),
                    Math.sqrt(12000000.0/((double)width*height))));
                if (ratio<1) decoder.setTargetSize(Math.max(1,(int)(width*ratio)),
                    Math.max(1,(int)(height*ratio)));
            });
            try {
                File image = PhotoProvider.newImage(context);
                try (OutputStream stream = new FileOutputStream(image)) {
                    if (!bitmap.compress(Bitmap.CompressFormat.JPEG,98,stream))
                        throw new IOException("Could not convert image");
                }
                copyDetails(resolver,selected,image);
                return PhotoProvider.uriFor(image);
            } finally {
                bitmap.recycle();
            }
        } catch (UseOriginal jpeg) {
            return selected;
        } catch (TooLarge limit) {
            return null; // Never retry a rejected conversion via WebView.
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
