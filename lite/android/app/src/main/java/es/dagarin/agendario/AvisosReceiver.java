package es.dagarin.agendario;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.Calendar;

/** Las alarmas (un aviso o la revisión de las 9:00) y volver a programarlas al encender o actualizar. */
public class AvisosReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String que = intent.getAction() == null ? "" : intent.getAction();
        try {
            if (que.equals("lite.AVISO")) {
                Avisos.sonar(ctx, intent.getStringExtra("id"));
            } else if (que.equals("lite.FELICITAR")) {
                Avisos.felicitar(ctx, new org.json.JSONObject(intent.getStringExtra("item")));
            } else if (que.equals("lite.DIARIA")) {
                Avisos.revisar(ctx);
            } else {
                Avisos.programarTodo(ctx);
                if (Calendar.getInstance().get(Calendar.HOUR_OF_DAY) >= 9) Avisos.revisar(ctx);
            }
        } catch (Exception ignored) {
            // una notificación nunca debe tumbar la app
        }
    }
}
