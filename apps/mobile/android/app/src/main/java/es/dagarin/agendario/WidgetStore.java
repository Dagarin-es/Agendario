package es.dagarin.agendario;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Datos de los widgets (2.9.0): la web o la revisión de las 9:00 guardan aquí una foto reducida de
 * /api/upcoming/widgets (próximas fechas, favoritos y lo que se felicita hoy) y los widgets solo la pintan.
 * Las fotos de los contactos se bajan antes, para que salgan sin conexión.
 */
final class WidgetStore {
    private WidgetStore() {}

    private static SharedPreferences prefs(Context ctx) { return CallSync.prefs(ctx); }

    static JSONObject data(Context ctx) {
        try { return new JSONObject(prefs(ctx).getString("widgetData", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static JSONArray array(Context ctx, String key) {
        JSONArray a = data(ctx).optJSONArray(key);
        return a == null ? new JSONArray() : a;
    }

    /** Guarda lo que manda la web (desde el hilo principal: la descarga de fotos va en segundo plano). */
    static void saveAsync(Context ctx, String json) {
        final Context app = ctx.getApplicationContext();
        try { new JSONObject(json); } catch (Exception e) { return; }
        prefs(app).edit().putString("widgetData", keepCalendar(app, json)).apply();
        Widgets.refreshAll(app); // ya con lo que haya guardado
        new Thread(() -> { prefetch(app); Widgets.refreshAll(app); }).start();
    }

    /** Segundo plano: trae los datos del servidor, los guarda y refresca los widgets. Devuelve el JSON o null. */
    static String fetch(Context ctx) {
        try {
            if (!Net.configured(ctx)) return null;
            Net.Res r = Net.request(ctx, "GET", "/api/upcoming/widgets", null, 15000);
            if (!r.ok()) return null;
            new JSONObject(r.body);
            prefs(ctx).edit().putString("widgetData", keepCalendar(ctx, r.body)).apply();
            prefetch(ctx);
            Widgets.refreshAll(ctx);
            return r.body;
        } catch (Exception e) {
            return null; // sin conexión: se queda lo guardado
        }
    }

    /** 3.2.0 · si un calendario no respondió (`calendar.ok` falso) o falta el bloque, se conservan los eventos que ya estaban guardados. */
    private static String keepCalendar(Context ctx, String json) {
        try {
            JSONObject neu = new JSONObject(json);
            JSONObject c = neu.optJSONObject("calendar");
            if (c != null && c.optBoolean("ok", false)) return json;
            JSONObject old = data(ctx).optJSONObject("calendar");
            if (old == null) return json;
            neu.put("calendar", old); // con un calendario caído se prefiere lo anterior a un hueco
            return neu.toString();
        } catch (Exception e) {
            return json;
        }
    }

    /** Fotos de los contactos que salen en los widgets. */
    private static void prefetch(Context ctx) {
        try {
            JSONArray next = array(ctx, "next");
            for (int i = 0; i < Math.min(next.length(), 10); i++) {
                JSONObject e = next.optJSONObject(i);
                if (e == null) continue;
                ContactPhotos.round(ctx, e.optString("contactId"), e.optString("name"), true);
                if (i < 6 && e.optBoolean("hasPhoto")) ContactPhotos.big(ctx, e.optString("contactId"), true);
            }
            prefetchEfem(ctx);
            JSONArray fav = array(ctx, "favorites");
            for (int i = 0; i < Math.min(fav.length(), 12); i++) {
                JSONObject f = fav.optJSONObject(i);
                if (f != null) ContactPhotos.round(ctx, f.optString("contactId"), f.optString("name"), true);
            }
        } catch (Exception ignored) {
            // sin fotos: salen las iniciales
        }
    }

    // ---------- Ajustes de cada widget (2.10.0) ----------

    /** Fondo: 0 sólido (por defecto) · 1 cristal. */
    static int style(Context ctx, int id) { return prefs(ctx).getInt("wstyle_" + id, 0); }
    /** Transparencia del cristal: 0 suave · 1 media (por defecto) · 2 intensa. */
    static int level(Context ctx, int id) { return prefs(ctx).getInt("wlevel_" + id, 1); }
    /** Efemérides: enseñar su foto (por defecto sí). */
    static boolean showPhoto(Context ctx, int id) { return prefs(ctx).getBoolean("wphoto_" + id, true); }

    /** Aspecto (2.10.1, Próximas fechas y Efemérides): 0 fichas (por defecto) · 1 lista. */
    static int mode(Context ctx, int id) { return prefs(ctx).getInt("wmode_" + id, 0); }

    static void saveConfig(Context ctx, int id, int style, int level, boolean photo, int mode) {
        prefs(ctx).edit().putInt("wstyle_" + id, style).putInt("wlevel_" + id, level).putBoolean("wphoto_" + id, photo).putInt("wmode_" + id, mode).apply();
    }

    // ---------- Calendario y Agenda (3.2.0) ----------

    /** Calendarios que enseña este widget (claves), o null = todos. */
    static java.util.Set<String> calKeys(Context ctx, int id) {
        String s = prefs(ctx).getString("wcals_" + id, "");
        if (s.isEmpty()) return null;
        try {
            JSONArray a = new JSONArray(s);
            java.util.HashSet<String> out = new java.util.HashSet<>();
            for (int i = 0; i < a.length(); i++) out.add(a.optString(i));
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    /** Calendario: 0 semana (por defecto) · 1 mes. */
    static int calView(Context ctx, int id) { return prefs(ctx).getInt("wcalview_" + id, 0); }

    /** Mes o semana que se enseña respecto a hoy (0 = el actual). */
    static int offset(Context ctx, int id) { return prefs(ctx).getInt("woff_" + id, 0); }

    static void setOffset(Context ctx, int id, int off) { prefs(ctx).edit().putInt("woff_" + id, off).apply(); }

    /** `keys` null = todos los calendarios. */
    static void saveCalConfig(Context ctx, int id, int view, java.util.Collection<String> keys) {
        SharedPreferences.Editor e = prefs(ctx).edit().putInt("wcalview_" + id, view).putInt("woff_" + id, 0);
        if (keys == null) e.remove("wcals_" + id); else e.putString("wcals_" + id, new JSONArray(keys).toString());
        e.apply();
    }

    static void forget(Context ctx, int[] ids) {
        SharedPreferences.Editor e = prefs(ctx).edit();
        for (int id : ids) e.remove("wstyle_" + id).remove("wlevel_" + id).remove("wphoto_" + id).remove("wmode_" + id).remove("wcals_" + id).remove("wcalview_" + id).remove("woff_" + id);
        e.apply();
    }

    // ---------- Fotos de las efemérides ----------

    private static File efemFile(Context ctx, String id) {
        File d = new File(ctx.getFilesDir(), "efem-photos");
        if (!d.exists()) d.mkdirs();
        return new File(d, id.replaceAll("[^A-Za-z0-9-]", "") + ".img");
    }

    /** Foto guardada de la efeméride, o null. */
    static android.graphics.Bitmap efemPhoto(Context ctx, String id) {
        File f = efemFile(ctx, id);
        if (!f.exists()) return null;
        android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        android.graphics.BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        int sample = 1;
        while (Math.max(o.outWidth, o.outHeight) / (sample * 2) >= 800) sample *= 2;
        o = new android.graphics.BitmapFactory.Options();
        o.inSampleSize = sample;
        return android.graphics.BitmapFactory.decodeFile(f.getAbsolutePath(), o);
    }

    private static void prefetchEfem(Context ctx) {
        try {
            String server = prefs(ctx).getString("server", "");
            if (server.isEmpty()) return;
            JSONArray list = array(ctx, "efemerides");
            for (int i = 0; i < Math.min(list.length(), 6); i++) {
                JSONObject e = list.optJSONObject(i);
                if (e == null || !e.optBoolean("hasPhoto")) continue;
                File out = efemFile(ctx, e.optString("id"));
                if (out.exists() && System.currentTimeMillis() - out.lastModified() < 7L * 24 * 3600 * 1000) continue;
                HttpURLConnection con = (HttpURLConnection) new URL(server + "/api/personal-events/" + e.optString("id") + "/photo?size=full").openConnection();
                con.setConnectTimeout(4000);
                con.setReadTimeout(6000);
                con.setRequestProperty("Authorization", "Bearer " + prefs(ctx).getString("token", ""));
                con.setRequestProperty("X-Agendario-Client", "app");
                if (con.getResponseCode() != 200) continue;
                File tmp = new File(out.getPath() + ".tmp");
                try (InputStream in = con.getInputStream(); FileOutputStream fo = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = in.read(buf)) > 0) fo.write(buf, 0, n);
                }
                tmp.renameTo(out);
            }
        } catch (Exception ignored) {
            // sin conexión: se queda lo guardado
        }
    }

    // ---------- Fechas ----------

    static int daysUntil(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US); // los dos días en la zona del móvil
            return (int) Math.round((f.parse(iso).getTime() - f.parse(f.format(new Date())).getTime()) / 86_400_000.0);
        } catch (Exception e) {
            return 999;
        }
    }

    static String when(int d) {
        return d <= 0 ? "hoy" : d == 1 ? "mañana" : "en " + d + " días";
    }

    /** Semáforo: 0 gris (falta mucho o sin regalo previsto) · 1 ámbar (≤30 días sin regalo) · 2 rojo (≤15 días sin regalo) · 3 verde (regalo comprado). */
    static int state(JSONObject e, int d) {
        String gift = e.optString("gift", "");
        if ("bought".equals(gift) || "given".equals(gift)) return 3;
        if (!"none".equals(gift) && !"ideas".equals(gift)) return 0;
        return d <= 15 ? 2 : d <= 30 ? 1 : 0;
    }

    static int color(int state) {
        switch (state) {
            case 1: return 0xFFF59E0B;
            case 2: return 0xFFDC2626;
            case 3: return 0xFF16A34A;
            default: return 0xFF94A3B8;
        }
    }
}
