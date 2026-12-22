package fr.immigreproduction.app;

import android.os.Bundle;
import android.os.Build;
import android.content.Intent;
import android.net.Uri;
import android.view.ViewGroup;
import android.webkit.CookieManager;

import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import fr.immigreproduction.app.audio.ImmigreAudioPlugin;
import fr.immigreproduction.app.device.AppIcon;
import fr.immigreproduction.app.device.ImmigreDevicePlugin;
import fr.immigreproduction.app.device.LaunchInbox;
import fr.immigreproduction.app.device.SharedContent;
import fr.immigreproduction.app.files.ImmigreFilesPlugin;
import fr.immigreproduction.app.notifications.ImmigreNotificationsPlugin;
import fr.immigreproduction.app.screen.ImmigreScreenPlugin;
import fr.immigreproduction.app.update.ImmigreUpdatePlugin;

// Le nom « MainActivity » est gardé par un alias du manifeste : les icônes déjà posées sur l'écran d'accueil le visent.
public class AppActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmigreAudioPlugin.class);
        registerPlugin(ImmigreFilesPlugin.class);
        registerPlugin(ImmigreNotificationsPlugin.class);
        registerPlugin(ImmigreUpdatePlugin.class);
        registerPlugin(ImmigreScreenPlugin.class);
        registerPlugin(ImmigreDevicePlugin.class);
        super.onCreate(savedInstanceState);

        WebView webView = getBridge().getWebView();
        WebSettings settings = webView.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }
        // L'app se dessine sous les barres (StatusBar overlaysWebView) : Android ne la rétrécit alors plus quand le
        // clavier s'ouvre (adjustResize sans effet) et le clavier cachait les champs du bas (le tchat du Kafmonde).
        // On remonte le bas de la page de la hauteur du clavier, seulement pendant qu'il est ouvert ; le reste des
        // marges (barres du téléphone) reste géré par la page (env(safe-area-inset-*), kafmonde-app.js).
        ViewCompat.setOnApplyWindowInsetsListener(webView, (view, insets) -> {
            int keyboard = insets.isVisible(WindowInsetsCompat.Type.ime()) ? insets.getInsets(WindowInsetsCompat.Type.ime()).bottom : 0;
            ViewGroup.LayoutParams params = view.getLayoutParams();
            if (params instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams margins = (ViewGroup.MarginLayoutParams) params;
                if (margins.bottomMargin != keyboard) {
                    margins.bottomMargin = keyboard;
                    view.setLayoutParams(margins);
                }
            }
            return ViewCompat.onApplyWindowInsets(view, insets);
        });
        if (savedInstanceState == null) handleLaunch(getIntent(), true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleLaunch(intent, false);
    }

    @Override
    public void onPause() {
        super.onPause();
        // La session doit être sur le disque : une réponse depuis une notification la relit quand l'app est fermée.
        CookieManager.getInstance().flush();
    }

    @Override
    public void onStop() {
        super.onStop();
        AppIcon.applyPending(this);
    }

    private void handleLaunch(Intent intent, boolean cold) {
        if (intent == null || getBridge() == null) return;
        // Rouverte depuis les apps récentes : Android redonne l'ancien intent, déjà traité.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String action = intent.getAction();
        if (Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            SharedContent.receive(this, intent, () -> announce("/social-app/?view=feed", cold));
            return;
        }
        String path = launchPath(intent);
        if (path == null) return;
        if (cold) load(path);
        else {
            LaunchInbox.setPath(path);
            announce(path, false);
        }
    }

    // Notification, raccourci d'icône, widget ou lien Immigré : toujours une adresse de l'app, jamais autre chose.
    private String launchPath(Intent intent) {
        String path = intent.getStringExtra("immigre_push_url");
        Uri data = intent.getData();
        if (path == null && Intent.ACTION_VIEW.equals(intent.getAction()) && data != null
            && "https".equals(data.getScheme()) && "immigreprod.pages.dev".equals(data.getHost())) {
            path = data.getEncodedPath() + (data.getEncodedQuery() == null ? "" : "?" + data.getEncodedQuery());
        }
        return path != null && path.startsWith("/social-app/") ? path : null;
    }

    private void load(String path) {
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(BuildConfig.SITE_URL + path));
    }

    // La page déjà ouverte prend la demande sans se recharger ; si elle ne répond pas, on charge l'adresse.
    private void announce(String path, boolean cold) {
        ImmigreDevicePlugin.announceLaunch();
        if (cold) return;
        long ticket = LaunchInbox.ticket();
        getBridge().getWebView().postDelayed(() -> { if (LaunchInbox.isWaiting(ticket)) load(path); }, 2500L);
    }
}
