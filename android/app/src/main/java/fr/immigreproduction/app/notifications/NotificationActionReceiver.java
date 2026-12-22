package fr.immigreproduction.app.notifications;

import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.CookieManager;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import fr.immigreproduction.app.BuildConfig;
import fr.immigreproduction.app.R;

/** « Répondre » et « Keur » depuis une notification, avec la session déjà ouverte dans l'app. */
public final class NotificationActionReceiver extends BroadcastReceiver {
    static final String ACTION_REPLY = "fr.immigreproduction.app.notifications.REPLY";
    static final String ACTION_LIKE = "fr.immigreproduction.app.notifications.LIKE";
    static final String KEY_REPLY = "reply";

    static PendingIntent intent(Context context, String action, String tag, String postId, String commentId, String url) {
        Intent intent = new Intent(context, NotificationActionReceiver.class).setAction(action)
            .putExtra("tag", tag).putExtra("postId", postId).putExtra("commentId", commentId).putExtra("url", url);
        // Android doit pouvoir y glisser le texte tapé : cet intent-là, et lui seul, est modifiable.
        int mutability = ACTION_REPLY.equals(action)
            ? (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0)
            : PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, (tag + action).hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | mutability);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String tag = intent.getStringExtra("tag");
        String postId = intent.getStringExtra("postId");
        String commentId = intent.getStringExtra("commentId");
        if (tag == null || postId == null || postId.isEmpty()) return;
        boolean reply = ACTION_REPLY.equals(intent.getAction());
        Bundle input = reply ? RemoteInput.getResultsFromIntent(intent) : null;
        CharSequence typed = input == null ? null : input.getCharSequence(KEY_REPLY);
        String text = typed == null ? "" : typed.toString().trim();
        if (reply && text.isEmpty()) return;
        Context app = context.getApplicationContext();
        String cookie = CookieManager.getInstance().getCookie(BuildConfig.SITE_URL);
        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                boolean sent = send(cookie, body(reply, postId, commentId, text));
                finish(app, tag, sent, reply, text, intent.getStringExtra("url"));
            } finally {
                pending.finish();
            }
        }, "immigre-notification").start();
    }

    private static JSONObject body(boolean reply, String postId, String commentId, String text) {
        boolean onComment = commentId != null && !commentId.isEmpty();
        try {
            JSONObject body = new JSONObject();
            if (reply) {
                body.put("action", "add-post-comment").put("postId", postId).put("body", text);
                if (onComment) body.put("parentCommentId", commentId);
            } else if (onComment) body.put("action", "toggle-comment-reaction").put("commentId", commentId).put("reaction", "keur");
            else body.put("action", "toggle-post-reaction").put("postId", postId).put("reaction", "keur");
            return body;
        } catch (Exception impossible) {
            return new JSONObject();
        }
    }

    private static boolean send(String cookie, JSONObject body) {
        if (cookie == null || cookie.isEmpty()) return false;
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(BuildConfig.SITE_URL + "/api/community").openConnection();
            connection.setRequestMethod("POST");
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(5000);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Origin", BuildConfig.SITE_URL);
            connection.setRequestProperty("Cookie", cookie);
            try (OutputStream output = connection.getOutputStream()) {
                output.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
            return connection.getResponseCode() == 200;
        } catch (Exception error) {
            return false;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    @SuppressWarnings("MissingPermission")
    private static void finish(Context context, String tag, boolean sent, boolean reply, String text, String url) {
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        if (!manager.areNotificationsEnabled()) return;
        // Sans nouvelle notification, Android laisse tourner la roue de « Répondre » pour toujours.
        NotificationCompat.Builder done = new NotificationCompat.Builder(context, ImmigreFirebaseMessagingService.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_immigre)
            .setColor(ImmigreFirebaseMessagingService.ACCENT)
            .setContentTitle(sent ? (reply ? "Réponse envoyée" : "Keur envoyé") : (reply ? "Réponse non envoyée" : "Keur non envoyé"))
            .setContentText(sent ? (reply ? text : "Ta réaction est partie.") : (reply ? "« " + text + " » Touche pour ouvrir l’app." : "Touche pour ouvrir l’app."))
            .setContentIntent(ImmigreFirebaseMessagingService.openIntent(context, tag, url))
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .setSilent(true);
        if (sent) done.setTimeoutAfter(3000L);
        manager.notify(tag, tag.hashCode(), done.build());
    }
}
