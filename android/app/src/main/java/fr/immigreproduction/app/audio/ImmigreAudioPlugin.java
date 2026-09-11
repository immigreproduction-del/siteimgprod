package fr.immigreproduction.app.audio;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import fr.immigreproduction.app.BuildConfig;

@CapacitorPlugin(name = "ImmigreAudio")
public final class ImmigreAudioPlugin extends Plugin {
    private boolean receiverRegistered;
    private boolean sessionStarted;

    private final BroadcastReceiver mediaCommandReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String command = intent.getStringExtra(ImmigrePlaybackService.EXTRA_COMMAND);
            if (command == null || command.isEmpty()) return;
            JSObject payload = new JSObject();
            payload.put("command", command);
            if (intent.hasExtra(ImmigrePlaybackService.EXTRA_COMMAND_POSITION)) {
                payload.put("position", intent.getLongExtra(ImmigrePlaybackService.EXTRA_COMMAND_POSITION, 0L));
            }
            notifyListeners("mediaCommand", payload, true);
        }
    };

    @Override
    public void load() {
        registerCommandReceiver();
    }

    private void registerCommandReceiver() {
        if (receiverRegistered) return;
        ContextCompat.registerReceiver(
            getContext(),
            mediaCommandReceiver,
            new IntentFilter(ImmigrePlaybackService.ACTION_MEDIA_COMMAND),
            ContextCompat.RECEIVER_NOT_EXPORTED
        );
        receiverRegistered = true;
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        JSObject capabilities = new JSObject();
        capabilities.put("engineVersion", 6);
        capabilities.put("appVersionCode", BuildConfig.VERSION_CODE);
        capabilities.put("appVersionName", BuildConfig.VERSION_NAME);
        capabilities.put("backgroundPlayback", true);
        capabilities.put("systemControls", true);
        capabilities.put("nativeAudioStable", false);
        capabilities.put("systemSessionStable", true);
        call.resolve(capabilities);
    }

    @PluginMethod
    public void initialize(PluginCall call) {
        registerCommandReceiver();
        call.resolve();
    }

    @PluginMethod
    public void updateSession(PluginCall call) {
        try {
            Intent intent = new Intent(getContext(), ImmigrePlaybackService.class)
                .setAction(ImmigrePlaybackService.ACTION_UPDATE)
                .putExtra(ImmigrePlaybackService.EXTRA_TITLE, call.getString("title", "Immigre Production"))
                .putExtra(ImmigrePlaybackService.EXTRA_ARTIST, call.getString("artist", "Immigre App"))
                .putExtra(ImmigrePlaybackService.EXTRA_ARTWORK, call.getString("artwork", ""))
                .putExtra(ImmigrePlaybackService.EXTRA_PLAYING, call.getBoolean("playing", false))
                .putExtra(ImmigrePlaybackService.EXTRA_POSITION, Math.max(0L, call.getLong("position", 0L)))
                .putExtra(ImmigrePlaybackService.EXTRA_DURATION, Math.max(0L, call.getLong("duration", 0L)));
            if (sessionStarted) getContext().startService(intent);
            else {
                ContextCompat.startForegroundService(getContext(), intent);
                sessionStarted = true;
            }
            call.resolve();
        } catch (Throwable error) {
            call.reject("Session Android indisponible", new Exception(error));
        }
    }

    @PluginMethod
    public void stopSession(PluginCall call) {
        try {
            getContext().startService(
                new Intent(getContext(), ImmigrePlaybackService.class)
                    .setAction(ImmigrePlaybackService.ACTION_STOP)
            );
            sessionStarted = false;
            call.resolve();
        } catch (Throwable error) {
            call.reject("Impossible d'arreter la session Android", new Exception(error));
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (receiverRegistered) {
            try { getContext().unregisterReceiver(mediaCommandReceiver); }
            catch (IllegalArgumentException ignored) {}
            receiverRegistered = false;
        }
        super.handleOnDestroy();
    }
}
