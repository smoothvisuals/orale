package io.github.smoothvisuals.orale;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.view.Window;
import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;

/** The phone's own Spanish voice and speech input, and bars that match the app's light or dark mode. */
@CapacitorPlugin(name = "OraleSpeech")
public class SpeechPlugin extends Plugin {

    private TextToSpeech tts;
    private volatile boolean ready;
    private volatile String lang = "";
    private boolean english;
    private Boolean dark;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            ready = status == TextToSpeech.SUCCESS;
            bridge.triggerWindowJSEvent("oralevoices");
        });
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (ready) bridge.triggerWindowJSEvent("oralevoices");
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (ready) tts.stop();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        super.handleOnDestroy();
    }

    private void paintBars() {
        if (dark == null) return;
        Window window = getActivity().getWindow();
        window.getDecorView().setBackgroundColor(dark ? Color.BLACK : Color.WHITE);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
    }

    @PluginMethod
    public void shade(PluginCall call) {
        dark = call.getBoolean("dark", false);
        getActivity().runOnUiThread(this::paintBars);
        call.resolve();
    }

    /** Capacitor repaints the bars to match the phone's setting, so put the app's choice back just after. */
    @Override
    protected void handleOnConfigurationChanged(Configuration config) {
        super.handleOnConfigurationChanged(config);
        getActivity().getWindow().getDecorView().postDelayed(this::paintBars, 100);
    }

    /** Mexican first, then US Spanish (also Latin American), then any other Spanish. */
    private static int rank(Voice v) {
        Locale l = v.getLocale();
        if (!l.getLanguage().equals("es")) return -1;
        int place = switch (l.getCountry()) {
            case "MX" -> 3;
            case "US", "419" -> 2;
            default -> 1;
        };
        return place * 10000 + (v.isNetworkConnectionRequired() ? 0 : 5000) + v.getQuality();
    }

    private String pick() {
        if (!ready) return "";
        try {
            Voice best = null;
            Set<Voice> all = tts.getVoices();
            if (all != null) for (Voice v : all) {
                Set<String> features = v.getFeatures();
                if (rank(v) < 0 || (features != null && features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))) continue;
                if (best == null || rank(v) > rank(best) || (rank(v) == rank(best) && v.getName().compareTo(best.getName()) < 0)) best = v;
            }
            if (best != null && tts.setVoice(best) == TextToSpeech.SUCCESS) return best.getLocale().toLanguageTag();
            for (String tag : new String[] { "es-MX", "es-US", "es-ES" }) {
                if (tts.setLanguage(Locale.forLanguageTag(tag)) >= TextToSpeech.LANG_COUNTRY_AVAILABLE) return tag;
            }
        } catch (RuntimeException e) {
            // Some voice engines fail when asked for their voices; treat that as having none.
        }
        return "";
    }

    @PluginMethod
    public void voice(PluginCall call) {
        lang = pick();
        english = false;
        call.resolve(new JSObject().put("lang", lang));
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ready || lang.isEmpty()) {
            call.reject("No Spanish voice", "unavailable");
            return;
        }
        boolean wanted = call.getBoolean("english", false);
        if (wanted && tts.setLanguage(Locale.US) < TextToSpeech.LANG_AVAILABLE) {
            pick();
            english = false;
            call.reject("No English voice", "unavailable");
            return;
        }
        if (!wanted && english) pick();
        english = wanted;
        tts.setSpeechRate(call.getFloat("rate", 1f));
        if (tts.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, null, "orale") == TextToSpeech.SUCCESS) call.resolve();
        else call.reject("The voice did not start");
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (ready) tts.stop();
        call.resolve();
    }

    @PluginMethod
    public void canListen(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        call.resolve(new JSObject().put("ok", intent.resolveActivity(getContext().getPackageManager()) != null));
    }

    @PluginMethod
    public void listen(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("language", "es-MX"))
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            startActivityForResult(call, intent, "heard");
        } catch (ActivityNotFoundException e) {
            call.reject("No speech input on this phone", "unavailable");
        }
    }

    @ActivityCallback
    private void heard(PluginCall call, ActivityResult result) {
        if (call == null) return;
        String text = "";
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            ArrayList<String> said = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (said != null && !said.isEmpty()) text = said.get(0);
        }
        call.resolve(new JSObject().put("text", text));
    }
}
