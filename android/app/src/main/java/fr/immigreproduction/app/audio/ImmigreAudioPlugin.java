package fr.immigreproduction.app.audio;

import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

import fr.immigreproduction.app.BuildConfig;

@CapacitorPlugin(name = "ImmigreAudio")
public final class ImmigreAudioPlugin extends Plugin {
    private interface ControllerAction {
        void run(MediaController controller);
    }

    private final Handler progressHandler = new Handler(Looper.getMainLooper());
    private ListenableFuture<MediaController> controllerFuture;
    private MediaController controller;
    private boolean listenerAttached;

    private ListenableFuture<MediaController> ensureControllerFuture() {
        if (controllerFuture == null) {
            SessionToken token = new SessionToken(
                getContext(),
                new android.content.ComponentName(getContext(), ImmigrePlaybackService.class)
            );
            controllerFuture = new MediaController.Builder(getContext(), token).buildAsync();
        }
        return controllerFuture;
    }

    private final Runnable progressTicker = new Runnable() {
        @Override
        public void run() {
            emitState();
            progressHandler.postDelayed(this, 500);
        }
    };

    private final Player.Listener playerListener = new Player.Listener() {
        @Override
        public void onEvents(@NonNull Player player, @NonNull Player.Events events) {
            emitState();
        }

        @Override
        public void onPlayerError(@NonNull PlaybackException error) {
            JSObject payload = new JSObject();
            payload.put("message", error.getMessage() == null ? "Flux audio indisponible" : error.getMessage());
            payload.put("code", error.errorCode);
            notifyListeners("playbackError", payload, true);
            emitState();
        }
    };

    @Override
    public void load() {
        progressHandler.removeCallbacks(progressTicker);
        progressHandler.post(progressTicker);
    }

    private void connectController(PluginCall call) {
        if (controller != null) {
            if (call != null) call.resolve(statePayload());
            return;
        }
        try {
            ListenableFuture<MediaController> future = ensureControllerFuture();
            if (call == null) return;
            future.addListener(() -> {
                try {
                    controller = future.get();
                    attachListener();
                    emitState();
                    call.resolve(statePayload());
                } catch (Exception error) {
                    call.reject("Lecteur Android indisponible", error);
                }
            }, ContextCompat.getMainExecutor(getContext()));
        } catch (Throwable error) {
            if (call != null) call.reject("Lecteur Android indisponible", new Exception(error));
        }
    }

    private void attachListener() {
        if (controller != null && !listenerAttached) {
            controller.addListener(playerListener);
            listenerAttached = true;
        }
    }

    private void withController(PluginCall call, ControllerAction action) {
        if (controller != null) {
            try {
                action.run(controller);
                call.resolve(statePayload());
            } catch (Exception error) {
                call.reject("Commande audio impossible", error);
            }
            return;
        }
        try {
            ListenableFuture<MediaController> future = ensureControllerFuture();
            future.addListener(() -> {
                try {
                    controller = future.get();
                    attachListener();
                    action.run(controller);
                    call.resolve(statePayload());
                } catch (Exception error) {
                    call.reject("Commande audio impossible", error);
                }
            }, ContextCompat.getMainExecutor(getContext()));
        } catch (Throwable error) {
            call.reject("Commande audio impossible", new Exception(error));
        }
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        JSObject capabilities = new JSObject();
        capabilities.put("engineVersion", 2);
        capabilities.put("appVersionCode", BuildConfig.VERSION_CODE);
        capabilities.put("appVersionName", BuildConfig.VERSION_NAME);
        capabilities.put("backgroundPlayback", true);
        capabilities.put("systemControls", true);
        capabilities.put("nativeAudioStable", false);
        call.resolve(capabilities);
    }

    @PluginMethod
    public void initialize(PluginCall call) {
        connectController(call);
    }

