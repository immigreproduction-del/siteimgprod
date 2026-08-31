package fr.immigreproduction.app.files;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "ImmigreFiles")
public final class ImmigreFilesPlugin extends Plugin {
    @PluginMethod
    public void savePng(PluginCall call) {
        String filename = call.getString("filename", "passeport-immigre.png")
            .replaceAll("[^A-Za-z0-9._-]", "-");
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
                ? saveWithMediaStore(filename, bytes)
                : saveToAppDownloads(filename, bytes);
            if (savedUri == null) {
                call.reject("Dossier de téléchargement Android indisponible");
                return;
            }
            JSObject result = new JSObject();
            result.put("saved", true);
            result.put("uri", savedUri.toString());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Enregistrement du passeport impossible");
        }
    }

    private Uri saveWithMediaStore(String filename, byte[] bytes) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
        values.put(MediaStore.Downloads.MIME_TYPE, "image/png");
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Immigré App");
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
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

    private Uri saveToAppDownloads(String filename, byte[] bytes) throws Exception {
        Context context = getContext();
        File directory = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (directory == null) return null;
        if (!directory.exists() && !directory.mkdirs()) return null;
        File file = new File(directory, filename);
        try (FileOutputStream output = new FileOutputStream(file, false)) {
            output.write(bytes);
        }
        return FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);
    }
}
