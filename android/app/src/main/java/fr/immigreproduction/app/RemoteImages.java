package fr.immigreproduction.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Shader;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Pochettes et photos de profil, téléchargées hors de l'écran et rendues rondes. */
public final class RemoteImages {
    private static final int MAX_BYTES = 3 * 1024 * 1024;

    private RemoteImages() {}

    /** À appeler hors du fil principal. Renvoie null au moindre doute. */
    public static Bitmap round(String address, int size) {
        try {
            String full = address != null && address.startsWith("/") ? BuildConfig.SITE_URL + address : address;
            if (full == null || !(full.startsWith("https://") || full.startsWith(BuildConfig.SITE_URL + "/"))) return null;
            HttpURLConnection connection = (HttpURLConnection) new URL(full).openConnection();
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(5000);
            try (InputStream input = connection.getInputStream()) {
                ByteArrayOutputStream output = new ByteArrayOutputStream();
                byte[] buffer = new byte[16 * 1024];
                int read;
                while ((read = input.read(buffer)) != -1) {
                    output.write(buffer, 0, read);
                    if (output.size() > MAX_BYTES) return null;
                }
                return crop(output.toByteArray(), size);
            } finally {
                connection.disconnect();
            }
        } catch (Exception | OutOfMemoryError error) {
            return null;
        }
    }

    private static Bitmap crop(byte[] bytes, int size) {
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        int smallest = Math.min(options.outWidth, options.outHeight);
        if (smallest <= 0) return null;
        options.inJustDecodeBounds = false;
        options.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, smallest / size)));
        Bitmap source = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (source == null) return null;
        float scale = size / (float) Math.min(source.getWidth(), source.getHeight());
        Matrix matrix = new Matrix();
        matrix.setScale(scale, scale);
        matrix.postTranslate((size - source.getWidth() * scale) / 2f, (size - source.getHeight() * scale) / 2f);
        BitmapShader shader = new BitmapShader(source, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        shader.setLocalMatrix(matrix);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        paint.setShader(shader);
        Bitmap result = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        new Canvas(result).drawCircle(size / 2f, size / 2f, size / 2f, paint);
        return result;
    }
}
