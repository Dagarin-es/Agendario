package es.dagarin.agendario;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;

/** Cada 2 horas: trae del servidor los recordatorios pendientes (también los creados desde la web). */
public class ReminderSyncWorker extends Worker {
    public ReminderSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        if (!Net.configured(ctx)) return Result.success();
        try {
            Net.Res res = Net.request(ctx, "GET", "/api/reminders", null, 15000);
            if (!res.ok()) return res.code == 401 ? Result.success() : Result.retry();
            JSONArray in = new JSONArray(res.body);
            JSONArray out = new JSONArray();
            java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX", java.util.Locale.US);
            for (int i = 0; i < in.length(); i++) {
                JSONObject r = in.optJSONObject(i);
                // Enlazado con Todoist y con los avisos del móvil apagados: avisa Todoist, no Agendario
                if (!r.optBoolean("phoneAlert", true)) continue;
                JSONObject c = r.optJSONObject("contact");
                java.util.Date due = f.parse(r.optString("dueAt").replace("Z", "+00:00"));
                out.put(new JSONObject()
                    .put("id", r.optString("id")).put("kind", r.optString("kind")).put("text", r.optString("text"))
                    .put("dueAt", due != null ? due.getTime() : System.currentTimeMillis())
                    .put("contactId", r.isNull("contactId") ? "" : r.optString("contactId"))
                    .put("contactName", c != null ? c.optString("displayName") : ""));
            }
            // Citas con aviso (se programan igual; su aviso es distinto)
            try {
                Net.Res ap = Net.request(ctx, "GET", "/api/appointments/alarms", null, 15000);
                if (ap.ok()) {
                    JSONArray al = new JSONArray(ap.body);
                    for (int i = 0; i < al.length(); i++) {
                        JSONObject x = al.optJSONObject(i);
                        java.util.Date due = f.parse(x.optString("dueAt").replace("Z", "+00:00"));
                        java.util.Date st = f.parse(x.optString("startAt").replace("Z", "+00:00"));
                        out.put(new JSONObject()
                            .put("id", x.optString("id")).put("kind", "appointment").put("text", x.optString("text"))
                            .put("dueAt", due != null ? due.getTime() : System.currentTimeMillis())
                            .put("startAt", st != null ? st.getTime() : System.currentTimeMillis())
                            .put("place", x.optString("place")).put("allDay", x.optBoolean("allDay"))
                            .put("contactId", x.optString("contactId")).put("contactName", x.optString("contactName"))
                            .put("path", x.optString("path")));
                    }
                }
            } catch (Exception ignored) {
                // sin citas esta vez: se queda con las que hubiera
            }
            // Fotos de los contactos de avisos y citas: se bajan aquí (con red) para que la notificación, que se
            // muestra sin red, las tenga guardadas. Se renuevan solas cada 7 días.
            java.util.HashSet<String> seen = new java.util.HashSet<>();
            for (int i = 0; i < out.length(); i++) {
                JSONObject o = out.optJSONObject(i);
                String cid = o == null ? "" : o.optString("contactId");
                if (cid.isEmpty() || !seen.add(cid)) continue;
                String who = o.optString("contactName");
                String first = who.contains(", ") ? who.substring(0, who.indexOf(", ")) : who;
                try { ContactPhotos.round(ctx, cid, first, true); } catch (Exception ignored) { /* sin foto */ }
            }
            ReminderStore.set(ctx, out.toString());
            // Próximas fechas: el aviso de cumpleaños sin regalo se actualiza (sin sonar)
            try {
                Net.Res up = Net.request(ctx, "GET", "/api/upcoming?days=31", null, 15000);
                if (up.ok()) { AppBadges.saveUpcoming(ctx, up.body); AppBadges.refreshGifts(ctx, false); }
            } catch (Exception ignored) {
                // se queda con lo guardado
            }
            WidgetStore.fetch(ctx); // widgets al día (sin sonar)
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }
}
