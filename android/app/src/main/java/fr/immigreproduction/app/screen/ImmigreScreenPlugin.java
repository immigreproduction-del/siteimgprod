package fr.immigreproduction.app.screen;

import android.app.Activity;
import android.view.View;
import android.view.Window;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Plein écran des jeux (le Kafmonde) : cache la barre d'état et la barre de navigation (◁ ○ □ ou le trait des gestes),
 * comme les autres jeux. Un glissement depuis le bord les fait revenir un instant, puis elles se recachent seules.
 * getInsets() donne la place que prennent ces barres (en dp = px CSS), même cachées : le jeu garde sa marge.
 */
@CapacitorPlugin(name = "ImmigreScreen")
public final class ImmigreScreenPlugin extends Plugin {
    private boolean immersive;

    @PluginMethod
    public void setImmersive(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("No activity");
            return;
        }
        activity.runOnUiThread(() -> {
            immersive = enabled;
            apply(activity);
            call.resolve(insets(activity));
        });
    }

    @PluginMethod
    public void getInsets(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("No activity");
            return;
        }
        activity.runOnUiThread(() -> call.resolve(insets(activity)));
    }

    // Revenu dans l'app (écran éteint, autre app) : Android a pu ré-afficher les barres.
    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        Activity activity = getActivity();
        if (immersive && activity != null) activity.runOnUiThread(() -> apply(activity));
    }

    private void apply(Activity activity) {
        Window window = activity.getWindow();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (immersive) {
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars());
        }
    }

    private JSObject insets(Activity activity) {
        JSObject result = new JSObject();
        View decor = activity.getWindow().getDecorView();
        WindowInsetsCompat windowInsets = ViewCompat.getRootWindowInsets(decor);
        float density = activity.getResources().getDisplayMetrics().density;
        Insets bars = windowInsets == null ? Insets.NONE
            : windowInsets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
        Insets navigation = windowInsets == null ? Insets.NONE
            : windowInsets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.navigationBars());
        Insets cutout = windowInsets == null ? Insets.NONE : windowInsets.getInsets(WindowInsetsCompat.Type.displayCutout());
        result.put("cutoutTop", Math.round(cutout.top / density));
        result.put("cutoutRight", Math.round(cutout.right / density));
        result.put("cutoutLeft", Math.round(cutout.left / density));
        result.put("immersive", immersive);
        result.put("top", Math.round(bars.top / density));
        result.put("right", Math.round(bars.right / density));
        result.put("bottom", Math.round(bars.bottom / density));
        result.put("left", Math.round(bars.left / density));
        result.put("navRight", Math.round(navigation.right / density));
        result.put("navBottom", Math.round(navigation.bottom / density));
        result.put("navLeft", Math.round(navigation.left / density));
        return result;
    }
}
