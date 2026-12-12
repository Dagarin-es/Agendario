package es.dagarin.agendario;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

/**
 * Notificaciones que ponen la bola con el número sobre el icono de Agendario:
 *  - «Avisos pasados de fecha»: se actualiza solo (sin sonar) cada vez que cambia la lista o vence uno.
 *  - «Regalos por comprar»: a las 9:00, solo a 30, 15 y 7 días (como mucho un día tarde) de una fecha que
 *    sigue sin regalo. Una notificación por persona, con su foto.
 *  - «Semana del cumpleaños sin regalo»: a las 9:00 de cada día, con «No avisar más» (solo ese cumpleaños).
 * Las dos de regalos se encienden, apagan y ajustan en Ajustes › Avisos.
 */
final class AppBadges {
    static final String CHANNEL = "badges";
    static final int OVERDUE_ID = 0xA9E1;
    static final int BIRTHDAY_ID = 0xA9E2;
    private static final int REQ_DAILY = 0xA9E3;
    static final int GIFT_ID = 0xA9E4;
    static final String GIFT_CHANNEL = "gifts";
    private AppBadges() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("agendario_badges", Context.MODE_PRIVATE);
    }

    static void channel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Pendientes (bola en el icono)", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Avisos pasados de fecha");
            ch.setShowBadge(true);
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    private static boolean active(Context ctx, int id) {
        if (Build.VERSION.SDK_INT < 23) return false;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return false;
        for (StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == id) return true;
        return false;
    }

    // ---------- Recordatorios pasados de fecha ----------

    /** Vuelve a contar los vencidos de la lista local y pone, cambia o quita el aviso (sin sonar). */
    static void refreshOverdue(Context ctx) {
        List<String> lines = new ArrayList<>();
        try {
            JSONArray list = new JSONArray(ReminderStore.prefs(ctx).getString("list", "[]"));
            long now = System.currentTimeMillis();
            for (int i = 0; i < list.length(); i++) {
                JSONObject r = list.optJSONObject(i);
                if ("appointment".equals(r.optString("kind")) || "storage".equals(r.optString("kind"))) continue; // las citas y el aviso de disco no cuentan como vencidos
                if (r.optLong("dueAt") > now) continue;
                String who = r.optString("contactName");
                String text = r.optString("text");
                String what = ReminderStore.pick(ReminderStore.LABELS, r.optString("kind"));
                lines.add(what + (who.isEmpty() ? "" : " · " + who) + (text.isEmpty() ? "" : ": " + text));
            }
        } catch (Exception ignored) {
            // lista no válida
        }
        int n = lines.size();
        SharedPreferences p = prefs(ctx);
        if (n == 0) {
            NotificationManagerCompat.from(ctx).cancel(OVERDUE_ID);
            p.edit().putInt("overdue", 0).apply();
            return;
        }
        // Solo se vuelve a poner si cambia el número (si lo has quitado deslizando, no reaparece con el mismo)
        if (n == p.getInt("overdue", 0) && !active(ctx, OVERDUE_ID)) return;
        p.edit().putInt("overdue", n).apply();
        if (!CallNotify.allowed(ctx)) return;
        channel(ctx);
        String title = n == 1 ? "⏰ 1 aviso pasado de fecha" : "⏰ " + n + " avisos pasados de fecha";
        NotificationCompat.InboxStyle style = new NotificationCompat.InboxStyle().setBigContentTitle(title);
        for (int i = 0; i < Math.min(lines.size(), 6); i++) style.addLine(lines.get(i));
        if (lines.size() > 6) style.setSummaryText("y " + (lines.size() - 6) + " más");
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle(title)
            .setContentText(lines.get(0))
            .setStyle(style)
            .setNumber(n)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(CallNotify.openPath(ctx, OVERDUE_ID, "/reminders"))
            .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(ctx).notify(OVERDUE_ID, b.build());
        } catch (SecurityException ignored) {
            // sin permiso
        }
    }

    // ---------- Revisión diaria y próximas fechas ----------

    /** Programa la revisión de las 9:00 de mañana (o de hoy, si aún no son las 9). */
    static void scheduleDaily(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 9);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis()) c.add(Calendar.DAY_OF_YEAR, 1);
        Intent i = new Intent(ctx, DailyReceiver.class).setAction("es.dagarin.agendario.DAILY");
        PendingIntent pi = PendingIntent.getBroadcast(ctx, REQ_DAILY, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), pi);
        }
    }

    /** Próximas fechas (JSON de /api/upcoming) traídas por la app o por la revisión de las 9:00. */
    static void saveUpcoming(Context ctx, String json) {
        try {
            new JSONArray(json);
        } catch (Exception e) {
            return;
        }
        prefs(ctx).edit().putString("upcoming", json).apply();
    }

    private static String today() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TimeZone.getDefault());
        return f.format(new Date());
    }

    private static int daysUntil(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            long a = f.parse(today()).getTime();
            long b = f.parse(iso).getTime();
            return (int) Math.round((b - a) / 86_400_000.0);
        } catch (Exception e) {
            return 999;
        }
    }

    // ---------- Regalos y cumpleaños: una notificación por persona, con su foto ----------

    private static final String TAG_GIFT = "gift:";

    /** Lo elegido en Ajustes › Avisos (por defecto, todo encendido). */
    private static JSONObject giftConfig(Context ctx) {
        try {
            return new JSONObject(prefs(ctx).getString("giftConfig", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static void saveGiftConfig(Context ctx, String json) {
        try {
            new JSONObject(json);
        } catch (Exception e) {
            return;
        }
        prefs(ctx).edit().putString("giftConfig", json).apply();
        refreshGifts(ctx, false);
    }

    private static String base(JSONObject e) {
        return e.optString("contactId") + "|" + e.optString("key") + "|" + e.optString("date");
    }

    /** Fecha que lleva regalo y aún no lo tiene (las marcadas «No regalar» llegan sin estado). */
    private static boolean missingGift(JSONObject e) {
        String gift = e.optString("gift");
        return "none".equals(gift) || "ideas".equals(gift);
    }

    private static void giftChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(GIFT_CHANNEL, "Regalos y cumpleaños", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Regalos por comprar antes de una fecha señalada");
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    private static boolean showing(Context ctx, String tag) {
        if (Build.VERSION.SDK_INT < 23) return false;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return false;
        for (StatusBarNotification s : nm.getActiveNotifications()) if (tag.equals(s.getTag())) return true;
        return false;
    }

    private static boolean notifyDate(Context ctx, JSONObject e, int d, boolean week, boolean alert) {
        giftChannel(ctx);
        String who = e.optString("contactName");
        String cid = e.optString("contactId");
        boolean birthday = "birthday".equals(e.optString("kind"));
        String label = e.optString("label");
        String what = birthday ? "Cumpleaños" : label.isEmpty() ? "Fecha señalada" : label;
        String when = d == 0 ? "hoy" : d == 1 ? "mañana" : "en " + d + " días";
        int ideas = e.optInt("openGiftIdeas");
        String text = what + " " + when + " y aún sin regalo" + (ideas > 0 ? " (tienes " + ideas + (ideas == 1 ? " idea)" : " ideas)") : " (sin ideas)");
        String tag = TAG_GIFT + base(e);
        NotificationCompat.Builder n = new NotificationCompat.Builder(ctx, GIFT_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle((birthday ? "🎂 " : "🎁 ") + who)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(CallNotify.openPath(ctx, tag.hashCode(), cid.isEmpty() ? "/gifts" : "/contacts/" + cid))
            .setNumber(1)
            .setOnlyAlertOnce(!alert)
            .setSilent(!alert)
            .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true);
        try {
            n.setLargeIcon(ContactPhotos.round(ctx, cid, who, alert)); // solo la de las 9:00 va por la red
        } catch (Exception ignored) {
            // sin foto
        }
        if (week) {
            Intent i = new Intent(ctx, GiftActionReceiver.class)
                .setData(android.net.Uri.parse("gift:" + android.net.Uri.encode(base(e))))
                .putExtra("id", base(e));
            n.addAction(0, "No avisar más", PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        try {
            NotificationManagerCompat.from(ctx).notify(tag, GIFT_ID, n.build());
            return true;
        } catch (SecurityException ignored) {
            return false; // sin permiso: se volverá a intentar mañana
        }
    }

    /** «No avisar más»: solo ese cumpleaños de este año. */
    static synchronized void mute(Context ctx, String id) {
        Set<String> muted = new HashSet<>(prefs(ctx).getStringSet("giftMuted", new HashSet<>()));
        muted.add(id);
        prefs(ctx).edit().putStringSet("giftMuted", muted).apply();
        NotificationManagerCompat.from(ctx).cancel(TAG_GIFT + id, GIFT_ID);
    }

    /**
     * alert = true: la revisión de las 9:00. Avisa a 30, 15 y 7 días (como mucho un día tarde, una vez por plazo)
     * y cada día de la semana del cumpleaños si falta el regalo.
     * false: solo actualiza o quita lo que ya está en pantalla (p. ej. al marcar el regalo como comprado).
     */
    static synchronized void refreshGifts(Context ctx, boolean alert) {
        // Los avisos conjuntos de versiones anteriores
        NotificationManagerCompat.from(ctx).cancel(BIRTHDAY_ID);
        NotificationManagerCompat.from(ctx).cancel(GIFT_ID);
        SharedPreferences p = prefs(ctx);
        JSONObject cfg = giftConfig(ctx);
        boolean early = cfg.optBoolean("regalos", true);
        boolean weekly = cfg.optBoolean("semana", true);
        JSONArray plazos = cfg.optJSONArray("plazos");
        if (plazos == null) plazos = new JSONArray().put(30).put(15).put(7);
        Set<String> sent = new HashSet<>(p.getStringSet("giftSent2", new HashSet<>()));
        Set<String> muted = new HashSet<>(p.getStringSet("giftMuted", new HashSet<>()));
        Set<String> alive = new HashSet<>();
        Set<String> keep = new HashSet<>();
        try {
            JSONArray list = new JSONArray(p.getString("upcoming", "[]"));
            for (int i = 0; i < list.length(); i++) {
                JSONObject e = list.optJSONObject(i);
                int d = daysUntil(e.optString("date"));
                if (d < 0 || d > 30) continue;
                String b = base(e);
                alive.add(b);
                if (!missingGift(e)) continue;
                String tag = TAG_GIFT + b;
                boolean week = "birthday".equals(e.optString("kind")) && d <= 6;
                if (week && weekly) {
                    if (muted.contains(b)) continue;
                    if (alert ? CallNotify.allowed(ctx) : showing(ctx, tag)) notifyDate(ctx, e, d, true, alert);
                    keep.add(tag);
                    continue;
                }
                if (!early) continue;
                boolean fired = false;
                for (int k = 0; alert && k < plazos.length(); k++) {
                    int step = plazos.optInt(k);
                    // Solo el día del plazo (o el siguiente si no se pudo a su hora)
                    if (d != step && d != step - 1) continue;
                    if (sent.contains(b + "#" + step) || !CallNotify.allowed(ctx)) continue;
                    fired = notifyDate(ctx, e, d, false, true);
                    if (fired) sent.add(b + "#" + step);
                }
                if (!fired && showing(ctx, tag)) notifyDate(ctx, e, d, false, false);
                keep.add(tag);
            }
        } catch (Exception ignored) {
            return; // nada guardado
        }
        // Lo que ya tiene regalo, ha pasado o se ha apagado en Ajustes se quita de la pantalla
        if (Build.VERSION.SDK_INT >= 23) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null) {
                for (StatusBarNotification s : nm.getActiveNotifications()) {
                    String t = s.getTag();
                    if (t != null && t.startsWith(TAG_GIFT) && !keep.contains(t)) nm.cancel(t, s.getId());
                }
            }
        }
        sent.removeIf(x -> !alive.contains(x.substring(0, x.lastIndexOf('#'))));
        muted.removeIf(x -> !alive.contains(x));
        p.edit().putStringSet("giftSent2", sent).putStringSet("giftMuted", muted).remove("giftSent").remove("giftShown").apply();
    }

    /** Revisión de las 9:00: trae las próximas fechas (si no hay conexión, usa las últimas guardadas). */
    public static class DailyReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            scheduleDaily(ctx); // la de mañana
            PendingResult pr = goAsync();
            new Thread(() -> {
                try {
                    if (Net.configured(ctx)) {
                        Net.Res res = Net.request(ctx, "GET", "/api/upcoming?days=31", null, 15000);
                        if (res.ok()) saveUpcoming(ctx, res.body);
                    }
                } catch (Exception ignored) {
                    // sin conexión: se usa lo guardado
                }
                WidgetStore.fetch(ctx); // widgets y felicitación de hoy
                refreshGifts(ctx, true);
                Felicitacion.today(ctx);
                refreshOverdue(ctx);
                pr.finish();
            }).start();
        }
    }
}