    @PluginMethod
    public void setQueue(PluginCall call) {
        JSArray values = call.getArray("tracks", new JSArray());
        int startIndex = Math.max(0, call.getInt("startIndex", 0));
        boolean autoplay = call.getBoolean("autoplay", true);
        boolean shuffle = call.getBoolean("shuffle", false);
        String repeat = call.getString("repeat", "off");
        double volume = call.getDouble("volume", 0.72d);

        List<MediaItem> mediaItems = new ArrayList<>();
        try {
            for (int index = 0; index < values.length(); index += 1) {
                JSONObject value = values.getJSONObject(index);
                String url = value.optString("url", "");
                if (url.isEmpty()) continue;
                String id = value.optString("id", "track-" + index);
                String title = value.optString("title", "Titre Immigré Production");
                String artist = value.optString("artist", "Immigré Production");
                String artwork = value.optString("artwork", "");

                MediaMetadata.Builder metadata = new MediaMetadata.Builder()
                    .setTitle(title)
                    .setArtist(artist)
                    .setAlbumTitle("Immigré App");
                if (!artwork.isEmpty()) metadata.setArtworkUri(Uri.parse(artwork));

                mediaItems.add(new MediaItem.Builder()
                    .setMediaId(id)
                    .setUri(Uri.parse(url))
                    .setMediaMetadata(metadata.build())
                    .build());
            }
        } catch (JSONException error) {
            call.reject("File de lecture invalide", error);
            return;
        }

        if (mediaItems.isEmpty()) {
            call.reject("Aucun flux audio compatible");
            return;
        }
        int safeIndex = Math.min(startIndex, mediaItems.size() - 1);

        withController(call, mediaController -> {
            mediaController.setMediaItems(mediaItems, safeIndex, 0L);
            mediaController.setShuffleModeEnabled(shuffle);
            mediaController.setRepeatMode(repeatMode(repeat));
            mediaController.setVolume((float) Math.max(0d, Math.min(1d, volume)));
            mediaController.prepare();
            if (autoplay) mediaController.play();
        });
    }

    @PluginMethod
    public void play(PluginCall call) { withController(call, Player::play); }

    @PluginMethod
    public void pause(PluginCall call) { withController(call, Player::pause); }

    @PluginMethod
    public void toggle(PluginCall call) {
        withController(call, player -> {
            if (player.isPlaying()) player.pause(); else player.play();
        });
    }

    @PluginMethod
    public void next(PluginCall call) { withController(call, Player::seekToNextMediaItem); }

    @PluginMethod
    public void previous(PluginCall call) {
        withController(call, player -> {
            if (player.getCurrentPosition() > 5000L) player.seekTo(0L);
            else player.seekToPreviousMediaItem();
        });
    }

    @PluginMethod
    public void seek(PluginCall call) {
        long position = Math.max(0L, call.getLong("position", 0L));
        withController(call, player -> player.seekTo(position));
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        double volume = Math.max(0d, Math.min(1d, call.getDouble("volume", 0.72d)));
        withController(call, player -> player.setVolume((float) volume));
    }

    @PluginMethod
    public void setShuffle(PluginCall call) {
        boolean enabled = call.getBoolean("enabled", false);
        withController(call, player -> player.setShuffleModeEnabled(enabled));
    }

    @PluginMethod
    public void setRepeat(PluginCall call) {
        String mode = call.getString("mode", "off");
        withController(call, player -> player.setRepeatMode(repeatMode(mode)));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        withController(call, player -> {
            player.stop();
            player.clearMediaItems();
        });
    }

    @PluginMethod
    public void getState(PluginCall call) { connectController(call); }

    private int repeatMode(String mode) {
        if ("one".equals(mode)) return Player.REPEAT_MODE_ONE;
        if ("all".equals(mode)) return Player.REPEAT_MODE_ALL;
        return Player.REPEAT_MODE_OFF;
    }

    private JSObject statePayload() {
        JSObject state = new JSObject();
        if (controller == null) {
            state.put("ready", false);
            return state;
        }
        MediaItem item = controller.getCurrentMediaItem();
        MediaMetadata metadata = item == null ? null : item.mediaMetadata;
        state.put("ready", true);
        state.put("playing", controller.isPlaying());
        state.put("playbackState", controller.getPlaybackState());
        state.put("mediaId", item == null ? "" : item.mediaId);
        state.put("title", metadata == null || metadata.title == null ? "" : metadata.title.toString());
        state.put("artist", metadata == null || metadata.artist == null ? "" : metadata.artist.toString());
        state.put("artwork", metadata == null || metadata.artworkUri == null ? "" : metadata.artworkUri.toString());
        state.put("index", controller.getCurrentMediaItemIndex());
        state.put("position", Math.max(0L, controller.getCurrentPosition()));
        state.put("duration", Math.max(0L, controller.getDuration()));
        state.put("buffered", Math.max(0L, controller.getBufferedPosition()));
        state.put("volume", controller.getVolume());
        state.put("shuffle", controller.getShuffleModeEnabled());
        state.put("repeatMode", controller.getRepeatMode());
        state.put("hasNext", controller.hasNextMediaItem());
        state.put("hasPrevious", controller.hasPreviousMediaItem());
        return state;
    }

    private void emitState() {
        if (controller == null) return;
        notifyListeners("stateChange", statePayload(), true);
    }

    @Override
    protected void handleOnDestroy() {
        progressHandler.removeCallbacks(progressTicker);
        if (controller != null) {
            controller.removeListener(playerListener);
            controller.release();
            controller = null;
        } else if (controllerFuture != null) {
            MediaController.releaseFuture(controllerFuture);
        }
        listenerAttached = false;
        controllerFuture = null;
        super.handleOnDestroy();
    }
}
