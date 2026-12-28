package es.dagarin.agendario;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Felicitación del día (2.9.0): a las 9:00, «Hoy es el cumpleaños de …» con botones para llamar,
 * escribir (con la app de mensajería elegida para ese contacto) o mandar un correo, y «Más tarde» (3 horas).
 * Nunca envía nada solo: cada botón abre la app correspondiente y tú mandas el mensaje.
 */
final class Felicitacion {
    private Felicitacion() {}

    private static final String CHANNEL = "felicitar";
    private static final int ID = 2931;
    static final String ACTION_LATER = "es.dagarin.agendario.FELICITAR_MAS_TARDE";
    static final String ACTION_SHOW = "es.dagarin.agendario.FELICITAR_AHORA";

    private static SharedPreferences prefs(Context ctx) { return CallSync.prefs(ctx); }

    private static void channel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Felicitar hoy", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Aviso de las 9:00 el día del cumpleaños (o de otra fecha marcada), con botones para felicitar");
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    /** ¿Está activada? (Ajustes › Avisos; por defecto sí.) */
    private static boolean enabled(Context ctx) {
        try { return new JSONObject(prefs(ctx).getString("giftConfig", "{}")).optBoolean("felicitar", true); } catch (Exception e) { return true; }
    }

    /** La revisión de las 9:00: un aviso por cada fecha de hoy que aún no se haya avisado. */
    static synchronized void today(Context ctx) {
        if (!enabled(ctx) || !CallNotify.allowed(ctx)) return;
        SharedPreferences p = prefs(ctx);
        String day = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
        Set<String> sent = new HashSet<>(p.getStringSet("felicSent", new HashSet<>()));
        sent.removeIf(x -> !x.endsWith("@" + day)); // solo cuenta el día de hoy
        JSONArray list = WidgetStore.array(ctx, "today");
        for (int i = 0; i < list.length(); i++) {
            JSONObject e = list.optJSONObject(i);
            if (e == null) continue;
            String key = e.optString("contactId") + "|" + e.optString("kind") + e.optString("label") + "@" + day;
            if (sent.contains(key)) continue;
            if (show(ctx, e, true)) sent.add(key);
        }
        p.edit().putStringSet("felicSent", sent).apply();
    }

    private static PendingIntent view(Context ctx, int req, Intent i) {
        return PendingIntent.getActivity(ctx, req, i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Intent para escribir con la app elegida (sin enviar nada). */
    private static Intent chatIntent(JSONObject e) {
        String num = e.optString("chat");
        String digits = num.replaceAll("[^0-9]", "");
        String app = e.optString("chatApp", "whatsapp");
        switch (app) {
            case "sms": return new Intent(Intent.ACTION_VIEW, Uri.parse("sms:" + num));
            case "telegram": return new Intent(Intent.ACTION_VIEW, Uri.parse("tg://resolve?phone=" + digits)).setPackage("org.telegram.messenger");
            case "signal": return new Intent(Intent.ACTION_VIEW, Uri.parse("https://signal.me/#p/+" + digits));
            case "whatsapp_business": return new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + digits)).setPackage("com.whatsapp.w4b");
            default: return new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + digits)).setPackage("com.whatsapp");
        }
    }

    static boolean show(Context ctx, JSONObject e, boolean alert) {
        channel(ctx);
        String who = e.optString("name");
        String cid = e.optString("contactId");
        boolean birthday = "birthday".equals(e.optString("kind"));
        int years = e.optInt("turning", 0);
        String title = birthday ? "🎂 Hoy es el cumpleaños de " + who : "🎉 Hoy: " + e.optString("label") + " de " + who;
        String text = (birthday && years > 0 ? "Cumple " + years + " años. " : "") + "¿Quieres felicitar" + (birthday ? "le" : "los") + "?";
        int base = Math.abs((cid + e.optString("kind") + e.optString("label")).hashCode() % 100000);
        NotificationCompat.Builder n = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(CallNotify.openPath(ctx, base, "/contacts/" + cid))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setOnlyAlertOnce(!alert);
        try { n.setLargeIcon(ContactPhotos.round(ctx, cid, who, alert)); } catch (Exception ignored) { /* sin foto */ }
        // Hasta tres botones: los dos primeros de felicitar (mensaje, llamada o correo) y «Más tarde»
        int added = 0;
        if (!e.optString("chat").isEmpty()) { n.addAction(0, "Escribir", view(ctx, base + 1, chatIntent(e))); added++; }
        if (!e.optString("phone").isEmpty() && added < 2) { n.addAction(0, "Llamar", view(ctx, base + 2, new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + e.optString("phone"))))); added++; }
        if (!e.optString("email").isEmpty() && added < 2) { n.addAction(0, "Correo", view(ctx, base + 3, new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:" + e.optString("email"))))); added++; }
        Intent later = new Intent(ctx, LaterReceiver.class).setAction(ACTION_LATER).putExtra("item", e.toString()).setData(Uri.parse("felicitar:" + cid + e.optString("kind") + e.optString("label")));
        n.addAction(0, "Más tarde", PendingIntent.getBroadcast(ctx, base + 4, later, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        try {
            NotificationManagerCompat.from(ctx).notify("felicitar:" + cid + e.optString("kind") + e.optString("label"), ID, n.build());
            return true;
        } catch (SecurityException ignored) {
            return false;
        }
    }

    /** «Más tarde»: se quita el aviso y vuelve a salir dentro de 3 horas. */
    public static class LaterReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            String item = intent.getStringExtra("item");
            if (item == null) return;
            try {
                JSONObject e = new JSONObject(item);
                String tag = "felicitar:" + e.optString("contactId") + e.optString("kind") + e.optString("label");
                NotificationManagerCompat.from(ctx).cancel(tag, ID);
                Intent show = new Intent(ctx, ShowReceiver.class).setAction(ACTION_SHOW).putExtra("item", item).setData(Uri.parse(tag));
                PendingIntent pi = PendingIntent.getBroadcast(ctx, Math.abs(tag.hashCode() % 100000), show, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
                if (am != null) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 3L * 3600 * 1000, pi);
            } catch (Exception ignored) {
                // dato dañado: no se hace nada
            }
        }
    }

    public static class ShowReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            String item = intent.getStringExtra("item");
            if (item == null) return;
            try { show(ctx, new JSONObject(item), true); } catch (Exception ignored) { /* nada */ }
        }
    }
}
