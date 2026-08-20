package fr.immigreproduction.app.notifications;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.messaging.FirebaseMessaging;

import fr.immigreproduction.app.MainActivity;
import fr.immigreproduction.app.R;

@CapacitorPlugin(
    name = "ImmigreNotifications",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public final class ImmigreNotificationsPlugin extends Plugin {
    private static final String CHANNEL_ID = "immigre_social_fcm";
    private static final int TEST_NOTIFICATION_ID = 1207;

    @Override
    public void load() {
        createNotificationChannel();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Immigre App",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Alertes sociales et rappels d'Immigre App");
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    private boolean runtimePermissionGranted() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private JSObject statusPayload() {
        boolean runtimeGranted = runtimePermissionGranted();
        boolean systemEnabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        PermissionState permissionState = getPermissionState("notifications");
        JSObject result = new JSObject();
        result.put("supported", true);
        result.put("granted", runtimeGranted && systemEnabled);
        result.put("permission", runtimeGranted && systemEnabled
            ? "granted"
            : permissionState == PermissionState.PROMPT || permissionState == PermissionState.PROMPT_WITH_RATIONALE
                ? "prompt"
                : "denied");
        result.put("systemEnabled", systemEnabled);
        return result;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(statusPayload());
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        createNotificationChannel();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || runtimePermissionGranted()) {
            call.resolve(statusPayload());
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationPermissionResult");
    }

    @PermissionCallback
    private void notificationPermissionResult(PluginCall call) {
        call.resolve(statusPayload());
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void getToken(PluginCall call) {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (!task.isSuccessful() || task.getResult() == null || task.getResult().isEmpty()) {
                call.reject("Impossible de récupérer le jeton Firebase Android", task.getException());
                return;
            }
            JSObject result = new JSObject();
            result.put("token", task.getResult());
            call.resolve(result);
        });
    }

    @PluginMethod
    public void testNotification(PluginCall call) {
        if (!runtimePermissionGranted() || !NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            call.reject("Autorise d'abord les notifications Android");
            return;
        }
        createNotificationChannel();
        PendingIntent contentIntent = PendingIntent.getActivity(
            getContext(),
            0,
            new Intent(getContext(), MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        NotificationCompat.Builder notification = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_immigre)
            .setContentTitle("Immigre App")
            .setContentText("Tout fonctionne : les notifications Android sont activees.")
            .setContentIntent(contentIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH);
        NotificationManagerCompat.from(getContext()).notify(TEST_NOTIFICATION_ID, notification.build());
        JSObject result = new JSObject();
        result.put("delivered", true);
        call.resolve(result);
    }
}
