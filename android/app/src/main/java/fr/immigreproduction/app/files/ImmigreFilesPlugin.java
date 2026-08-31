package fr.immigreproduction.app.files;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.pdf.PdfDocument;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;

@CapacitorPlugin(name = "ImmigreFiles")
public final class ImmigreFilesPlugin extends Plugin {
    @PluginMethod
    public void savePng(PluginCall call) {
        String filename = call.getString("filename", "passeport-immigre.png")
            .replaceAll("[^A-Za-z0-9._-]", "-");
        String destination = call.getString("destination", "files");
        if (!"files".equals(destination) && !"gallery".equals(destination)) {
            call.reject("Destination d'enregistrement inconnue");
            return;
        }
        String encoded = call.getString("data", "");
        if (encoded.isEmpty()) {
            call.reject("PNG du passeport manquant");
            return;
        }

        final byte[] bytes;
        try {
            bytes = Base64.decode(encoded, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("PNG du passeport invalide");
            return;
        }

        try {
            Uri savedUri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? saveWithMediaStore(filename, bytes, destination, "image/png")
                : saveToAppDirectory(filename, bytes, destination);
            if (savedUri == null) {
                call.reject("Dossier Android indisponible");
                return;
            }
            JSObject result = new JSObject();
            result.put("saved", true);
            result.put("uri", savedUri.toString());
            result.put("destination", destination);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Enregistrement du passeport impossible");
        }
    }

    @PluginMethod
    public void savePdf(PluginCall call) {
        String filename = call.getString("filename", "passeport-immigre.pdf")
            .replaceAll("[^A-Za-z0-9._-]", "-");
        if (!filename.toLowerCase().endsWith(".pdf")) filename += ".pdf";
        String encoded = call.getString("data", "");
        if (encoded.isEmpty()) {
            call.reject("PNG du passeport manquant");
            return;
        }

        final byte[] png;
        try {
            png = Base64.decode(encoded, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("PNG du passeport invalide");
            return;
        }

        Bitmap passport = BitmapFactory.decodeByteArray(png, 0, png.length);
        if (passport == null) {
            call.reject("Image du passeport illisible");
            return;
        }

        try {
            byte[] pdf = renderLandscapePdf(passport);
            Uri savedUri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? saveWithMediaStore(filename, pdf, "files", "application/pdf")
                : saveToAppDirectory(filename, pdf, "files");
            if (savedUri == null) {
                call.reject("Dossier de téléchargement Android indisponible");
                return;
            }
            JSObject result = new JSObject();
            result.put("saved", true);
            result.put("uri", savedUri.toString());
            result.put("destination", "files");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Génération du PDF impossible");
        } finally {
            passport.recycle();
        }
    }

    private byte[] renderLandscapePdf(Bitmap passport) throws Exception {
        final int pageWidth = 1920;
        final int pageHeight = 1080;
        PdfDocument document = new PdfDocument();
        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PdfDocument.Page page = document.startPage(new PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create());
            Canvas canvas = page.getCanvas();
            canvas.drawColor(Color.BLACK);
            float scale = Math.min((float) pageWidth / passport.getWidth(), (float) pageHeight / passport.getHeight());
            float width = passport.getWidth() * scale;
            float height = passport.getHeight() * scale;
            float left = (pageWidth - width) / 2f;
            float top = (pageHeight - height) / 2f;
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
            canvas.drawBitmap(passport, null, new android.graphics.RectF(left, top, left + width, top + height), paint);
            document.finishPage(page);
            document.writeTo(output);
            return output.toByteArray();
        } finally {
            document.close();
        }
    }

    private Uri saveWithMediaStore(String filename, byte[] bytes, String destination, String mimeType) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
        values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
        boolean gallery = "gallery".equals(destination);
        values.put(MediaStore.Downloads.RELATIVE_PATH, (gallery ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS) + "/Immigré App");
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri collection = gallery
            ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        Uri uri = resolver.insert(collection, values);
        if (uri == null) return null;
        try (OutputStream output = resolver.openOutputStream(uri)) {
            if (output == null) throw new IllegalStateException("Flux de sortie indisponible");
            output.write(bytes);
        } catch (Exception error) {
            resolver.delete(uri, null, null);
            throw error;
        }
        ContentValues published = new ContentValues();
        published.put(MediaStore.Downloads.IS_PENDING, 0);
        resolver.update(uri, published, null, null);
        return uri;
    }

    private Uri saveToAppDirectory(String filename, byte[] bytes, String destination) throws Exception {
        Context context = getContext();
        File directory = context.getExternalFilesDir("gallery".equals(destination)
            ? Environment.DIRECTORY_PICTURES
            : Environment.DIRECTORY_DOWNLOADS);
        if (directory == null) return null;
        if (!directory.exists() && !directory.mkdirs()) return null;
        File file = new File(directory, filename);
        try (FileOutputStream output = new FileOutputStream(file, false)) {
            output.write(bytes);
        }
        return FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
    }
}
