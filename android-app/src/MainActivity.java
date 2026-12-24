package io.github.smoothvisuals.orale;

import android.media.AudioManager;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SpeechPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (getBridge() == null) {
                        finish();
                        return;
                    }
                    getBridge()
                        .getWebView()
                        .evaluateJavascript("!!window.ORALE?.back?.()", handled -> {
                            if (!"true".equals(handled)) moveTaskToBack(true);
                        });
                }
            }
        );
    }
}
