package es.dagarin.agendario;

import android.content.Context;
import android.content.SharedPreferences;

/** En Lite no hay registro de llamadas ni servidor: solo las preferencias que usa el código compartido (llamada directa y widgets). */
final class CallSync {
    private CallSync() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("agendario_lite", Context.MODE_PRIVATE);
    }
}
