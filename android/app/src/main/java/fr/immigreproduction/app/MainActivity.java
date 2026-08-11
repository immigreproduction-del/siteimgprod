package fr.immigreproduction.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import fr.immigreproduction.app.audio.ImmigreAudioPlugin;
import fr.immigreproduction.app.update.ImmigreUpdatePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmigreAudioPlugin.class);
        registerPlugin(ImmigreUpdatePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
