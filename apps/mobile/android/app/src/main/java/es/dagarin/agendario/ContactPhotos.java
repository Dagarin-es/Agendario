package es.dagarin.agendario;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.Typeface;
import androidx.core.graphics.drawable.IconCompat;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Foto del contacto para las notificaciones de llamada (aviso al colgar, llamada en curso, Android Auto).
 * Se guarda una miniatura en la app (files/contact-photos) para que salga al instante y sin conexión;
 * se renueva cada 7 días. Si el contacto no tiene foto (o no se puede bajar), sus iniciales en un círculo.
 */
final class ContactPhotos {
    private static final long FRESH_MS = 7L * 24 * 3600 * 1000;
    private static final long NONE_MS = 24L * 3600 * 1000;
    private static final int SIZE = 192;

    private ContactPhotos() {}

    private static File dir(Context ctx) {
        File d = new File(ctx.getFilesDir(), "contact-photos");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static String safe(String id) { return id.replaceAll("[^A-Za-z0-9-]", ""); }

    /** Foto redonda (o iniciales). network=false: solo lo guardado (para el hilo principal). */
    static Bitmap round(Context ctx, String contactId, String name, boolean network) {
        return round(ctx, contactId, name, network, SIZE);
    }

    /** Igual, con el tamaño en píxeles (los widgets lo piden a la medida del hueco). */
    static Bitmap round(Context ctx, String contactId, String name, boolean network, int size) {
        Bitmap src = null;
        if (contactId != null && !contactId.isEmpty() && !"null".equals(contactId)) {
            File f = new File(dir(ctx), safe(contactId) + ".img");
            File none = new File(dir(ctx), safe(contactId) + ".none");
            long now = System.currentTimeMillis();
            boolean fresh = f.exists() && now - f.lastModified() < FRESH_MS;
            boolean knownNone = none.exists() && now - none.lastModified() < NONE_MS;
            if (network && !fresh && !knownNone) download(ctx, contactId, f, none);
            if (f.exists()) src = BitmapFactory.decodeFile(f.getAbsolutePath());
        }
        return src != null ? circle(src, size) : initials(contactId, name, size);
    }

    /**
     * Foto grande del contacto (para el fondo de las fichas de los widgets, 2.10.1), o null si no tiene o no se ha bajado.
     * Se guarda aparte de la miniatura (files/contact-photos-big), se renueva cada 7 días y se lee reducida a unos 800 px.
     */
    static Bitmap big(Context ctx, String contactId, boolean network) {
        if (contactId == null || contactId.isEmpty() || "null".equals(contactId)) return null;
        File d = new File(ctx.getFilesDir(), "contact-photos-big");
        if (!d.exists()) d.mkdirs();
        File f = new File(d, safe(contactId) + ".img");
        boolean fresh = f.exists() && System.currentTimeMillis() - f.lastModified() < FRESH_MS;
        if (network && !fresh) {
            try {
                String server = CallSync.prefs(ctx).getString("server", "");
                if (!server.isEmpty()) {
                    HttpURLConnection con = (HttpURLConnection) new URL(server + "/api/contacts/" + contactId + "/photo?size=full").openConnection();
                    con.setConnectTimeout(4000);
                    con.setReadTimeout(8000);
                    con.setRequestProperty("Authorization", "Bearer " + CallSync.prefs(ctx).getString("token", ""));
                    con.setRequestProperty("X-Agendario-Client", "app");
                    int code = con.getResponseCode();
                    if (code == 404) f.delete();
                    else if (code == 200) {
                        File tmp = new File(f.getPath() + ".tmp");
                        try (InputStream in = con.getInputStream(); FileOutputStream fo = new FileOutputStream(tmp)) {
                            byte[] buf = new byte[8192];
                            int n;
                            while ((n = in.read(buf)) > 0) fo.write(buf, 0, n);
                        }
                        tmp.renameTo(f);
                    }
                }
            } catch (Exception ignored) {
                // sin conexión: se queda la que hubiera
            }
        }
        if (!f.exists()) return null;
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        int sample = 1;
        while (Math.max(o.outWidth, o.outHeight) / (sample * 2) >= 800) sample *= 2;
        o = new BitmapFactory.Options();
        o.inSampleSize = sample;
        return BitmapFactory.decodeFile(f.getAbsolutePath(), o);
    }

    /** Baja (en segundo plano) la foto de cada contacto de una lista de avisos/citas (JSON con contactId y contactName). */
    static void prefetch(final Context ctx, final String json) {
        final Context app = ctx.getApplicationContext();
        new Thread(() -> {
            try {
                org.json.JSONArray list = new org.json.JSONArray(json);
                java.util.HashSet<String> seen = new java.util.HashSet<>();
                for (int i = 0; i < list.length(); i++) {
                    org.json.JSONObject o = list.optJSONObject(i);
                    String cid = o == null ? "" : o.optString("contactId");
                    if (cid.isEmpty() || !seen.add(cid)) continue;
                    String who = o.optString("contactName");
                    round(app, cid, who.contains(", ") ? who.substring(0, who.indexOf(", ")) : who, true);
                }
            } catch (Exception ignored) {
                // sin red: se intentará al llegar el aviso
            }
        }).start();
    }

    static IconCompat icon(Context ctx, String contactId, String name, boolean network) {
        return IconCompat.createWithBitmap(round(ctx, contactId, name, network));
    }

    private static void download(Context ctx, String id, File out, File none) {
        try {
            String server = CallSync.prefs(ctx).getString("server", "");
            if (server.isEmpty()) return;
            HttpURLConnection con = (HttpURLConnection) new URL(server + "/api/contacts/" + id + "/photo?size=thumb").openConnection();
            con.setConnectTimeout(4000);
            con.setReadTimeout(6000);
            con.setRequestProperty("Authorization", "Bearer " + CallSync.prefs(ctx).getString("token", ""));
            con.setRequestProperty("X-Agendario-Client", "app");
            int code = con.getResponseCode();
            if (code == 404) { out.delete(); none.createNewFile(); none.setLastModified(System.currentTimeMillis()); return; }
            if (code != 200) return; // sin conexión o error: se queda la que hubiera
            File tmp = new File(out.getPath() + ".tmp");
            try (InputStream in = con.getInputStream(); FileOutputStream fo = new FileOutputStream(tmp)) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) fo.write(buf, 0, n);
            }
            if (tmp.renameTo(out)) none.delete();
        } catch (Exception ignored) {
            // sin conexión: se usa la guardada o las iniciales
        }
    }

    private static Bitmap circle(Bitmap src, int SIZE) {
        int s = Math.min(src.getWidth(), src.getHeight());
        Bitmap out = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        Bitmap sq = Bitmap.createBitmap(src, (src.getWidth() - s) / 2, (src.getHeight() - s) / 2, s, s);
        Bitmap scaled = Bitmap.createScaledBitmap(sq, SIZE, SIZE, true);
        p.setShader(new BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        c.drawCircle(SIZE / 2f, SIZE / 2f, SIZE / 2f, p);
        return out;
    }

    /** Las mismas iniciales (dos primeras palabras) y colores que la app (Avatar.tsx: indigo, sky, violet, rose, amber, emerald 600). */
    private static final int[] COLORS = { 0xFF4F46E5, 0xFF0284C7, 0xFF7C3AED, 0xFFE11D48, 0xFFD97706, 0xFF059669 };

    private static Bitmap initials(String contactId, String name, int SIZE) {
        String n = name == null ? "" : name.trim();
        String[] parts = n.isEmpty() ? new String[0] : n.split("\\s+");
        String txt = parts.length == 0 ? "?" : parts.length == 1 ? parts[0].substring(0, 1) : parts[0].substring(0, 1) + parts[1].substring(0, 1);
        String key = contactId != null && !contactId.isEmpty() ? contactId : n;
        int sum = 0;
        for (int i = 0; i < key.length(); i++) sum += key.charAt(i);
        int color = COLORS[sum % COLORS.length];
        Bitmap out = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        bg.setColor(color);
        c.drawCircle(SIZE / 2f, SIZE / 2f, SIZE / 2f, bg);
        Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
        t.setColor(0xFFFFFFFF);
        t.setTextSize(SIZE * 0.4f);
        t.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        t.setTextAlign(Paint.Align.CENTER);
        String up = txt.toUpperCase();
        Rect r = new Rect();
        t.getTextBounds(up, 0, up.length(), r);
        c.drawText(up, SIZE / 2f, SIZE / 2f + r.height() / 2f, t);
        return out;
    }
}
