package fr.immigreproduction.app.audio;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;

import androidx.annotation.Nullable;

import fr.immigreproduction.app.AppActivity;
import fr.immigreproduction.app.widget.ImmigreWidget;

public final class ImmigrePlaybackService extends Service {
    public static final String ACTION_UPDATE = "fr.immigreproduction.app.audio.UPDATE";
    public static final String ACTION_STOP = "fr.immigreproduction.app.audio.STOP";
    public static final String ACTION_PLAY = "fr.immigreproduction.app.audio.PLAY";
    public static final String ACTION_PAUSE = "fr.immigreproduction.app.audio.PAUSE";
    public static final String ACTION_TOGGLE = "fr.immigreproduction.app.audio.TOGGLE";
    public static final String ACTION_NEXT = "fr.immigreproduction.app.audio.NEXT";
    public static final String ACTION_PREVIOUS = "fr.immigreproduction.app.audio.PREVIOUS";
    public static final String ACTION_MEDIA_COMMAND = "fr.immigreproduction.app.audio.MEDIA_COMMAND";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_ARTIST = "artist";
    public static final String EXTRA_ARTWORK = "artwork";
    public static final String EXTRA_PLAYING = "playing";
    public static final String EXTRA_POSITION = "position";
    public static final String EXTRA_DURATION = "duration";
    public static final String EXTRA_COMMAND = "command";
    public static final String EXTRA_COMMAND_POSITION = "commandPosition";

    // Lu par le widget : ce qui joue en ce moment, ou null.
    private static volatile NowPlaying nowPlaying;

    public static final class NowPlaying {
        public final String title;
        public final String artist;
        public final String artwork;
        public final boolean playing;

        NowPlaying(String title, String artist, String artwork, boolean playing) {
            this.title = title;
            this.artist = artist;
            this.artwork = artwork;
            this.playing = playing;
        }
    }

    public static NowPlaying nowPlaying() { return nowPlaying; }

    private void shareWithWidget(NowPlaying next) {
        NowPlaying before = nowPlaying;
        boolean same = before == next || (before != null && next != null && before.playing == next.playing
            && before.title.equals(next.title) && before.artwork.equals(next.artwork));
        if (same) return;
        nowPlaying = next;
        ImmigreWidget.refreshAll(this);
    }

