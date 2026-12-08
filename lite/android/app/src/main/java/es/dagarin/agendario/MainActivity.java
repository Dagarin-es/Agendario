package es.dagarin.agendario;

import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/** Actividad de Agendario Lite: sin llamadas, sin servidor y (de momento) sin «Compartir» desde otras apps. */
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MaterialYouPlugin.class);
        registerPlugin(FicherosPlugin.class);
        super.onCreate(savedInstanceState);
    }

    /** La actividad no se recrea al cambiar entre claro y oscuro: se avisa a la web. */
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        MaterialYouPlugin.deliverNight((newConfig.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
    }
}
