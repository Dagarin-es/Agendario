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
 * Las fotos de los contactos y las de los regalos comprados se bajan antes, para que salgan sin conexión.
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
        prefs(app).edit().putString("widgetData", json).apply();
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
            prefs(ctx).edit().putString("widgetData", r.body).apply();
            prefetch(ctx);
            Widgets.refreshAll(ctx);
            return r.body;
        } catch (Exception e) {
            return null; // sin conexión: se queda lo guardado
        }
    }

    /** Fotos de los contactos y de los regalos que salen en los widgets. */
    private static void prefetch(Context ctx) {
        try {
            JSONArray next = array(ctx, "next");
            for (int i = 0; i < Math.min(next.length(), 4); i++) {
                JSONObject e = next.optJSONObject(i);
                if (e == null) continue;
                ContactPhotos.round(ctx, e.optString("contactId"), e.optString("name"), true);
                String img = e.optString("giftImageId");
                if (!img.isEmpty()) giftImage(ctx, img, true);
            }
            JSONArray fav = array(ctx, "favorites");
            for (int i = 0; i < Math.min(fav.length(), 6); i++) {
                JSONObject f = fav.optJSONObject(i);
                if (f != null) ContactPhotos.round(ctx, f.optString("contactId"), f.optString("name"), true);
            }
        } catch (Exception ignored) {
            // sin fotos: salen las iniciales
        }
    }

    /** Foto del regalo comprado, guardada en la app (se reduce al bajarla). */
    static android.graphics.Bitmap giftImage(Context ctx, String ideaId, boolean network) {
        File dir = new File(ctx.getFilesDir(), "widget-gifts");
        if (!dir.exists()) dir.mkdirs();
        File f = new File(dir, ideaId.replaceAll("[^A-Za-z0-9-]", "") + ".jpg");
        if (network && (!f.exists() || System.currentTimeMillis() - f.lastModified() > 3L * 24 * 3600 * 1000)) {
            try {
                HttpURLConnection con = (HttpURLConnection) new URL(CallSync.prefs(ctx).getString("server", "") + "/api/gift-ideas/" + ideaId + "/image?size=thumb").openConnection();
                con.setConnectTimeout(4000);
                con.setReadTimeout(8000);
                con.setRequestProperty("Authorization", "Bearer " + CallSync.prefs(ctx).getString("token", ""));
                con.setRequestProperty("X-Agendario-Client", "app");
                if (con.getResponseCode() == 200) {
                    File tmp = new File(f.getPath() + ".tmp");
                    try (InputStream in = con.getInputStream(); FileOutputStream fo = new FileOutputStream(tmp)) {
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) > 0) fo.write(buf, 0, n);
                    }
                    tmp.renameTo(f);
                }
            } catch (Exception ignored) {
                // sin conexión
            }
        }
        return f.exists() ? android.graphics.BitmapFactory.decodeFile(f.getAbsolutePath()) : null;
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
