package es.dagarin.agendario;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationManagerCompat;

/** Los botones de las notificaciones. */
public class AccionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String que = intent.getAction();
        String id = intent.getStringExtra("id");
        if (que == null || id == null) return;
        if (que.equals("hecho") || que.equals("hora")) {
            Avisos.pulsado(ctx, que, id);
        } else if (que.equals("luego")) {
            Avisos.felicitarLuego(ctx, id); // aquí «id» es la ficha de la felicitación
        } else if (que.equals("visto")) {
            NotificationManagerCompat.from(ctx).cancel(id.hashCode());
        } else {
            if (que.equals("callar")) Avisos.callar(ctx, id);
            Avisos.quitarNotificacion(ctx, id);
        }
    }
}
