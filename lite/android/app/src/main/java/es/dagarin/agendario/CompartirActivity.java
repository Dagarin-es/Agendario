package es.dagarin.agendario;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/**
 * Puerta de «Compartir → Agendario Lite», sin pantalla. Android podía abrir la app encima de la que
 * compartía (dentro de su misma ventana de recientes): al quitarse de en medio se la llevaba con ella,
 * y además podía haber dos Agendario abiertas a la vez sobre los mismos datos. Esta actividad pasa lo
 * compartido a la ventana propia de Lite (siempre la misma) y desaparece.
 */
public class CompartirActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent original = getIntent();
        if (original != null && Intent.ACTION_SEND.equals(original.getAction())) {
            Intent i = new Intent(original);
            i.setClass(this, MainActivity.class);
            i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            try {
                startActivity(i);
            } catch (SecurityException e) {
                // Un archivo sin permiso de lectura para pasarlo: se intenta sin él
                i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            }
        }
        finish();
    }
}
