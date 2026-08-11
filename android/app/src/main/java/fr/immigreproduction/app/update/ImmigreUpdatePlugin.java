package fr.immigreproduction.app.update;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;

import fr.immigreproduction.app.BuildConfig;

@CapacitorPlugin(name = "ImmigreUpdate")
public final class ImmigreUpdatePlugin extends Plugin {
    private long activeDownloadId = -1L;
    private File activeDownloadFile;
    private boolean receiverRegistered;
    private final Handler downloadHandler = new Handler(Looper.getMainLooper());

    private final Runnable downloadPoller = new Runnable() {
        @Override
        public void run() {
            if (activeDownloadId < 0L) return;
            DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager == null) return;
            try (Cursor cursor = manager.query(new DownloadManager.Query().setFilterById(activeDownloadId))) {
                if (cursor == null || !cursor.moveToFirst()) {
                    downloadHandler.postDelayed(this, 750L);
                    return;
                }
                int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                long downloaded = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                long total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                if (status == DownloadManager.STATUS_SUCCESSFUL) {
                    launchInstaller(getContext(), manager, activeDownloadId);
                    return;
                }
                if (status == DownloadManager.STATUS_FAILED) {
                    int reason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                    emitUpdateState("failed", downloaded, total, reason);
                    activeDownloadId = -1L;
                    return;
                }
                emitUpdateState("downloading", downloaded, total, 0);
                downloadHandler.postDelayed(this, 750L);
            } catch (RuntimeException error) {
                emitUpdateState("failed", 0L, 0L, -1);
                activeDownloadId = -1L;
            }
        }
    };

    private final BroadcastReceiver downloadReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            long completedId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
            if (completedId != activeDownloadId) return;
            DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
            if (manager != null) launchInstaller(context, manager, completedId);
        }
    };

    private void emitUpdateState(String status, long downloaded, long total, int reason) {
        JSObject payload = new JSObject();
        payload.put("status", status);
        payload.put("downloaded", Math.max(0L, downloaded));
        payload.put("total", Math.max(0L, total));
        payload.put("reason", reason);
        notifyListeners("updateState", payload, true);
    }

    private void launchInstaller(Context context, DownloadManager manager, long downloadId) {
        downloadHandler.removeCallbacks(downloadPoller);
        Uri apkUri = null;
        if (activeDownloadFile != null && activeDownloadFile.exists()) {
            try {
                apkUri = FileProvider.getUriForFile(
                    context,
                    context.getPackageName() + ".fileprovider",
                    activeDownloadFile
                );
            } catch (IllegalArgumentException ignored) {
            }
        }
        if (apkUri == null) apkUri = manager.getUriForDownloadedFile(downloadId);
        if (apkUri == null) {
            emitUpdateState("failed", 0L, 0L, -2);
            activeDownloadId = -1L;
            return;
        }
        try {
            Intent installer = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(apkUri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installer.setClipData(ClipData.newRawUri("Mise à jour Immigré App", apkUri));
            if (installer.resolveActivity(context.getPackageManager()) == null) {
                emitUpdateState("failed", 0L, 0L, -4);
                return;
            }
            emitUpdateState("installing", 0L, 0L, 0);
            context.startActivity(installer);
        } catch (RuntimeException error) {
            emitUpdateState("failed", 0L, 0L, -3);
        } finally {
            activeDownloadId = -1L;
        }
    }

    @PluginMethod
    public void getVersion(PluginCall call) {
        JSObject result = new JSObject();
        result.put("versionCode", BuildConfig.VERSION_CODE);
        result.put("versionName", BuildConfig.VERSION_NAME);
        call.resolve(result);
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        String url = call.getString("url", "");
        String filename = call.getString("filename", "Immigre-App-update.apk")
            .replaceAll("[^A-Za-z0-9._-]", "-");
        Uri updateUri;
        try {
            updateUri = Uri.parse(url);
        } catch (RuntimeException error) {
            call.reject("Lien de mise à jour invalide");
            return;
        }
        String updateHost = updateUri.getHost();
        String updatePath = updateUri.getPath();
        boolean trustedUpdate = "https".equalsIgnoreCase(updateUri.getScheme())
            && "immigreprod.pages.dev".equalsIgnoreCase(updateHost)
            && updateUri.getPort() == -1
            && updateUri.getUserInfo() == null
            && updatePath != null
            && updatePath.startsWith("/assets/downloads/")
            && updatePath.endsWith(".apk");
        if (!trustedUpdate) {
            call.reject("Lien de mise à jour invalide");
            return;
        }

        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !context.getPackageManager().canRequestPackageInstalls()) {
            Intent settingsIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + context.getPackageName())
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(settingsIntent);
            JSObject result = new JSObject();
            result.put("requiresPermission", true);
            call.resolve(result);
            return;
        }

        DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            call.reject("Service de téléchargement Android indisponible");
            return;
        }

        if (!receiverRegistered) {
            ContextCompat.registerReceiver(
                context,
                downloadReceiver,
                new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
                ContextCompat.RECEIVER_EXPORTED
            );
            receiverRegistered = true;
        }

        if (activeDownloadId >= 0L) manager.remove(activeDownloadId);
        File downloadDirectory = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (downloadDirectory == null) {
            call.reject("Dossier de téléchargement Android indisponible");
            return;
        }
        activeDownloadFile = new File(downloadDirectory, filename);
        if (activeDownloadFile.exists() && !activeDownloadFile.delete()) {
            call.reject("Ancienne mise à jour impossible à remplacer");
            return;
        }

        DownloadManager.Request request = new DownloadManager.Request(updateUri)
            .setTitle("Mise à jour Immigré App")
            .setDescription("Téléchargement de " + filename)
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(false)
            .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, filename);
        activeDownloadId = manager.enqueue(request);
        downloadHandler.removeCallbacks(downloadPoller);
        downloadHandler.post(downloadPoller);

        JSObject result = new JSObject();
        result.put("started", true);
        result.put("downloadId", activeDownloadId);
        call.resolve(result);
    }

    @Override
    protected void handleOnDestroy() {
        downloadHandler.removeCallbacks(downloadPoller);
        if (receiverRegistered) {
            try {
                getContext().unregisterReceiver(downloadReceiver);
            } catch (IllegalArgumentException ignored) {
            }
            receiverRegistered = false;
        }
        super.handleOnDestroy();
    }
}
