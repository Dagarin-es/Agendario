package es.dagarin.agendario;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

/** Ha llegado la hora de un recordatorio. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String id = intent.getStringExtra("id");
        if (id == null) return;
        JSONObject r = ReminderStore.find(ctx, id);
        if (r == null) return; // ya hecho o borrado
        if (r.optLong("dueAt") > System.currentTimeMillis() + 60_000) { // lo han movido: se reprograma
            ReminderStore.schedule(ctx, r);
            return;
        }
        ReminderStore.markNotified(ctx, r);
        // 2.4.2 · Si la foto del contacto no está guardada (o ha caducado), se intenta bajar justo ahora (máx. unos segundos)
        final PendingResult pr = goAsync();
        final Context app = ctx.getApplicationContext();
        final JSONObject item = r;
        new Thread(() -> {
            try {
                String cid = item.optString("contactId");
                if (!cid.isEmpty()) {
                    String who = item.optString("contactName");
                    ContactPhotos.round(app, cid, who.contains(", ") ? who.substring(0, who.indexOf(", ")) : who, true);
                }
            } catch (Exception ignored) {
                // sin red: sale con lo que haya (foto guardada o iniciales)
            }
            try {
                ReminderStore.notify(app, item);
            } catch (Exception ignored) {
                // el aviso no debe tumbar la app
            }
            try {
                AppBadges.refreshOverdue(app); // ya está pasado de fecha: sube la bola
            } catch (Exception ignored) {
                // nada
            }
            pr.finish();
        }).start();
    }
}