    private static final String CHANNEL_ID = "immigre_playback";
    private static final int NOTIFICATION_ID = 487;
    private MediaSession mediaSession;
    private String title = "Immigre Production";
    private String artist = "Immigre App";
    private String artwork = "";
    private boolean playing;
    private long position;
    private long duration;
    private long positionUpdatedAt;
    private final Handler progressHandler = new Handler(Looper.getMainLooper());
    private final Runnable progressTicker = new Runnable() {
        @Override public void run() {
            if (!playing || mediaSession == null) return;
            updatePlaybackState();
            publishNotification();
            progressHandler.postDelayed(this, 750L);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        mediaSession = new MediaSession(this, "ImmigrePlayback");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { dispatchCommand("play"); }
            @Override public void onPause() { dispatchCommand("pause"); }
            @Override public void onSkipToNext() { dispatchCommand("next"); }
            @Override public void onSkipToPrevious() { dispatchCommand("previous"); }
            @Override public void onSeekTo(long requestedPosition) { dispatchSeek(requestedPosition); }
        });
        mediaSession.setActive(true);
        positionUpdatedAt = SystemClock.elapsedRealtime();
        updateSessionState();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_UPDATE : intent.getAction();
        if (ACTION_STOP.equals(action)) {
            progressHandler.removeCallbacks(progressTicker);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_PLAY.equals(action)) dispatchCommand("play");
        else if (ACTION_PAUSE.equals(action)) dispatchCommand("pause");
        else if (ACTION_TOGGLE.equals(action)) dispatchCommand(playing ? "pause" : "play");
        else if (ACTION_NEXT.equals(action)) dispatchCommand("next");
        else if (ACTION_PREVIOUS.equals(action)) dispatchCommand("previous");
        else if (intent != null) {
            title = intent.getStringExtra(EXTRA_TITLE) == null ? title : intent.getStringExtra(EXTRA_TITLE);
            artist = intent.getStringExtra(EXTRA_ARTIST) == null ? artist : intent.getStringExtra(EXTRA_ARTIST);
            artwork = intent.getStringExtra(EXTRA_ARTWORK) == null ? artwork : intent.getStringExtra(EXTRA_ARTWORK);
            boolean nextPlaying = intent.getBooleanExtra(EXTRA_PLAYING, playing);
            position = Math.max(0L, intent.getLongExtra(EXTRA_POSITION, position));
            duration = Math.max(0L, intent.getLongExtra(EXTRA_DURATION, duration));
            if (duration > 0L) position = Math.min(position, duration);
            playing = nextPlaying;
            positionUpdatedAt = SystemClock.elapsedRealtime();
            if (intent.hasExtra(EXTRA_TITLE)) shareWithWidget(new NowPlaying(title, artist, artwork, playing));
        }
        updateSessionState();
        syncProgressTicker();
        startForeground(NOTIFICATION_ID, buildNotification());
        return START_STICKY;
    }

    private void dispatchCommand(String command) {
        commitCurrentPosition();
        if ("play".equals(command)) playing = true;
        if ("pause".equals(command)) playing = false;
        positionUpdatedAt = SystemClock.elapsedRealtime();
        Intent broadcast = new Intent(ACTION_MEDIA_COMMAND)
            .setPackage(getPackageName())
            .putExtra(EXTRA_COMMAND, command);
        sendBroadcast(broadcast);
        if (nowPlaying != null) shareWithWidget(new NowPlaying(title, artist, artwork, playing));
        updateSessionState();
        syncProgressTicker();
        publishNotification();
    }

    private void dispatchSeek(long requestedPosition) {
        position = Math.max(0L, requestedPosition);
        if (duration > 0L) position = Math.min(position, duration);
        positionUpdatedAt = SystemClock.elapsedRealtime();
        Intent broadcast = new Intent(ACTION_MEDIA_COMMAND)
            .setPackage(getPackageName())
            .putExtra(EXTRA_COMMAND, "seek")
            .putExtra(EXTRA_COMMAND_POSITION, position);
        sendBroadcast(broadcast);
        updateSessionState();
        publishNotification();
    }

    private void updateSessionState() {
        if (mediaSession == null) return;
        updatePlaybackState();
        MediaMetadata.Builder metadata = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadata.METADATA_KEY_ALBUM, "Immigre App")
            .putLong(MediaMetadata.METADATA_KEY_DURATION, duration);
        if (!artwork.isEmpty()) metadata.putString(MediaMetadata.METADATA_KEY_ART_URI, artwork);
        mediaSession.setMetadata(metadata.build());
    }

    private void updatePlaybackState() {
        if (mediaSession == null) return;
        long actions = PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_SEEK_TO;
        mediaSession.setPlaybackState(new PlaybackState.Builder()
            .setActions(actions)
            .setState(
                playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                currentPosition(),
                playing ? 1f : 0f,
                SystemClock.elapsedRealtime()
            )
            .build());
    }

    private long currentPosition() {
        long current = position;
        if (playing && positionUpdatedAt > 0L) {
            current += Math.max(0L, SystemClock.elapsedRealtime() - positionUpdatedAt);
        }
        return duration > 0L ? Math.min(current, duration) : Math.max(0L, current);
    }

    private void commitCurrentPosition() {
        position = currentPosition();
        positionUpdatedAt = SystemClock.elapsedRealtime();
    }

    private void syncProgressTicker() {
        progressHandler.removeCallbacks(progressTicker);
        if (playing) progressHandler.postDelayed(progressTicker, 1000L);
    }

    private void publishNotification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification());
    }

    private int notificationProgressMaximum() {
        return duration > 0L ? (int) Math.min(Integer.MAX_VALUE, duration) : 0;
    }

    private int notificationProgressCurrent() {
        return duration > 0L ? (int) Math.min(notificationProgressMaximum(), currentPosition()) : 0;
    }

    private Notification buildNotification() {
        PendingIntent contentIntent = PendingIntent.getActivity(
            this,
            0,
            new Intent(this, AppActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification.Action previous = new Notification.Action.Builder(
            android.R.drawable.ic_media_previous,
            "Precedent",
            serviceIntent(ACTION_PREVIOUS, 1)
        ).build();
        Notification.Action toggle = new Notification.Action.Builder(
            playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
            playing ? "Pause" : "Lecture",
            serviceIntent(ACTION_TOGGLE, 2)
        ).build();
        Notification.Action next = new Notification.Action.Builder(
            android.R.drawable.ic_media_next,
            "Suivant",
            serviceIntent(ACTION_NEXT, 3)
        ).build();

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);
        return builder
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(title)
            .setContentText(artist)
            .setContentIntent(contentIntent)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setOngoing(playing)
            // Some Android system surfaces ignore the MediaSession timeline for
            // WebView-backed audio. Publishing the same timeline on the native
            // notification keeps the compact player visibly moving everywhere.
            .setProgress(notificationProgressMaximum(), notificationProgressCurrent(), duration <= 0L)
            .addAction(previous)
            .addAction(toggle)
            .addAction(next)
            .setStyle(new Notification.MediaStyle()
                .setMediaSession(mediaSession.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2))
            .build();
    }

    private PendingIntent serviceIntent(String action, int requestCode) {
        return PendingIntent.getService(
            this,
            requestCode,
            new Intent(this, ImmigrePlaybackService.class).setAction(action),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Lecture audio",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Commandes audio Immigre App");
        channel.setSound(null, null);
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) manager.createNotificationChannel(channel);
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        shareWithWidget(null);
        progressHandler.removeCallbacks(progressTicker);
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        super.onDestroy();
    }
}
