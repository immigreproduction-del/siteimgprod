package fr.immigreproduction.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import fr.immigreproduction.app.audio.ImmigreAudioPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ImmigreAudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
