package fr.immigreproduction.app.notifications;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;
import androidx.core.content.ContextCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

import fr.immigreproduction.app.AppActivity;
import fr.immigreproduction.app.R;
import fr.immigreproduction.app.RemoteImages;

public final class ImmigreFirebaseMessagingService extends FirebaseMessagingService {
    static final String CHANNEL_ID = "immigre_social_fcm";
    static final int ACCENT = 0xFFE0B45C;

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        getSharedPreferences("immigre_fcm", MODE_PRIVATE).edit().putString("token", token).apply();
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        super.onMessageReceived(message);
        Map<String, String> data = message.getData();
        String title = safe(data.get("title"), "Immigré App");
        String body = safe(data.get("body"), "Nouvelle notification");
        String url = safe(data.get("url"), "/social-app/");
        String tag = safe(data.get("tag"), "immigre-app");
        displayNotification(title, body, url, tag, data);
    }

    private String safe(String value, String fallback) {
        return value == null || value.trim().isEmpty() ? fallback : value.trim();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Immigré App",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Notifications sociales, mentions et rappels Immigré App");
        channel.enableVibration(true);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    static PendingIntent openIntent(Context context, String tag, String url) {
        Intent intent = new Intent(context, AppActivity.class)
            .putExtra("immigre_push_url", url != null && url.startsWith("/social-app/") ? url : "/social-app/")
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(context, tag.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void displayNotification(String title, String body, String url, String tag, Map<String, String> data) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;
        createChannel();
        NotificationCompat.Builder notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_immigre)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(openIntent(this, tag, url))
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_SOCIAL);
        Bitmap avatar = RemoteImages.round(data.get("image"), 192);
        if (avatar != null) notification.setLargeIcon(avatar);
        String postId = safe(data.get("postId"), "");
        if ("reply".equals(data.get("actions")) && !postId.isEmpty()) {
            String commentId = safe(data.get("commentId"), "");
            RemoteInput input = new RemoteInput.Builder(NotificationActionReceiver.KEY_REPLY).setLabel("Ta réponse").build();
            notification.addAction(new NotificationCompat.Action.Builder(R.drawable.ic_stat_immigre, "Répondre",
                NotificationActionReceiver.intent(this, NotificationActionReceiver.ACTION_REPLY, tag, postId, commentId, url))
                .addRemoteInput(input).setAllowGeneratedReplies(true).build());
            notification.addAction(new NotificationCompat.Action.Builder(R.drawable.ic_stat_immigre, "Keur",
                NotificationActionReceiver.intent(this, NotificationActionReceiver.ACTION_LIKE, tag, postId, commentId, url)).build());
        }
        NotificationManagerCompat.from(this).notify(tag, tag.hashCode(), notification.build());
    }
}
