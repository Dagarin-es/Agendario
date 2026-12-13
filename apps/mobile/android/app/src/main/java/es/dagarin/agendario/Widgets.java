package es.dagarin.agendario;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.app.PendingIntent;
import android.net.Uri;
import android.view.View;
import android.os.Bundle;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RectF;
import android.graphics.Shader;
import android.util.TypedValue;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Widgets de la pantalla de inicio: próximas fechas, efemérides, favoritos e idea rápida. Solo pintan lo guardado en WidgetStore.
 * Próximas fechas y Favoritos se adaptan al tamaño que se les da (2.9.1): más filas o fotos y letra más grande.
 */
public final class Widgets {
    private Widgets() {}

    private static final Class<?>[] ALL = { NextWidget.class, EfemWidget.class, FavsWidget.class, IdeaWidget.class };

    /** Redibuja todos los widgets colocados. */
    static void refreshAll(Context ctx) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            for (Class<?> c : ALL) {
                for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, c))) update(ctx, mgr, id, c);
            }
        } catch (Exception ignored) {
            // un widget que falla no tumba la app
        }
    }

    /** Pinta un widget con el tamaño que tiene ahora (en dp). */
    static void update(Context ctx, AppWidgetManager mgr, int id, Class<?> c) {
        Bundle o = mgr.getAppWidgetOptions(id);
        int w = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        if (w <= 0) w = 180;
        if (h <= 0) h = 110;
        RemoteViews v;
        if (c == NextWidget.class) v = next(ctx, id, w, h);
        else if (c == EfemWidget.class) v = efem(ctx, id, w, h);
        else if (c == FavsWidget.class) v = favs(ctx, w, h);
        else v = idea(ctx);
        int rootId = c == NextWidget.class ? R.id.nx_root : c == EfemWidget.class ? R.id.ef_root : c == FavsWidget.class ? R.id.fv_root : R.id.id_root;
        v.setInt(rootId, "setBackgroundResource", background(ctx, id));
        mgr.updateAppWidget(id, v);
    }

    private static PendingIntent open(Context ctx, String path) {
        return CallNotify.openPath(ctx, 7000 + Math.abs(path.hashCode() % 20000), path);
    }

    private static String contactPath(String id) { return id.isEmpty() ? "/upcoming" : "/contacts/" + id; }

    // ---------- Fondo (sólido o cristal) ----------

    /** Fondo del widget según su ajuste: sólido, o cristal con la transparencia elegida (RemoteViews no puede desenfocar: es un velo translúcido con borde de luz). */
    private static int background(Context ctx, int id) {
        if (WidgetStore.style(ctx, id) == 0) return R.drawable.widget_bg;
        switch (WidgetStore.level(ctx, id)) {
            case 0: return R.drawable.widget_glass_1;
            case 2: return R.drawable.widget_glass_3;
            default: return R.drawable.widget_glass_2;
        }
    }

    private static int cardBackground(Context ctx, int id) {
        return WidgetStore.style(ctx, id) == 0 ? R.drawable.widget_card_solid : R.drawable.widget_card_glass;
    }

    /** Fichas 2×2: columnas y filas según el tamaño (2×2 → 1 · 4×2 y 2×4 → 2 · 2×6 → 3 · 4×4 → 4 · 4×6 → 6). */
    private static int[] grid(int w, int h) {
        int cols = w >= 200 ? 2 : 1;
        int rows = Math.max(1, (h + 20) / 130);
        return new int[] { cols, rows };
    }

    // ---------- Próximas fechas ----------

    /** Una ficha por fecha, de la más cercana a la más lejana, con la foto del contacto (o sus iniciales) y el semáforo. */
    private static RemoteViews next(Context ctx, int id, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_next);
        int[] g = grid(w, h);
        int cols = g[0], rows = g[1];
        float density = ctx.getResources().getDisplayMetrics().density;
        float cellW = (w - 10) / (float) cols;
        float cellH = (h - 10) / (float) rows;
        float photoDp = Math.max(32, Math.min(Math.min(cellW - 14, cellH * 0.5f), 72));
        int px = Math.round(photoDp * density);
        float nameSp = Math.max(13, Math.min(18, photoDp * 0.26f));
        v.removeAllViews(R.id.nx_list);
        JSONArray list = WidgetStore.array(ctx, "next");
        int total = cols * rows, shown = 0, idx = 0;
        java.util.ArrayList<JSONObject> items = new java.util.ArrayList<>();
        for (int i = 0; i < list.length() && items.size() < total; i++) {
            JSONObject e = list.optJSONObject(i);
            if (e != null && WidgetStore.daysUntil(e.optString("date")) >= 0) items.add(e);
        }
        for (int r = 0; r < rows && idx < items.size(); r++) {
            RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_next_card_row);
            for (int c = 0; c < cols; c++) {
                RemoteViews card = new RemoteViews(ctx.getPackageName(), R.layout.widget_next_card);
                if (idx >= items.size()) {
                    card.setViewVisibility(R.id.nc_card, View.INVISIBLE);
                } else {
                    JSONObject e = items.get(idx);
                    int d = WidgetStore.daysUntil(e.optString("date"));
                    int st = WidgetStore.state(e, d);
                    String gift = e.optString("gift", "");
                    String state = st == 3 ? " · 🎁" : (st == 1 || st == 2 || "none".equals(gift) || "ideas".equals(gift)) ? " · sin regalo" : "";
                    String cid = e.optString("contactId");
                    card.setInt(R.id.nc_card, "setBackgroundResource", cardBackground(ctx, id));
                    card.setImageViewBitmap(R.id.nc_photo, ContactPhotos.round(ctx, cid, e.optString("name"), false, px));
                    card.setInt(R.id.nc_dot, "setColorFilter", WidgetStore.color(st));
                    card.setTextViewText(R.id.nc_name, e.optString("emoji") + " " + e.optString("name"));
                    card.setTextViewTextSize(R.id.nc_name, TypedValue.COMPLEX_UNIT_SP, nameSp);
                    card.setTextViewText(R.id.nc_sub, e.optString("label") + " · " + WidgetStore.when(d) + state);
                    card.setTextViewTextSize(R.id.nc_sub, TypedValue.COMPLEX_UNIT_SP, Math.max(11, nameSp - 3));
                    card.setOnClickPendingIntent(R.id.nc_card, open(ctx, contactPath(cid)));
                    shown++;
                }
                row.addView(R.id.nc_row, card);
                idx++;
            }
            v.addView(R.id.nx_list, row);
        }
        v.setViewVisibility(R.id.nx_empty, shown == 0 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.nx_root, open(ctx, "/upcoming"));
        return v;
    }

    // ---------- Efemérides ----------

    /** Fichas con la foto de la efeméride a toda la ficha (si el usuario la quiere) y un degradado para leer el texto. */
    private static RemoteViews efem(Context ctx, int id, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_efem);
        int[] g = grid(w, h);
        int cols = g[0], rows = g[1];
        float density = ctx.getResources().getDisplayMetrics().density;
        int cw = Math.max(48, Math.round(((w - 16) / (float) cols) * density));
        int ch = Math.max(48, Math.round(((h - 16) / (float) rows) * density));
        boolean photos = WidgetStore.showPhoto(ctx, id);
        v.removeAllViews(R.id.ef_grid);
        JSONArray list = WidgetStore.array(ctx, "efemerides");
        java.util.ArrayList<JSONObject> items = new java.util.ArrayList<>();
        for (int i = 0; i < list.length() && items.size() < cols * rows; i++) {
            JSONObject e = list.optJSONObject(i);
            if (e != null && WidgetStore.daysUntil(e.optString("date")) >= 0) items.add(e);
        }
        int idx = 0;
        for (int r = 0; r < rows && idx < items.size(); r++) {
            RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_next_card_row);
            for (int c = 0; c < cols; c++) {
                RemoteViews card = new RemoteViews(ctx.getPackageName(), R.layout.widget_efem_card);
                if (idx >= items.size()) {
                    card.setViewVisibility(R.id.ef_card, View.INVISIBLE);
                } else {
                    JSONObject e = items.get(idx);
                    int d = WidgetStore.daysUntil(e.optString("date"));
                    Bitmap photo = photos && e.optBoolean("hasPhoto") ? WidgetStore.efemPhoto(ctx, e.optString("id")) : null;
                    card.setInt(R.id.ef_card, "setBackgroundResource", cardBackground(ctx, id));
                    if (photo != null) {
                        card.setImageViewBitmap(R.id.ef_bg, photoCard(photo, cw, ch, Math.round(16 * density)));
                        card.setViewVisibility(R.id.ef_bg, View.VISIBLE);
                        card.setTextColor(R.id.ef_name, 0xFFFFFFFF);
                        card.setTextColor(R.id.ef_sub, 0xFFE2E8F0);
                    } else {
                        card.setViewVisibility(R.id.ef_bg, View.GONE);
                        card.setTextColor(R.id.ef_name, ctx.getResources().getColor(R.color.widget_text));
                        card.setTextColor(R.id.ef_sub, ctx.getResources().getColor(R.color.widget_sub));
                    }
                    int years = e.optInt("years", 0);
                    card.setTextViewText(R.id.ef_emoji, e.optString("emoji"));
                    card.setTextViewText(R.id.ef_name, e.optString("title"));
                    card.setTextViewText(R.id.ef_sub, (years > 0 ? years + " años · " : "") + WidgetStore.when(d));
                    card.setOnClickPendingIntent(R.id.ef_card, open(ctx, "/upcoming?vista=efemerides&e=" + e.optString("id")));
                }
                row.addView(R.id.nc_row, card);
                idx++;
            }
            v.addView(R.id.ef_grid, row);
        }
        v.setViewVisibility(R.id.ef_empty, items.isEmpty() ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.ef_root, open(ctx, "/upcoming?vista=efemerides"));
        return v;
    }

    /** Foto recortada al tamaño de la ficha, con esquinas redondas y un degradado oscuro abajo. */
    private static Bitmap photoCard(Bitmap src, int w, int h, int radius) {
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(out);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        RectF rect = new RectF(0, 0, w, h);
        cv.drawRoundRect(rect, radius, radius, p);
        p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        float scale = Math.max(w / (float) src.getWidth(), h / (float) src.getHeight());
        float sw = src.getWidth() * scale, sh = src.getHeight() * scale;
        cv.drawBitmap(src, null, new RectF((w - sw) / 2f, (h - sh) / 2f, (w + sw) / 2f, (h + sh) / 2f), p);
        Paint gr = new Paint(Paint.ANTI_ALIAS_FLAG);
        gr.setShader(new LinearGradient(0, h * 0.35f, 0, h, 0x00000000, 0xCC000000, Shader.TileMode.CLAMP));
        cv.drawRoundRect(rect, radius, radius, gr);
        return out;
    }

    // ---------- Favoritos ----------

    /** Rejilla a la medida: se escoge la que enseña más favoritos con fotos de al menos 40 dp, y entre ellas la de fotos más grandes. */
    private static RemoteViews favs(Context ctx, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_favs);
        JSONArray list = WidgetStore.array(ctx, "favorites");
        int total = Math.min(list.length(), 12);
        boolean head = h >= 130;
        float availW = w - 16;
        float availH = h - 16 - (head ? 22 : 0);
        int bestCols = 1, bestRows = 1, bestShown = 0;
        float bestP = 0;
        for (int cols = 1; cols <= 6; cols++) {
            for (int rows = 1; rows <= 4; rows++) {
                float cellW = availW / cols;
                float cellH = availH / rows;
                float p = Math.min(cellW - 6, cellH - 6 - 17);
                if (p < 40) continue;
                p = Math.min(p, 112);
                int shown = Math.min(total, cols * rows);
                if (shown > bestShown || (shown == bestShown && p > bestP)) { bestShown = shown; bestP = p; bestCols = cols; bestRows = rows; }
            }
        }
        if (bestShown == 0 && total > 0) { bestCols = 1; bestRows = 1; bestShown = 1; bestP = Math.max(24, Math.min(availW, availH - 17) - 6); }
        v.setViewVisibility(R.id.fv_head, head ? View.VISIBLE : View.GONE);
        v.removeAllViews(R.id.fv_grid);
        float density = ctx.getResources().getDisplayMetrics().density;
        int px = Math.max(48, Math.round(bestP * density));
        float nameSp = Math.max(10, Math.min(15, bestP * 0.18f));
        int idx = 0;
        for (int r = 0; r < bestRows && idx < bestShown; r++) {
            RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_favs_row);
            for (int c = 0; c < bestCols; c++) {
                RemoteViews slot = new RemoteViews(ctx.getPackageName(), R.layout.widget_favs_slot);
                JSONObject f = idx < bestShown ? list.optJSONObject(idx) : null;
                if (f == null) {
                    slot.setViewVisibility(R.id.fv_slot, View.INVISIBLE);
                } else {
                    String id = f.optString("contactId");
                    String n = f.optString("name");
                    slot.setImageViewBitmap(R.id.fv_photo, ContactPhotos.round(ctx, id, n, false, px));
                    slot.setTextViewText(R.id.fv_name, n.contains(" ") ? n.substring(0, n.indexOf(' ')) : n);
                    slot.setTextViewTextSize(R.id.fv_name, TypedValue.COMPLEX_UNIT_SP, nameSp);
                    slot.setOnClickPendingIntent(R.id.fv_slot, open(ctx, "/contacts/" + id));
                }
                row.addView(R.id.fv_row, slot);
                idx++;
            }
            v.addView(R.id.fv_grid, row);
        }
        v.setViewVisibility(R.id.fv_empty, total == 0 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.fv_root, open(ctx, "/?fav=1"));
        return v;
    }

    // ---------- Idea rápida ----------

    private static RemoteViews idea(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_idea);
        v.setOnClickPendingIntent(R.id.id_root, open(ctx, "/gifts?vista=ideas&nueva=1"));
        return v;
    }

    // ---------- Proveedores (uno por widget) ----------

    public static class NextWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, NextWidget.class); }
        @Override public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) { update(ctx, m, id, NextWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
    }

    public static class EfemWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, EfemWidget.class); }
        @Override public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) { update(ctx, m, id, EfemWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
    }

    public static class FavsWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, FavsWidget.class); }
        @Override public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) { update(ctx, m, id, FavsWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
    }

    public static class IdeaWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, IdeaWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
    }
}
