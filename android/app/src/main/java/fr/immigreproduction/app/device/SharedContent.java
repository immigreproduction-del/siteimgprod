package fr.immigreproduction.app.device;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/** Photo, vidéo, texte ou lien envoyé vers Immigré depuis une autre app. */
public final class SharedContent {
    static final int MAX_FILES = 4;
    static final long MAX_BYTES = 50L * 1024L * 1024L;

    static final class Item {
        final File file;
        final String name;
        final String type;
        Item(File file, String name, String type) { this.file = file; this.name = name; this.type = type; }
    }

    final String text;
    final List<Item> items = new ArrayList<>();
    int refused;

    private SharedContent(String text) { this.text = text; }

    public static void receive(Context context, Intent intent, Runnable ready) {
        Context app = context.getApplicationContext();
        List<Uri> uris = uris(intent);
        CharSequence body = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String text = body == null ? "" : body.toString().trim();
        SharedContent content = new SharedContent(text.length() > 700 ? text.substring(0, 700) : text);
        // La copie peut durer (vidéo) : jamais sur le fil de l'écran.
        new Thread(() -> {
            File folder = new File(app.getCacheDir(), "shared");
            clear(folder);
            for (Uri uri : uris) {
                Item item = content.items.size() < MAX_FILES ? copy(app, uri, folder, content.items.size()) : null;
                if (item == null) content.refused += 1;
                else content.items.add(item);
            }
            if (content.text.isEmpty() && content.items.isEmpty() && content.refused == 0) return;
            LaunchInbox.setShared(content);
            new Handler(Looper.getMainLooper()).post(ready);
        }, "immigre-share").start();
    }

    @SuppressWarnings("deprecation")
    private static List<Uri> uris(Intent intent) {
        List<Uri> result = new ArrayList<>();
        boolean typed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU;
        if (Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction())) {
            ArrayList<Uri> many = typed ? intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri.class) : intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (many != null) result.addAll(many);
        } else {
            Uri one = typed ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class) : intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (one != null) result.add(one);
        }
        return result;
    }

    private static Item copy(Context context, Uri uri, File folder, int index) {
        // Seulement content:// et jamais nos propres fichiers : une autre app pourrait sinon faire publier un fichier privé.
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) return null;
        String authority = uri.getAuthority();
        if (authority == null || authority.contains(context.getPackageName())) return null;
        ContentResolver resolver = context.getContentResolver();
        String type = resolver.getType(uri);
        if (type == null || !(type.startsWith("image/") || type.startsWith("video/"))) return null;
        if (!folder.exists() && !folder.mkdirs()) return null;
        File target = new File(folder, "media-" + index);
        try (InputStream input = resolver.openInputStream(uri); OutputStream output = new FileOutputStream(target)) {
            if (input == null) return null;
            byte[] buffer = new byte[64 * 1024];
            long total = 0L;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > MAX_BYTES) { target.delete(); return null; }
                output.write(buffer, 0, read);
            }
            return total == 0L ? null : new Item(target, name(resolver, uri, index), type);
        } catch (Exception error) {
            target.delete();
            return null;
        }
    }

    private static String name(ContentResolver resolver, Uri uri, int index) {
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) return cursor.getString(0);
        } catch (RuntimeException ignored) {
        }
        return "partage-" + (index + 1);
    }

    private static void clear(File folder) {
        File[] files = folder.listFiles();
        if (files != null) for (File file : files) file.delete();
    }
}
