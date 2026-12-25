package es.dagarin.agendario;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import es.dagarin.agendario.lite.R;
import java.io.File;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Notificaciones de Agendario Lite, sin servidor: la app deja aquí la lista de avisos y las fechas del año.
 *  - Avisos: una alarma a la hora de cada uno, con «Hecho» y «+1 hora».
 *  - Regalos por comprar: a las 9:00, solo a 30, 15 y 7 días (como mucho un día tarde), una por persona.
 *  - Semana del cumpleaños sin regalo: a las 9:00 de cada día, con «No avisar más» (solo ese cumpleaños).
 */
final class Avisos {
    private static final String CANAL_AVISOS = "avisos";
    private static final String CANAL_REGALOS = "regalos";
    private static final int PEDIR_DIARIA = 0x11E1;

    private Avisos() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("lite_avisos", Context.MODE_PRIVATE);
    }

    static File fotos(Context ctx) {
        File d = new File(ctx.getFilesDir(), "fotos-avisos");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    static String limpio(String id) { return id.replaceAll("[^A-Za-z0-9-]", ""); }

    static boolean permitido(Context ctx) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    private static void canales(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        NotificationChannel a = new NotificationChannel(CANAL_AVISOS, "Avisos", NotificationManager.IMPORTANCE_HIGH);
        a.setDescription("Llamar, escribir o anotar algo a la hora que elegiste");
        nm.createNotificationChannel(a);
        NotificationChannel g = new NotificationChannel(CANAL_REGALOS, "Regalos y cumpleaños", NotificationManager.IMPORTANCE_DEFAULT);
        g.setDescription("Regalos por comprar antes de una fecha señalada");
        nm.createNotificationChannel(g);
    }

    private static JSONArray lista(Context ctx, String clave) {
        try {
            return new JSONArray(prefs(ctx).getString(clave, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    // ---------- Lo que llega de la app ----------

    static synchronized void programar(Context ctx, String avisos, String fechas, String config) {
        JSONArray antes = lista(ctx, "avisos");
        prefs(ctx).edit().putString("avisos", avisos).putString("fechas", fechas).putString("config", config).apply();
        JSONArray ahora = lista(ctx, "avisos");
        // Los hechos, borrados o aplazados: fuera su alarma y su notificación
        for (int i = 0; i < antes.length(); i++) {
            JSONObject v = antes.optJSONObject(i);
            JSONObject n = buscar(ahora, v.optString("id"));
            if (n == null && "appointment".equals(v.optString("kind")) && v.optLong("startAt") <= System.currentTimeMillis())
                quitarAlarma(ctx, v.optString("id")); // la cita ya empezó: su notificación se queda
            else if (n == null) cancelar(ctx, v.optString("id"));
            else if (n.optLong("dueAt") != v.optLong("dueAt") && n.optLong("dueAt") > System.currentTimeMillis())
                NotificationManagerCompat.from(ctx).cancel(v.optString("id").hashCode());
        }
        programarTodo(ctx);
        quitarSobrantes(ctx);
    }

    static synchronized void programarTodo(Context ctx) {
        JSONArray l = lista(ctx, "avisos");
        Set<String> dados = new HashSet<>(prefs(ctx).getStringSet("dados", new HashSet<>()));
        Set<String> vivos = new HashSet<>();
        for (int i = 0; i < l.length(); i++) {
            JSONObject r = l.optJSONObject(i);
            String clave = r.optString("id") + "@" + r.optLong("dueAt");
            vivos.add(clave);
            if (!dados.contains(clave)) alarma(ctx, r);
        }
        dados.retainAll(vivos);
        prefs(ctx).edit().putStringSet("dados", dados).apply();
        programarDiaria(ctx);
    }

    private static JSONObject buscar(JSONArray l, String id) {
        for (int i = 0; i < l.length(); i++) if (id.equals(l.optJSONObject(i).optString("id"))) return l.optJSONObject(i);
        return null;
    }

    private static PendingIntent intentoAlarma(Context ctx, String id, int flags) {
        Intent i = new Intent(ctx, AvisosReceiver.class).setAction("lite.AVISO").setData(Uri.parse("aviso:" + id)).putExtra("id", id);
        return PendingIntent.getBroadcast(ctx, 0, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void ponerAlarma(Context ctx, long cuando, PendingIntent pi) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
        }
    }

    private static void alarma(Context ctx, JSONObject r) {
        long cuando = Math.max(r.optLong("dueAt"), System.currentTimeMillis() + 2000); // vencidos: avisa ya
        ponerAlarma(ctx, cuando, intentoAlarma(ctx, r.optString("id"), PendingIntent.FLAG_UPDATE_CURRENT));
    }

    private static void cancelar(Context ctx, String id) {
        quitarAlarma(ctx, id);
        NotificationManagerCompat.from(ctx).cancel(id.hashCode());
    }

    private static void quitarAlarma(Context ctx, String id) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = intentoAlarma(ctx, id, PendingIntent.FLAG_NO_CREATE);
        if (am != null && pi != null) am.cancel(pi);
    }

    // ---------- Avisos con hora ----------

    private static final String[] NOMBRES = {"call", "📞 Llamar", "email", "✉️ Enviar un correo", "message", "💬 Enviar un mensaje", "note", "📝 Anotar algo", "other", "⏰ Aviso"};

    static synchronized void sonar(Context ctx, String id) {
        JSONObject r = buscar(lista(ctx, "avisos"), id);
        if (r == null) return; // ya hecho o borrado
        if (r.optLong("dueAt") > System.currentTimeMillis() + 60_000) { alarma(ctx, r); return; }
        if (!permitido(ctx)) return; // saldrá cuando se dé el permiso
        if ("appointment".equals(r.optString("kind"))) {
            sonarCita(ctx, r);
            marcarDado(ctx, r);
            return;
        }
        String titulo = NOMBRES[NOMBRES.length - 1];
        for (int i = 0; i < NOMBRES.length; i += 2) if (NOMBRES[i].equals(r.optString("kind"))) titulo = NOMBRES[i + 1];
        String quien = r.optString("contactName");
        if (!quien.isEmpty()) titulo += " · " + quien;
        String texto = r.optString("text");
        String cid = r.optString("contactId");
        int n = id.hashCode();
        canales(ctx);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CANAL_AVISOS)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle(titulo)
            .setContentText(texto.isEmpty() ? "Aviso de Agendario Lite" : texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto.isEmpty() ? "Aviso de Agendario Lite" : texto))
            .setContentIntent(abrir(ctx, cid.isEmpty() ? "/reminders" : "/contacts/" + cid))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .addAction(0, "✓ Hecho", accion(ctx, "hecho", id))
            .addAction(0, "+1 hora", accion(ctx, "hora", id))
            .addAction(0, "Otro día…", abrir(ctx, "/reminders?posponer=" + id));
        if (!cid.isEmpty()) b.setLargeIcon(cara(ctx, cid, quien));
        lanzar(ctx, null, n, b);
        marcarDado(ctx, r);
    }

    private static void marcarDado(Context ctx, JSONObject r) {
        Set<String> dados = new HashSet<>(prefs(ctx).getStringSet("dados", new HashSet<>()));
        dados.add(r.optString("id") + "@" + r.optLong("dueAt"));
        prefs(ctx).edit().putStringSet("dados", dados).apply();
    }

    /** Cita: cuándo, dónde y con quién; «Entendido» y «Cómo llegar». */
    private static void sonarCita(Context ctx, JSONObject r) {
        String id = r.optString("id");
        String quien = r.optString("contactName");
        String lugar = r.optString("place");
        Date empieza = new Date(r.optLong("startAt", r.optLong("dueAt")));
        SimpleDateFormat dia = new SimpleDateFormat("yyyyMMdd", Locale.US);
        String cuando = dia.format(empieza).equals(dia.format(new Date())) ? "Hoy" : new SimpleDateFormat("EEE d MMM", Locale.getDefault()).format(empieza);
        cuando += r.optBoolean("allDay") ? " · todo el día" : " " + java.text.DateFormat.getTimeInstance(java.text.DateFormat.SHORT).format(empieza);
        String texto = cuando + (lugar.isEmpty() ? "" : " · " + lugar) + (quien.isEmpty() ? "" : " · con " + quien);
        canales(ctx);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CANAL_AVISOS)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle("📅 " + r.optString("text"))
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setContentIntent(abrir(ctx, r.optString("path", "/upcoming?vista=citas")))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .addAction(0, "✓ Entendido", accion(ctx, "visto", id));
        if (!lugar.isEmpty()) {
            Intent mapa = new Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=" + Uri.encode(lugar))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            b.addAction(0, "Cómo llegar", PendingIntent.getActivity(ctx, id.hashCode(), mapa, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        String cid = r.optString("contactId");
        if (!cid.isEmpty()) b.setLargeIcon(cara(ctx, cid, quien.contains(", ") ? quien.substring(0, quien.indexOf(", ")) : quien));
        lanzar(ctx, null, id.hashCode(), b);
    }

    /** «Hecho» o «+1 hora» desde la notificación: se aplica aquí y la app lo apunta al abrirse. */
    static synchronized void pulsado(Context ctx, String que, String id) {
        JSONArray l = lista(ctx, "avisos");
        JSONArray queda = new JSONArray();
        JSONArray pendientes = lista(ctx, "acciones");
        try {
            for (int i = 0; i < l.length(); i++) {
                JSONObject r = l.optJSONObject(i);
                if (!id.equals(r.optString("id"))) { queda.put(r); continue; }
                JSONObject a = new JSONObject().put("id", id);
                if ("hora".equals(que)) {
                    long luego = System.currentTimeMillis() + 3_600_000;
                    r.put("dueAt", luego);
                    queda.put(r);
                    alarma(ctx, r);
                    a.put("accion", "mover").put("dueAt", luego);
                } else {
                    a.put("accion", "hecho");
                }
                pendientes.put(a);
            }
        } catch (Exception ignored) {
            return;
        }
        prefs(ctx).edit().putString("avisos", queda.toString()).putString("acciones", pendientes.toString()).apply();
        NotificationManagerCompat.from(ctx).cancel(id.hashCode());
    }

    static synchronized JSONArray sacarAcciones(Context ctx) {
        JSONArray a = lista(ctx, "acciones");
        prefs(ctx).edit().remove("acciones").apply();
        return a;
    }

    // ---------- Regalos y cumpleaños (a las 9:00) ----------

    static void programarDiaria(Context ctx) {
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 9);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis()) c.add(Calendar.DAY_OF_YEAR, 1);
        Intent i = new Intent(ctx, AvisosReceiver.class).setAction("lite.DIARIA");
        ponerAlarma(ctx, c.getTimeInMillis(), PendingIntent.getBroadcast(ctx, PEDIR_DIARIA, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }

    private static String hoy() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static int faltan(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            return (int) Math.round((f.parse(iso).getTime() - f.parse(hoy()).getTime()) / 86_400_000.0);
        } catch (Exception e) {
            return 999;
        }
    }

    private static String base(JSONObject e) {
        return e.optString("contactId") + "|" + e.optString("key") + "|" + e.optString("date");
    }

    /** Fecha que lleva regalo y aún no lo tiene (las marcadas «No regalar» llegan sin estado). */
    private static boolean faltaRegalo(JSONObject e) {
        return "none".equals(e.optString("gift")) || "ideas".equals(e.optString("gift"));
    }

    private static JSONObject config(Context ctx) {
        try {
            return new JSONObject(prefs(ctx).getString("config", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** La revisión de cada mañana. Si el móvil estaba apagado, se hace al encenderlo (una vez al día). */
    static synchronized void revisar(Context ctx) {
        programarDiaria(ctx);
        if (hoy().equals(prefs(ctx).getString("revisado", "")) || !permitido(ctx)) return;
        prefs(ctx).edit().putString("revisado", hoy()).apply();
        JSONObject cfg = config(ctx);
        boolean regalos = cfg.optBoolean("regalos", true);
        boolean semana = cfg.optBoolean("semana", true);
        JSONArray plazos = cfg.optJSONArray("plazos");
        if (plazos == null) plazos = new JSONArray().put(30).put(15).put(7);
        Set<String> enviados = new HashSet<>(prefs(ctx).getStringSet("enviados", new HashSet<>()));
        Set<String> callados = new HashSet<>(prefs(ctx).getStringSet("callados", new HashSet<>()));
        Set<String> vigentes = new HashSet<>();
        JSONArray fechas = lista(ctx, "fechas");
        if (cfg.optBoolean("felicitar", true)) {
            for (int i = 0; i < fechas.length(); i++) {
                JSONObject e = fechas.optJSONObject(i);
                if (e.optBoolean("felicitar") && faltan(e.optString("date")) == 0) felicitar(ctx, e);
            }
        }
        for (int i = 0; i < fechas.length(); i++) {
            JSONObject e = fechas.optJSONObject(i);
            int d = faltan(e.optString("date"));
            if (d < 0 || d > 30) continue;
            String b = base(e);
            vigentes.add(b);
            if (!faltaRegalo(e)) continue;
            boolean cumple = "birthday".equals(e.optString("kind"));
            if (cumple && semana && d <= 6) {
                if (!callados.contains(b)) notificarFecha(ctx, e, d, true, false);
                continue;
            }
            if (!regalos) continue;
            for (int k = 0; k < plazos.length(); k++) {
                int p = plazos.optInt(k);
                // Solo el día del plazo (o el siguiente si no se pudo a su hora)
                if (d != p && d != p - 1) continue;
                if (enviados.add(b + "#" + p)) notificarFecha(ctx, e, d, false, false);
            }
        }
        enviados.removeIf(x -> !vigentes.contains(x.substring(0, x.lastIndexOf('#'))));
        callados.removeIf(x -> !vigentes.contains(x));
        prefs(ctx).edit().putStringSet("enviados", enviados).putStringSet("callados", callados).apply();
    }

    private static void notificarFecha(Context ctx, JSONObject e, int d, boolean semana, boolean prueba) {
        canales(ctx);
        String b = base(e);
        String quien = e.optString("contactName");
        String cuando = d == 0 ? "hoy" : d == 1 ? "mañana" : "en " + d + " días";
        boolean cumple = "birthday".equals(e.optString("kind"));
        String que = cumple ? "Cumpleaños" : e.optString("label", "Fecha señalada");
        int ideas = e.optInt("openGiftIdeas");
        String texto = que + " " + cuando + " y aún sin regalo" + (ideas > 0 ? " (tienes " + ideas + (ideas == 1 ? " idea)" : " ideas)") : "");
        String etiqueta = "fecha:" + b;
        NotificationCompat.Builder n = new NotificationCompat.Builder(ctx, CANAL_REGALOS)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle((cumple ? "🎂 " : "🎁 ") + quien)
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setLargeIcon(cara(ctx, e.optString("contactId"), quien))
            .setContentIntent(abrir(ctx, "/contacts/" + e.optString("contactId")))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER);
        if (semana) n.addAction(0, "No avisar más", accion(ctx, prueba ? "nada" : "callar", b));
        lanzar(ctx, etiqueta, etiqueta.hashCode(), n);
    }

    static synchronized void callar(Context ctx, String b) {
        Set<String> callados = new HashSet<>(prefs(ctx).getStringSet("callados", new HashSet<>()));
        callados.add(b);
        prefs(ctx).edit().putStringSet("callados", callados).apply();
    }

    static void quitarNotificacion(Context ctx, String b) {
        NotificationManagerCompat.from(ctx).cancel("fecha:" + b, ("fecha:" + b).hashCode());
    }

    /** Si ya se compró el regalo (o cambió la fecha), la notificación que siga en pantalla se quita. */
    private static void quitarSobrantes(Context ctx) {
        if (Build.VERSION.SDK_INT < 23) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        Set<String> pendientes = new HashSet<>();
        JSONArray fechas = lista(ctx, "fechas");
        for (int i = 0; i < fechas.length(); i++) if (faltaRegalo(fechas.optJSONObject(i))) pendientes.add("fecha:" + base(fechas.optJSONObject(i)));
        for (StatusBarNotification s : nm.getActiveNotifications()) {
            String t = s.getTag();
            if (t != null && t.startsWith("fecha:") && !pendientes.contains(t)) nm.cancel(t, s.getId());
        }
    }

    /** «Probar una notificación»: la del próximo cumpleaños, tal como se vería. */
    static boolean probar(Context ctx, boolean felicitacion) {
        JSONArray fechas = lista(ctx, "fechas");
        for (int i = 0; i < fechas.length(); i++) {
            JSONObject e = fechas.optJSONObject(i);
            int d = faltan(e.optString("date"));
            if (d >= 0 && "birthday".equals(e.optString("kind"))) {
                if (permitido(ctx)) {
                    if (felicitacion) felicitar(ctx, e);
                    else notificarFecha(ctx, e, d, true, true);
                }
                return true;
            }
        }
        return false;
    }

    // ---------- Felicitación del día ----------

    private static final String CANAL_FELICITAR = "felicitar";

    private static String etiquetaFelicitar(JSONObject e) {
        return "felicitar:" + e.optString("contactId") + "|" + e.optString("key");
    }

    /** Intent para escribir con la app elegida (sin enviar nada). */
    private static Intent chat(JSONObject e) {
        String num = e.optString("chat");
        String cifras = num.replaceAll("[^0-9]", "");
        switch (e.optString("chatApp", "whatsapp")) {
            case "sms": return new Intent(Intent.ACTION_VIEW, Uri.parse("sms:" + num));
            case "telegram": return new Intent(Intent.ACTION_VIEW, Uri.parse("tg://resolve?phone=" + cifras)).setPackage("org.telegram.messenger");
            case "signal": return new Intent(Intent.ACTION_VIEW, Uri.parse("https://signal.me/#p/+" + cifras));
            case "whatsapp_business": return new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + cifras)).setPackage("com.whatsapp.w4b");
            default: return new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + cifras)).setPackage("com.whatsapp");
        }
    }

    private static PendingIntent fuera(Context ctx, String etiqueta, int cual, Intent i) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(ctx, (etiqueta + cual).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void felicitar(Context ctx, JSONObject e) {
        if (!permitido(ctx)) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(CANAL_FELICITAR, "Felicitar hoy", NotificationManager.IMPORTANCE_DEFAULT);
            c.setDescription("A las 9:00 del día, con botones para felicitar");
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(c);
        }
        String quien = e.optString("contactName");
        boolean cumple = "birthday".equals(e.optString("kind"));
        int anos = e.optInt("turning", 0);
        String titulo = cumple ? "🎂 Hoy es el cumpleaños de " + quien : "🎉 Hoy: " + e.optString("label") + " de " + quien;
        String texto = (cumple && anos > 0 ? "Cumple " + anos + " años. " : "") + "¿Quieres felicitar" + (cumple ? "le" : "los") + "?";
        String etiqueta = etiquetaFelicitar(e);
        NotificationCompat.Builder n = new NotificationCompat.Builder(ctx, CANAL_FELICITAR)
            .setSmallIcon(R.drawable.ic_stat_note)
            .setContentTitle(titulo)
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setLargeIcon(cara(ctx, e.optString("contactId"), quien))
            .setContentIntent(abrir(ctx, "/contacts/" + e.optString("contactId")))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER);
        // Android enseña tres botones: dos para felicitar y «Más tarde»
        int puestos = 0;
        if (!e.optString("chat").isEmpty()) { n.addAction(0, "Escribir", fuera(ctx, etiqueta, 1, chat(e))); puestos++; }
        if (!e.optString("phone").isEmpty()) { n.addAction(0, "Llamar", fuera(ctx, etiqueta, 2, new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + e.optString("phone"))))); puestos++; }
        if (!e.optString("email").isEmpty() && puestos < 2) n.addAction(0, "Correo", fuera(ctx, etiqueta, 3, new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:" + e.optString("email")))));
        n.addAction(0, "Más tarde", accion(ctx, "luego", e.toString()));
        lanzar(ctx, etiqueta, etiqueta.hashCode(), n);
    }

    private static PendingIntent alarmaFelicitar(Context ctx, String item, String etiqueta) {
        Intent i = new Intent(ctx, AvisosReceiver.class).setAction("lite.FELICITAR").setData(Uri.parse("felicitar:" + Uri.encode(etiqueta))).putExtra("item", item);
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** «Más tarde»: se quita y vuelve a salir dentro de 3 horas. */
    static void felicitarLuego(Context ctx, String item) {
        try {
            String etiqueta = etiquetaFelicitar(new JSONObject(item));
            NotificationManagerCompat.from(ctx).cancel(etiqueta, etiqueta.hashCode());
            ponerAlarma(ctx, System.currentTimeMillis() + 3 * 3_600_000L, alarmaFelicitar(ctx, item, etiqueta));
        } catch (Exception ignored) {
            // dato dañado: no se hace nada
        }
    }

    // ---------- Comunes ----------

    private static void lanzar(Context ctx, String etiqueta, int id, NotificationCompat.Builder b) {
        try {
            NotificationManagerCompat.from(ctx).notify(etiqueta, id, b.build());
        } catch (SecurityException ignored) {
            // sin permiso
        }
    }

    private static PendingIntent abrir(Context ctx, String ruta) {
        Intent i = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .setData(Uri.parse("abrir:" + ruta)).putExtra("agendarioPath", ruta);
        return PendingIntent.getActivity(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent accion(Context ctx, String que, String id) {
        Intent i = new Intent(ctx, AccionReceiver.class).setAction(que).setData(Uri.parse("accion:" + que + "/" + Uri.encode(id))).putExtra("id", id);
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Foto redonda del contacto, o sus iniciales con los colores de la app. */
    private static final int[] COLORES = {0xFF4F46E5, 0xFF0284C7, 0xFF7C3AED, 0xFFE11D48, 0xFFD97706, 0xFF059669};
    private static final int LADO = 192;

    private static Bitmap cara(Context ctx, String id, String nombre) {
        Bitmap salida = Bitmap.createBitmap(LADO, LADO, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(salida);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        File f = new File(fotos(ctx), limpio(id));
        Bitmap foto = f.exists() ? BitmapFactory.decodeFile(f.getAbsolutePath()) : null;
        if (foto != null) {
            int s = Math.min(foto.getWidth(), foto.getHeight());
            Bitmap cuadro = Bitmap.createBitmap(foto, (foto.getWidth() - s) / 2, (foto.getHeight() - s) / 2, s, s);
            p.setShader(new BitmapShader(Bitmap.createScaledBitmap(cuadro, LADO, LADO, true), Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
            c.drawCircle(LADO / 2f, LADO / 2f, LADO / 2f, p);
            return salida;
        }
        String[] partes = nombre.trim().isEmpty() ? new String[0] : nombre.trim().split("\\s+");
        String iniciales = partes.length == 0 ? "?" : partes.length == 1 ? partes[0].substring(0, 1) : partes[0].substring(0, 1) + partes[1].substring(0, 1);
        int suma = 0;
        for (int i = 0; i < id.length(); i++) suma += id.charAt(i);
        p.setColor(COLORES[suma % COLORES.length]);
        c.drawCircle(LADO / 2f, LADO / 2f, LADO / 2f, p);
        p.setColor(0xFFFFFFFF);
        p.setTextSize(LADO * 0.4f);
        p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        p.setTextAlign(Paint.Align.CENTER);
        String t = iniciales.toUpperCase();
        Rect r = new Rect();
        p.getTextBounds(t, 0, t.length(), r);
        c.drawText(t, LADO / 2f, LADO / 2f + r.height() / 2f, p);
        return salida;
    }
}
