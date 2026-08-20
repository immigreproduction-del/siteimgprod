package fr.immigreproduction.app.notifications;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

import fr.immigreproduction.app.MainActivity;
import fr.immigreproduction.app.R;

public final class ImmigreFirebaseMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL_ID = "immigre_social_fcm";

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
        displayNotification(title, body, url, tag);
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

    private void displayNotification(String title, String body, String url, String tag) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;
        createChannel();
        Intent intent = new Intent(this, MainActivity.class)
            .putExtra("immigre_push_url", url.startsWith("/social-app/") ? url : "/social-app/")
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            tag.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        NotificationCompat.Builder notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_immigre)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_SOCIAL);
        NotificationManagerCompat.from(this).notify(tag, tag.hashCode(), notification.build());
    }
}
