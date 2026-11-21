package fr.immigreproduction.app;

import android.os.Bundle;
import android.os.Build;
import android.content.Intent;
import android.view.ViewGroup;
import android.webkit.CookieManager;

import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import fr.immigreproduction.app.audio.ImmigreAudioPlugin;
import fr.immigreproduction.app.files.ImmigreFilesPlugin;
import fr.immigreproduction.app.notifications.ImmigreNotificationsPlugin;
import fr.immigreproduction.app.screen.ImmigreScreenPlugin;
import fr.immigreproduction.app.update.ImmigreUpdatePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmigreAudioPlugin.class);
        registerPlugin(ImmigreFilesPlugin.class);
        registerPlugin(ImmigreNotificationsPlugin.class);
        registerPlugin(ImmigreUpdatePlugin.class);
        registerPlugin(ImmigreScreenPlugin.class);
        super.onCreate(savedInstanceState);

        WebView webView = getBridge().getWebView();
        WebSettings settings = webView.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);
        WebView.setWebContentsDebuggingEnabled(false);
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
        handlePushIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handlePushIntent(intent);
    }

    private void handlePushIntent(Intent intent) {
        if (intent == null || getBridge() == null) return;
        String path = intent.getStringExtra("immigre_push_url");
        if (path == null || !path.startsWith("/social-app/")) return;
        String destination = "https://immigreprod.pages.dev" + path;
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(destination));
    }
}
