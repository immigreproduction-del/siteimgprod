package fr.immigreproduction.app.device;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;

import fr.immigreproduction.app.Season;

/**
 * Icône normale ou de Noël. Changer l'icône fait redessiner l'écran d'accueil et peut fermer l'app :
 * on n'applique donc le choix qu'au moment où l'app passe en arrière-plan.
 */
public final class AppIcon {
    private static final String NORMAL = "fr.immigreproduction.app.MainActivity";
    private static final String NOEL = "fr.immigreproduction.app.NoelActivity";

    private AppIcon() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("immigre_device", Context.MODE_PRIVATE);
    }

    static void choose(Context context, boolean noel) {
        prefs(context).edit().putBoolean("icon_noel", noel).apply();
    }

    static boolean isNoelChosen(Context context) {
        return prefs(context).getBoolean("icon_noel", false);
    }

    /** L'icône de Noël s'enlève seule après le 6 janvier. */
    public static void applyPending(Context context) {
        boolean noel = isNoelChosen(context) && Season.isNoel();
        PackageManager manager = context.getPackageManager();
        boolean active = manager.getComponentEnabledSetting(new ComponentName(context, NOEL)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
        if (active == noel) return;
        // La nouvelle d'abord : à aucun moment l'app ne reste sans icône.
        set(context, noel ? NOEL : NORMAL, PackageManager.COMPONENT_ENABLED_STATE_ENABLED);
        set(context, noel ? NORMAL : NOEL, PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
    }

    private static void set(Context context, String name, int state) {
        context.getPackageManager().setComponentEnabledSetting(new ComponentName(context, name), state, PackageManager.DONT_KILL_APP);
    }
}
