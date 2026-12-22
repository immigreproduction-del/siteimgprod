package fr.immigreproduction.app.device;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.RandomAccessFile;
import java.lang.ref.WeakReference;

import fr.immigreproduction.app.Season;
import fr.immigreproduction.app.widget.ImmigreWidget;

/** Widget, icône, partages reçus et vibrations : ce que la page ne peut pas faire seule. */
@CapacitorPlugin(name = "ImmigreDevice")
public final class ImmigreDevicePlugin extends Plugin {
    private static final int CHUNK = 384 * 1024;
    private static WeakReference<ImmigreDevicePlugin> current = new WeakReference<>(null);
    private SharedContent reading;

    @Override
    public void load() { current = new WeakReference<>(this); }

    public static void announceLaunch() {
        ImmigreDevicePlugin plugin = current.get();
        if (plugin != null) plugin.notifyListeners("launch", new JSObject(), true);
    }

    @PluginMethod
    public void takeLaunch(PluginCall call) {
        JSObject result = new JSObject();
        String path = LaunchInbox.takePath();
        if (path != null) result.put("url", path);
        SharedContent shared = LaunchInbox.takeShared();
        if (shared != null) {
            reading = shared;
            JSArray files = new JSArray();
            for (SharedContent.Item item : shared.items) {
                JSObject file = new JSObject();
                file.put("name", item.name);
                file.put("type", item.type);
                file.put("size", item.file.length());
                files.put(file);
            }
            JSObject share = new JSObject();
            share.put("text", shared.text);
            share.put("files", files);
            share.put("refused", shared.refused);
            result.put("share", share);
        }
        call.resolve(result);
    }

    // Par morceaux : une vidéo de 50 Mo ne passe pas d'un bloc entre Android et la page.
    @PluginMethod
    public void readShared(PluginCall call) {
        int index = call.getInt("index", -1);
        long offset = Math.max(0, call.getInt("offset", 0));
        if (reading == null || index < 0 || index >= reading.items.size()) { call.reject("Partage introuvable"); return; }
        try (RandomAccessFile file = new RandomAccessFile(reading.items.get(index).file, "r")) {
            byte[] chunk = new byte[(int) Math.max(0L, Math.min(CHUNK, file.length() - offset))];
            file.seek(offset);
            file.readFully(chunk);
            JSObject result = new JSObject();
            result.put("data", Base64.encodeToString(chunk, Base64.NO_WRAP));
            result.put("next", offset + chunk.length);
            result.put("done", offset + chunk.length >= file.length());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Lecture du partage impossible", error);
        }
    }

    @PluginMethod
    public void setWidget(PluginCall call) {
        ImmigreWidget.save(getContext(), call.getData().toString());
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        ComponentName widget = new ComponentName(getContext(), ImmigreWidget.class);
        JSObject result = new JSObject();
        result.put("noelSeason", Season.isNoel());
        result.put("noelIcon", AppIcon.isNoelChosen(getContext()));
        result.put("widgets", manager == null ? 0 : manager.getAppWidgetIds(widget).length);
        result.put("canPinWidget", manager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.isRequestPinAppWidgetSupported());
        call.resolve(result);
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
        boolean asked = manager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.isRequestPinAppWidgetSupported()
            && manager.requestPinAppWidget(new ComponentName(getContext(), ImmigreWidget.class), null, null);
        JSObject result = new JSObject();
        result.put("asked", asked);
        call.resolve(result);
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        AppIcon.choose(getContext(), Boolean.TRUE.equals(call.getBoolean("noel", false)));
        call.resolve();
    }

    @PluginMethod
    public void haptic(PluginCall call) {
        Vibrator vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) { call.reject("Pas de vibreur"); return; }
        try { vibrate(vibrator, call.getString("kind", "light")); call.resolve(); }
        catch (RuntimeException error) { call.reject("Vibration refusée", error); }
    }

    @SuppressWarnings("deprecation")
    private void vibrate(Vibrator vibrator, String kind) {
        long[] pattern;
        int[] force;
        int effect = -1;
        switch (kind) {
            case "success": pattern = new long[] { 0, 18, 60, 34 }; force = new int[] { 0, 110, 0, 220 }; break;
            case "error": pattern = new long[] { 0, 40, 50, 40, 50, 60 }; force = new int[] { 0, 200, 0, 200, 0, 255 }; break;
            case "heavy": pattern = new long[] { 0, 55 }; force = new int[] { 0, 255 }; effect = 5; break;
            case "medium": pattern = new long[] { 0, 28 }; force = new int[] { 0, 170 }; effect = 0; break;
            case "selection": pattern = new long[] { 0, 9 }; force = new int[] { 0, 70 }; effect = 2; break;
            default: pattern = new long[] { 0, 16 }; force = new int[] { 0, 110 }; effect = 2;
        }
        // Effets du fabricant quand ils existent (2 = tic, 0 = clic, 5 = clic lourd), sinon notre motif.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && effect >= 0
            && vibrator.areAllEffectsSupported(effect) == Vibrator.VIBRATION_EFFECT_SUPPORT_YES) {
            vibrator.vibrate(VibrationEffect.createPredefined(effect));
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrator.vibrate(vibrator.hasAmplitudeControl() ? VibrationEffect.createWaveform(pattern, force, -1) : VibrationEffect.createWaveform(pattern, -1));
        } else vibrator.vibrate(pattern, -1);
    }
}
