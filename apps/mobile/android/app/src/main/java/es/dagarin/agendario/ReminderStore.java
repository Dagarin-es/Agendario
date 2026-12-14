package es.dagarin.agendario;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Recordatorios en el móvil: la app (o la revisión cada 2 horas) pasa la lista de pendientes y aquí se
 * programa una alarma para cada uno. Así avisa a su hora aunque no haya conexión en ese momento.
 */
final class ReminderStore {
    static final String CHANNEL = "reminders";
    private ReminderStore() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("agendario_reminders", Context.MODE_PRIVATE);
    }

    static void channel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Avisos", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Llamar, escribir o anotar algo a la hora que elegiste");
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    /** Lista nueva desde el servidor (JSON: id, kind, text, dueAt ms, contactId, contactName). */
    static synchronized void set(Context ctx, String json) {
        JSONArray list;
        try {
            list = new JSONArray(json);
        } catch (Exception e) {
            return;
        }
        SharedPreferences p = prefs(ctx);
        // Se cancelan las alarmas de los que ya no están (hechos o borrados)
        Set<String> now = new HashSet<>();
        for (int i = 0; i < list.length(); i++) now.add(list.optJSONObject(i).optString("id"));
        for (String old : p.getStringSet("ids", new HashSet<>())) if (!now.contains(old)) cancel(ctx, old);
        p.edit().putString("list", list.toString()).putStringSet("ids", now).apply();
        scheduleAll(ctx);
        schedulePeriodic(ctx);
        AppBadges.refreshOverdue(ctx);
        // 2.4.2 · Las fotos se guardan ya, con red, para que el aviso (que sale a su hora, quizá sin red) las tenga
        ContactPhotos.prefetch(ctx, list.toString());
        AppBadges.scheduleDaily(ctx);
    }

    static synchronized void scheduleAll(Context ctx) {
        SharedPreferences p = prefs(ctx);
        Set<String> notified = new HashSet<>(p.getStringSet("notified", new HashSet<>()));
        try {
            JSONArray list = new JSONArray(p.getString("list", "[]"));
            Set<String> keep = new HashSet<>();
            for (int i = 0; i < list.length(); i++) {
                JSONObject r = list.optJSONObject(i);
                String key = r.optString("id") + "@" + r.optLong("dueAt");
                keep.add(key);
                if (notified.contains(key)) continue; // ya avisado a esa hora
                schedule(ctx, r);
            }
            notified.retainAll(keep);
            p.edit().putStringSet("notified", notified).apply();
        } catch (Exception ignored) {
            // lista no válida
        }
    }

    static JSONObject find(Context ctx, String id) {
        try {
            JSONArray list = new JSONArray(prefs(ctx).getString("list", "[]"));
            for (int i = 0; i < list.length(); i++) if (id.equals(list.optJSONObject(i).optString("id"))) return list.optJSONObject(i);
        } catch (Exception ignored) {
            // nada
        }
        return null;
    }

    private static PendingIntent alarmIntent(Context ctx, String id, int flags) {
        Intent i = new Intent(ctx, ReminderReceiver.class).setAction("es.dagarin.agendario.REMINDER." + id).putExtra("id", id);
        return PendingIntent.getBroadcast(ctx, id.hashCode(), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void schedule(Context ctx, JSONObject r) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long at = Math.max(r.optLong("dueAt"), System.currentTimeMillis() + 2000); // vencidos: avisa ya
        PendingIntent pi = alarmIntent(ctx, r.optString("id"), PendingIntent.FLAG_UPDATE_CURRENT);
        boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
        try {
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            try { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); } catch (Exception ignored) { /* sin alarmas */ }
        }
    }

    static void cancel(Context ctx, String id) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmIntent(ctx, id, PendingIntent.FLAG_NO_CREATE);
        if (am != null && pi != null) am.cancel(pi);
        NotificationManagerCompat.from(ctx).cancel(id.hashCode());
    }

    static synchronized void markNotified(Context ctx, JSONObject r) {
        SharedPreferences p = prefs(ctx);
        Set<String> n = new HashSet<>(p.getStringSet("notified", new HashSet<>()));
        n.add(r.optString("id") + "@" + r.optLong("dueAt"));
        p.edit().putStringSet("notified", n).apply();
    }

    /** Quita uno de la lista local (hecho) */
    static synchronized void remove(Context ctx, String id) {
        SharedPreferences p = prefs(ctx);
        try {
            JSONArray list = new JSONArray(p.getString("list", "[]"));
            JSONArray out = new JSONArray();
            for (int i = 0; i < list.length(); i++) if (!id.equals(list.optJSONObject(i).optString("id"))) out.put(list.optJSONObject(i));
            p.edit().putString("list", out.toString()).apply();
        } catch (Exception ignored) {
            // nada
        }
        cancel(ctx, id);
        AppBadges.refreshOverdue(ctx);
    }

    /** Cambia la hora de uno (posponer) y lo vuelve a programar */
    static synchronized void move(Context ctx, String id, long dueAt) {
        SharedPreferences p = prefs(ctx);
        try {
            JSONArray list = new JSONArray(p.getString("list", "[]"));
            for (int i = 0; i < list.length(); i++) {
                JSONObject r = list.optJSONObject(i);
                if (id.equals(r.optString("id"))) {
                    r.put("dueAt", dueAt);
                    schedule(ctx, r);
                }
            }
            p.edit().putString("list", list.toString()).apply();
        } catch (Exception ignored) {
            // nada
        }
        AppBadges.refreshOverdue(ctx);
    }

    /** Revisión cada 2 horas: trae los recordatorios creados desde la web. */
    static void schedulePeriodic(Context ctx) {
        Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest w = new PeriodicWorkRequest.Builder(ReminderSyncWorker.class, 2, TimeUnit.HOURS).setConstraints(net).build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("reminders-periodic", ExistingPeriodicWorkPolicy.KEEP, w);
    }

    static final String[] LABELS = {"call", "Llamar", "email", "Enviar un correo", "message", "Enviar un mensaje", "note", "Anotar algo", "other", "Aviso"};
    static final String[] ICONS = {"call", "📞", "email", "✉️", "message", "💬", "note", "📝", "other", "⏰"};

    static String pick(String[] map, String kind) {
        for (int i = 0; i < map.length; i += 2) if (map[i].equals(kind)) return map[i + 1];
        return map[map.length - 1];
    }

    /** Aviso de una cita: título, hora, lugar y personas; «Cómo llegar» y «Entendido» (en el coche, «Marcar como leído»). */
    static void notifyAppointment(Context ctx, JSONObject r) {
        if (!CallNotify.allowed(ctx)) return;
        try {
            notifyAppointmentFull(ctx, r);
        } catch (Exception e) {
            // 2.2.1 · Si algo del aviso completo falla (foto, estilo de coche, acciones…), sale uno sencillo: nunca se pierde la cita
            try {
                channel(ctx);
                String id = r.optString("id");
                int nid = id.hashCode();
                String place = r.optString("place");
                String who = r.optString("contactName");
                String text = (place.isEmpty() ? "" : place) + (who.isEmpty() ? "" : (place.isEmpty() ? "" : " · ") + "con " + who);
                NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL)
                    .setSmallIcon(R.drawable.ic_stat_note)
                    .setContentTitle("📅 " + r.optString("text"))
                    .setContentText(text.isEmpty() ? "Cita de Agendario" : text)
                    .setContentIntent(CallNotify.openPath(ctx, nid + 1, r.optString("path", "/upcoming?vista=citas")))
                    .setAutoCancel(true)
                    .setCategory(NotificationCompat.CATEGORY_EVENT)
                    .setPriority(NotificationCompat.PRIORITY_HIGH);
                NotificationManagerCompat.from(ctx).notify(nid, nb.build());
            } catch (Exception ignored) {
                // sin permiso o sin canal: no hay más que hacer
            }
        }
    }

    private static void notifyAppointmentFull(Context ctx, JSONObject r) {
        channel(ctx);
        String id = r.optString("id");
        int nid = id.hashCode();
        String who = r.optString("contactName");
        String name = r.optString("text");
        String place = r.optString("place");
        long startAt = r.optLong("startAt", r.optLong("dueAt"));
        java.util.Date start = new java.util.Date(startAt);
        java.util.Calendar a = java.util.Calendar.getInstance();
        java.util.Calendar b = java.util.Calendar.getInstance();
        b.setTime(start);
        boolean today = a.get(java.util.Calendar.YEAR) == b.get(java.util.Calendar.YEAR) && a.get(java.util.Calendar.DAY_OF_YEAR) == b.get(java.util.Calendar.DAY_OF_YEAR);
        String day = today ? "hoy" : new java.text.SimpleDateFormat("EEE d MMM", java.util.Locale.getDefault()).format(start);
        String time = java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT).format(start);
        String when = r.optBoolean("allDay") ? "Todo el día (" + day + ")" : (today ? "Hoy" : day) + " " + time;
        String text = when + (place.isEmpty() ? "" : " · " + place) + (who.isEmpty() ? "" : " · con " + who);
        String spoken = "Cita: " + name + ". " + when + (place.isEmpty() ? "" : ", en " + place) + (who.isEmpty() ? "" : ", con " + who) + ".";
        PendingIntent open = CallNotify.openPath(ctx, nid + 1, r.optString("path", "/upcoming?vista=citas"));
        Intent done = new Intent(ctx, ReminderActionReceiver.class).setAction("done").putExtra("id", id);
        NotificationCompat.Action doneAction = new NotificationCompat.Action.Builder(0, "✓ Entendido",
                PendingIntent.getBroadcast(ctx, nid + 2, done, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
            .setShowsUserInterface(false)
            .build();
        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle("📅 " + name)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(open)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .addAction(doneAction);
        // Foto (o iniciales) del primer contacto, solo si ya está guardada: aquí no se puede bajar de la red
        String cid = r.optString("contactId");
        androidx.core.graphics.drawable.IconCompat icon = null;
        if (!cid.isEmpty()) {
            String first = who.contains(", ") ? who.substring(0, who.indexOf(", ")) : who;
            android.graphics.Bitmap photo = null;
            try { photo = ContactPhotos.round(ctx, cid, first, false); } catch (Exception ignored) { /* sin foto */ }
            if (photo != null) {
                nb.setLargeIcon(photo);
                icon = androidx.core.graphics.drawable.IconCompat.createWithBitmap(photo);
            }
        }
        // Android Auto lee el estilo de mensaje en voz alta
        nb.setStyle(CallNotify.carStyle(who.isEmpty() ? "Cita" : who, spoken, icon));
        if (!place.isEmpty()) {
            Intent geo = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("geo:0,0?q=" + android.net.Uri.encode(place))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            nb.addAction(new NotificationCompat.Action(0, "Cómo llegar", PendingIntent.getActivity(ctx, nid + 3, geo, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)));
        } else {
            nb.addAction(new NotificationCompat.Action(0, "Abrir", open));
        }
        try {
            NotificationManagerCompat.from(ctx).notify(nid, nb.build());
        } catch (SecurityException ignored) {
            // sin permiso
        }
    }

    /** Aviso de poco espacio en el disco del servidor (solo administrador): abre Ajustes › Copias. */
    private static void notifyStorage(Context ctx, JSONObject r) {
        if (!CallNotify.allowed(ctx)) return;
        channel(ctx);
        String id = r.optString("id");
        int nid = id.hashCode();
        String text = r.optString("text");
        PendingIntent open = CallNotify.openPath(ctx, nid + 1, r.optString("path", "/settings?tab=servidor"));
        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle("💾 Poco espacio en disco")
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(open)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .addAction(new NotificationCompat.Action(0, "Abrir", open));
        try {
            NotificationManagerCompat.from(ctx).notify(nid, nb.build());
        } catch (SecurityException ignored) {
            // sin permiso
        }
    }

    /** Aviso del recordatorio, con «Abrir», «Hecho» y «+1 hora». */
    static void notify(Context ctx, JSONObject r) {
        if ("appointment".equals(r.optString("kind"))) {
            notifyAppointment(ctx, r);
            return;
        }
        if ("storage".equals(r.optString("kind"))) {
            notifyStorage(ctx, r);
            return;
        }
        if (!CallNotify.allowed(ctx)) return;
        channel(ctx);
        String id = r.optString("id");
        int nid = id.hashCode();
        String kind = r.optString("kind");
        String who = r.optString("contactName");
        String title = pick(ICONS, kind) + " " + pick(LABELS, kind) + (who.isEmpty() ? "" : (kind.equals("other") || kind.equals("note") ? " · " : " a ") + who);
        String text = r.optString("text");
        String cid = r.optString("contactId");
        PendingIntent open = CallNotify.openPath(ctx, nid + 1, cid.isEmpty() ? "/reminders" : "/contacts/" + cid);
        Intent done = new Intent(ctx, ReminderActionReceiver.class).setAction("done").putExtra("id", id);
        Intent later = new Intent(ctx, ReminderActionReceiver.class).setAction("later").putExtra("id", id);
        // Estilo de mensaje: Android Auto lo lee en voz alta («Hecho» = marcar como leído; responder = apunte en la ficha)
        String spoken = pick(LABELS, kind) + (who.isEmpty() ? "" : " · " + who) + (text.isEmpty() ? "" : ". " + text);
        NotificationCompat.Action doneAction = new NotificationCompat.Action.Builder(0, "✓ Hecho",
                PendingIntent.getBroadcast(ctx, nid + 2, done, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
            .setShowsUserInterface(false)
            .build();
        // 2.4.2 · Foto (o iniciales) del contacto, como en las citas
        android.graphics.Bitmap photo = null;
        if (!cid.isEmpty()) {
            String first = who.contains(", ") ? who.substring(0, who.indexOf(", ")) : who;
            try { photo = ContactPhotos.round(ctx, cid, first, false); } catch (Exception ignored) { /* sin foto */ }
        }
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle(title)
            .setContentText(text.isEmpty() ? "Aviso de Agendario" : text)
            .setStyle(CallNotify.carStyle(who.isEmpty() ? "Agendario" : who, spoken, photo != null ? androidx.core.graphics.drawable.IconCompat.createWithBitmap(photo) : null))
            .setContentIntent(open)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .addAction(doneAction)
            .addAction(new NotificationCompat.Action(0, "+1 hora", PendingIntent.getBroadcast(ctx, nid + 3, later, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)))
            // 2.7.0 · «Otro día…»: abre la app en el aviso, con la ventana de posponer (mañana, otro día y hora…)
            .addAction(new NotificationCompat.Action(0, "Otro día…", CallNotify.openPath(ctx, nid + 5, "/reminders?posponer=" + id)));
        if (photo != null) b.setLargeIcon(photo);
        if (!cid.isEmpty()) {
            // Responder (en el coche, dictando): lo dicho se guarda como apunte en la ficha del contacto
            Intent ri = new Intent(ctx, NoteReplyReceiver.class).putExtra("target", "contact").putExtra("id", cid)
                .putExtra("notificationId", nid).putExtra("title", title);
            b.addAction(CallNotify.reply(ctx, nid + 4, "Apunte para " + who, ri, "Apuntar"));
        } else {
            b.addAction(new NotificationCompat.Action(0, "Abrir", open));
        }
        try {
            NotificationManagerCompat.from(ctx).notify(nid, b.build());
        } catch (SecurityException ignored) {
            // sin permiso
        }
    }
}
