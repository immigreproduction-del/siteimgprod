package fr.immigreproduction.app.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

import fr.immigreproduction.app.AppActivity;
import fr.immigreproduction.app.R;
import fr.immigreproduction.app.RemoteImages;
import fr.immigreproduction.app.Season;
import fr.immigreproduction.app.audio.ImmigrePlaybackService;

/**
 * Widget d'écran d'accueil. La page lui confie les Kafmusiques des prochains jours, les KP et les missions :
 * il change donc de titre à minuit sans que l'app soit ouverte.
 */
public final class ImmigreWidget extends AppWidgetProvider {
    private static final String ACTION_MIDNIGHT = "fr.immigreproduction.app.widget.MIDNIGHT";
    private static final String SITE = "https://immigreprod.pages.dev";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) { refresh(context); }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) { refresh(context); }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_MIDNIGHT.equals(intent.getAction())) refresh(context);
    }

    @Override
    public void onDisabled(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(midnightIntent(context));
    }

    public static void save(Context context, String json) {
        if (json == null || json.length() > 60_000) return;
        SharedPreferences prefs = prefs(context);
        if (json.equals(prefs.getString("data", ""))) return;
        prefs.edit().putString("data", json).apply();
        refreshAll(context);
    }

    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ImmigreWidget.class));
        if (ids.length == 0) return;
        Context app = context.getApplicationContext();
        draw(app, manager, ids);
        new Thread(() -> { if (fetchCover(app)) draw(app, manager, ids); }, "immigre-widget").start();
    }

    // Depuis un récepteur, Android peut couper le processus dès la fin de onReceive : goAsync garde le temps du téléchargement.
    private void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ImmigreWidget.class));
        if (ids.length == 0) return;
        planMidnight(context);
        draw(context, manager, ids);
        PendingResult pending = goAsync();
        new Thread(() -> {
            try { if (fetchCover(context)) draw(context, manager, ids); }
            finally { if (pending != null) pending.finish(); }
        }, "immigre-widget").start();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("immigre_widget", Context.MODE_PRIVATE);
    }

    private static PendingIntent midnightIntent(Context context) {
        return PendingIntent.getBroadcast(context, 40, new Intent(context, ImmigreWidget.class).setAction(ACTION_MIDNIGHT),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void planMidnight(Context context) {
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_MONTH, 1);
        next.set(Calendar.HOUR_OF_DAY, 0);
        next.set(Calendar.MINUTE, 0);
        next.set(Calendar.SECOND, 10);
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.set(AlarmManager.RTC, next.getTimeInMillis(), midnightIntent(context));
    }

    // ---------- Contenu ----------

    private static final class Content {
        String kicker = "Kafmusique du jour";
        String title = "Ouvre l’app pour la découvrir";
        String artist = "";
        String artwork = "";
        String points = "";
        String missions = "";
        boolean live;
        boolean playing;
    }

    private static Content read(Context context) {
        Content content = new Content();
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        try {
            JSONObject data = new JSONObject(prefs(context).getString("data", "{}"));
            JSONArray tracks = data.optJSONArray("tracks");
            for (int index = 0; tracks != null && index < tracks.length(); index += 1) {
                JSONObject track = tracks.getJSONObject(index);
                if (!today.equals(track.optString("day"))) continue;
                content.title = track.optString("title", content.title);
                content.artist = track.optString("artist", "");
                content.artwork = track.optString("artwork", "");
            }
            if (data.optBoolean("member")) {
                content.points = data.optString("points", "");
                int total = data.optInt("missionsTotal", 0);
                // Les missions repartent de zéro chaque jour, même si l'app n'a pas été rouverte.
                int done = today.equals(data.optString("day")) ? data.optInt("missionsDone", 0) : 0;
                if (total > 0) content.missions = done >= total ? "Missions finies" : done + "/" + total + " missions";
            }
        } catch (Exception ignored) {
        }
        ImmigrePlaybackService.NowPlaying now = ImmigrePlaybackService.nowPlaying();
        if (now != null) {
            content.live = true;
            content.playing = now.playing;
            content.kicker = now.playing ? "En lecture" : "En pause";
            content.title = now.title;
            content.artist = now.artist;
            content.artwork = now.artwork;
        }
        return content;
    }

    private static File coverFile(Context context, String artwork) {
        return new File(context.getFilesDir(), "widget-cover-" + Integer.toHexString(artwork.hashCode()) + ".png");
    }

    private static boolean fetchCover(Context context) {
        String artwork = read(context).artwork;
        if (artwork.isEmpty()) return false;
        File file = coverFile(context, artwork);
        if (file.exists()) return false;
        Bitmap cover = RemoteImages.round(artwork, 220);
        if (cover == null) return false;
        File[] old = context.getFilesDir().listFiles((folder, name) -> name.startsWith("widget-cover-"));
        // Quelques pochettes gardées : on passe souvent du titre du jour au titre en lecture.
        if (old != null && old.length > 8) for (File item : old) item.delete();
        File partial = new File(file.getPath() + ".part");
        try (FileOutputStream output = new FileOutputStream(partial)) {
            cover.compress(Bitmap.CompressFormat.PNG, 100, output);
        } catch (Exception error) {
            partial.delete();
            return false;
        }
        return partial.renameTo(file);
    }

    // ---------- Dessin ----------

    private static void draw(Context context, AppWidgetManager manager, int[] ids) {
        Content content = read(context);
        Bitmap cover = null;
        if (!content.artwork.isEmpty()) {
            File file = coverFile(context, content.artwork);
            if (file.exists()) cover = BitmapFactory.decodeFile(file.getPath());
        }
        for (int id : ids) {
            RemoteViews views;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Map<SizeF, RemoteViews> sizes = new HashMap<>();
                sizes.put(new SizeF(110f, 100f), build(context, R.layout.widget_small, content, cover));
                sizes.put(new SizeF(230f, 100f), build(context, R.layout.widget_wide, content, cover));
                sizes.put(new SizeF(270f, 165f), build(context, R.layout.widget_large, content, cover));
                views = new RemoteViews(sizes);
            } else {
                int width = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
                int height = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110);
                int layout = width < 230 ? R.layout.widget_small : width >= 270 && height >= 165 ? R.layout.widget_large : R.layout.widget_wide;
                views = build(context, layout, content, cover);
            }
            manager.updateAppWidget(id, views);
        }
    }

    private static RemoteViews build(Context context, int layout, Content content, Bitmap cover) {
        boolean noel = Season.isNoel();
        boolean wide = layout != R.layout.widget_small;
        RemoteViews views = new RemoteViews(context.getPackageName(), layout);
        views.setInt(R.id.widget_root, "setBackgroundResource", noel ? R.drawable.widget_background_noel : R.drawable.widget_background);
        views.setViewVisibility(R.id.widget_snow, noel ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.widget_title, content.title);
        if (cover == null) views.setImageViewResource(R.id.widget_cover, R.drawable.logo_round);
        else views.setImageViewBitmap(R.id.widget_cover, cover);
        views.setImageViewResource(R.id.widget_play, content.playing ? R.drawable.ic_widget_pause : R.drawable.ic_widget_play);
        views.setContentDescription(R.id.widget_play, content.playing ? "Mettre en pause" : "Écouter " + content.title);

        views.setOnClickPendingIntent(R.id.widget_root, open(context, 41, content.live ? "/social-app/?view=music" : "/social-app/?view=home"));
        views.setOnClickPendingIntent(R.id.widget_play, content.live
            ? PendingIntent.getService(context, 45, new Intent(context, ImmigrePlaybackService.class).setAction(ImmigrePlaybackService.ACTION_TOGGLE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
            : open(context, 42, "/social-app/?launch=kafmusique"));

        String season = Season.countdown();
        if (wide) {
            views.setTextViewText(R.id.widget_kicker, content.kicker);
            chip(views, R.id.widget_points, content.points);
            chip(views, R.id.widget_missions, content.missions);
            chip(views, R.id.widget_season, season);
            views.setOnClickPendingIntent(R.id.widget_points, open(context, 43, "/social-app/?view=passport"));
            views.setOnClickPendingIntent(R.id.widget_missions, open(context, 44, "/social-app/?view=missions"));
        } else {
            views.setTextViewText(R.id.widget_kicker, content.live || season.isEmpty() ? content.kicker : season);
        }
        return views;
    }

    private static void chip(RemoteViews views, int id, String text) {
        views.setViewVisibility(id, text.isEmpty() ? View.GONE : View.VISIBLE);
        views.setTextViewText(id, text);
    }

    private static PendingIntent open(Context context, int code, String path) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(SITE + path), context, AppActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
