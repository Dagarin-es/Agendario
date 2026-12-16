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
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Path;
import android.graphics.Shader;
import android.util.TypedValue;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Widgets de la pantalla de inicio: próximas fechas, efemérides, favoritos e idea rápida. Solo pintan lo guardado en WidgetStore.
 * Próximas fechas y Favoritos se adaptan al tamaño que se les da (2.9.1): más filas o fotos y letra más grande.
 * 2.10.1: Próximas fechas con la foto del contacto de fondo, letra mayor, una columna bajo 3 celdas de ancho y modo lista (también Efemérides).
 */
public final class Widgets {
    private Widgets() {}

    private static final Class<?>[] ALL = { NextWidget.class, EfemWidget.class, FavsWidget.class, IdeaWidget.class, CalWidget.class, AgendaWidget.class };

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
        else if (c == CalWidget.class) v = CalWidgets.calendar(ctx, id, w, h, CalWidget.class);
        else if (c == AgendaWidget.class) v = CalWidgets.agenda(ctx, id, w, h);
        else v = idea(ctx);
        int rootId = c == NextWidget.class ? R.id.nx_root : c == EfemWidget.class ? R.id.ef_root : c == FavsWidget.class ? R.id.fv_root
            : c == CalWidget.class ? R.id.cal_root : c == AgendaWidget.class ? R.id.ag_root : R.id.id_root;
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

    /**
     * Fichas: con menos de 3 celdas de ancho (unos 240 dp), una sola columna con una ficha grande por fila (un solo evento si el widget es bajo,
     * varios apilados si es alto); desde 3 celdas, dos columnas. Filas: (alto+20)/130 (2.10.1).
     */
    private static int[] grid(int w, int h) {
        int cols = w >= 240 ? 2 : 1;
        int rows = Math.max(1, (h + 20) / 130);
        return new int[] { cols, rows };
    }

    private static float clamp(float v, float min, float max) { return Math.max(min, Math.min(max, v)); }

    // ---------- Próximas fechas ----------

    private static java.util.ArrayList<JSONObject> upcoming(Context ctx, String key, int max) {
        JSONArray list = WidgetStore.array(ctx, key);
        java.util.ArrayList<JSONObject> items = new java.util.ArrayList<>();
        for (int i = 0; i < list.length() && items.size() < max; i++) {
            JSONObject e = list.optJSONObject(i);
            if (e != null && WidgetStore.daysUntil(e.optString("date")) >= 0) items.add(e);
        }
        return items;
    }

    /** Fichas (con la foto del contacto de fondo si la tiene) o lista, de la fecha más cercana a la más lejana, con el semáforo. */
    private static RemoteViews next(Context ctx, int id, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_next);
        v.removeAllViews(R.id.nx_list);
        boolean listMode = WidgetStore.mode(ctx, id) == 1;
        float density = ctx.getResources().getDisplayMetrics().density;
        int shown = 0;
        if (listMode) {
            int rows = (int) clamp((h - 10) / 56f, 1, 8);
            float rowH = (h - 10) / (float) rows;
            java.util.ArrayList<JSONObject> items = upcoming(ctx, "next", rows);
            float nameSp = clamp(rowH * 0.30f, 16, 22);
            int px = Math.round(clamp(rowH - 14, 32, 56) * density);
            for (JSONObject e : items) {
                int d = WidgetStore.daysUntil(e.optString("date"));
                int st = WidgetStore.state(e, d);
                String cid = e.optString("contactId");
                RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_list_item);
                row.setInt(R.id.li_row, "setBackgroundResource", cardBackground(ctx, id));
                row.setImageViewBitmap(R.id.li_photo, ContactPhotos.round(ctx, cid, e.optString("name"), false, px));
                row.setImageViewBitmap(R.id.li_dot, dot(WidgetStore.color(st), st, density));
                row.setTextViewText(R.id.li_name, e.optString("emoji") + " " + e.optString("name"));
                row.setTextViewTextSize(R.id.li_name, TypedValue.COMPLEX_UNIT_SP, nameSp);
                row.setTextViewText(R.id.li_sub, e.optString("label") + " · " + WidgetStore.when(d) + giftNote(e, st));
                row.setTextViewTextSize(R.id.li_sub, TypedValue.COMPLEX_UNIT_SP, clamp(nameSp * 0.78f, 13, 17));
                row.setOnClickPendingIntent(R.id.li_row, open(ctx, contactPath(cid)));
                v.addView(R.id.nx_list, row);
                shown++;
            }
        } else {
            int[] g = grid(w, h);
            int cols = g[0], rows = g[1];
            float cellW = (w - 16) / (float) cols;
            float cellH = (h - 16) / (float) rows;
            int cw = Math.max(48, Math.round(cellW * density)), ch = Math.max(48, Math.round(cellH * density));
            float base = Math.min(cellW, cellH);
            float nameSp = clamp(base * 0.14f, 16, 24);
            float subSp = clamp(nameSp * 0.78f, 13, 18);
            float photoDp = clamp(Math.min(cellH * 0.34f, cellW - 14), 28, 64);
            int px = Math.round(photoDp * density);
            java.util.ArrayList<JSONObject> items = upcoming(ctx, "next", cols * rows);
            int idx = 0;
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
                        String cid = e.optString("contactId");
                        Bitmap big = e.optBoolean("hasPhoto") ? ContactPhotos.big(ctx, cid, false) : null;
                        card.setInt(R.id.nc_card, "setBackgroundResource", cardBackground(ctx, id));
                        card.setImageViewBitmap(R.id.nc_dot, dot(WidgetStore.color(st), st, density));
                        card.setTextViewText(R.id.nc_name, e.optString("emoji") + " " + e.optString("name"));
                        card.setTextViewTextSize(R.id.nc_name, TypedValue.COMPLEX_UNIT_SP, nameSp);
                        card.setTextViewText(R.id.nc_sub, e.optString("label") + " · " + WidgetStore.when(d) + giftNote(e, st));
                        card.setTextViewTextSize(R.id.nc_sub, TypedValue.COMPLEX_UNIT_SP, subSp);
                        if (big != null) {
                            // La foto del contacto de fondo, con el texto abajo a la izquierda sobre un degradado
                            card.setImageViewBitmap(R.id.nc_bg, photoCard(big, cw, ch, Math.round(16 * density)));
                            card.setViewVisibility(R.id.nc_bg, View.VISIBLE);
                            card.setViewVisibility(R.id.nc_photo, View.GONE);
                            card.setInt(R.id.nc_content, "setGravity", android.view.Gravity.BOTTOM);
                            card.setInt(R.id.nc_name, "setGravity", android.view.Gravity.START);
                            card.setInt(R.id.nc_sub, "setGravity", android.view.Gravity.START);
                            card.setTextColor(R.id.nc_name, 0xFFFFFFFF);
                            card.setTextColor(R.id.nc_sub, 0xFFE2E8F0);
                        } else {
                            card.setViewVisibility(R.id.nc_bg, View.GONE);
                            card.setViewVisibility(R.id.nc_photo, View.VISIBLE);
                            card.setImageViewBitmap(R.id.nc_photo, ContactPhotos.round(ctx, cid, e.optString("name"), false, px));
                            card.setInt(R.id.nc_content, "setGravity", android.view.Gravity.CENTER);
                            card.setInt(R.id.nc_name, "setGravity", android.view.Gravity.CENTER);
                            card.setInt(R.id.nc_sub, "setGravity", android.view.Gravity.CENTER);
                            card.setTextColor(R.id.nc_name, ctx.getResources().getColor(R.color.widget_text));
                            card.setTextColor(R.id.nc_sub, ctx.getResources().getColor(R.color.widget_sub));
                        }
                        card.setInt(R.id.nc_name, "setMaxLines", cellH >= 120 ? 2 : 1);
                        card.setInt(R.id.nc_sub, "setMaxLines", cellH >= 150 ? 2 : 1);
                        card.setOnClickPendingIntent(R.id.nc_card, open(ctx, contactPath(cid)));
                        shown++;
                    }
                    row.addView(R.id.nc_row, card);
                    idx++;
                }
                v.addView(R.id.nx_list, row);
            }
        }
        v.setViewVisibility(R.id.nx_empty, shown == 0 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.nx_root, open(ctx, "/upcoming"));
        return v;
    }

    private static String giftNote(JSONObject e, int st) {
        String gift = e.optString("gift", "");
        return st == 3 ? " · 🎁" : (st == 1 || st == 2 || "none".equals(gift) || "ideas".equals(gift)) ? " · sin regalo" : "";
    }

    // ---------- Efemérides ----------

    /** Fichas con la foto de la efeméride a toda la ficha (si el usuario la quiere) y un degradado para leer el texto; o lista. */
    private static RemoteViews efem(Context ctx, int id, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_efem);
        v.removeAllViews(R.id.ef_grid);
        float density = ctx.getResources().getDisplayMetrics().density;
        boolean listMode = WidgetStore.mode(ctx, id) == 1;
        int shown = 0;
        if (listMode) {
            int rows = (int) clamp((h - 10) / 56f, 1, 8);
            float rowH = (h - 10) / (float) rows;
            float nameSp = clamp(rowH * 0.30f, 16, 22);
            for (JSONObject e : upcoming(ctx, "efemerides", rows)) {
                int d = WidgetStore.daysUntil(e.optString("date"));
                int years = e.optInt("years", 0);
                RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_list_item);
                row.setInt(R.id.li_row, "setBackgroundResource", cardBackground(ctx, id));
                row.setViewVisibility(R.id.li_pw, View.GONE);
                row.setViewVisibility(R.id.li_emoji, View.VISIBLE);
                row.setTextViewText(R.id.li_emoji, e.optString("emoji"));
                row.setTextViewTextSize(R.id.li_emoji, TypedValue.COMPLEX_UNIT_SP, clamp(rowH * 0.42f, 22, 32));
                row.setTextViewText(R.id.li_name, e.optString("title"));
                row.setTextViewTextSize(R.id.li_name, TypedValue.COMPLEX_UNIT_SP, nameSp);
                row.setTextViewText(R.id.li_sub, (years > 0 ? years + " años · " : "") + WidgetStore.when(d));
                row.setTextViewTextSize(R.id.li_sub, TypedValue.COMPLEX_UNIT_SP, clamp(nameSp * 0.78f, 13, 17));
                row.setOnClickPendingIntent(R.id.li_row, open(ctx, "/upcoming?vista=efemerides&e=" + e.optString("id")));
                v.addView(R.id.ef_grid, row);
                shown++;
            }
        } else {
            int[] g = grid(w, h);
            int cols = g[0], rows = g[1];
            float cellW = (w - 16) / (float) cols;
            float cellH = (h - 16) / (float) rows;
            int cw = Math.max(48, Math.round(cellW * density));
            int ch = Math.max(48, Math.round(cellH * density));
            float base = Math.min(cellW, cellH);
            float nameSp = clamp(base * 0.14f, 16, 24);
            float subSp = clamp(nameSp * 0.78f, 13, 18);
            boolean photos = WidgetStore.showPhoto(ctx, id);
            java.util.ArrayList<JSONObject> items = upcoming(ctx, "efemerides", cols * rows);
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
                        card.setTextViewTextSize(R.id.ef_emoji, TypedValue.COMPLEX_UNIT_SP, clamp(nameSp + 8, 24, 34));
                        card.setTextViewText(R.id.ef_name, e.optString("title"));
                        card.setTextViewTextSize(R.id.ef_name, TypedValue.COMPLEX_UNIT_SP, nameSp);
                        card.setTextViewText(R.id.ef_sub, (years > 0 ? years + " años · " : "") + WidgetStore.when(d));
                        card.setTextViewTextSize(R.id.ef_sub, TypedValue.COMPLEX_UNIT_SP, subSp);
                        card.setInt(R.id.ef_name, "setMaxLines", cellH >= 120 ? 2 : 1);
                        card.setOnClickPendingIntent(R.id.ef_card, open(ctx, "/upcoming?vista=efemerides&e=" + e.optString("id")));
                        shown++;
                    }
                    row.addView(R.id.nc_row, card);
                    idx++;
                }
                v.addView(R.id.ef_grid, row);
            }
        }
        v.setViewVisibility(R.id.ef_empty, shown == 0 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.ef_root, open(ctx, "/upcoming?vista=efemerides"));
        return v;
    }

    /** Foto recortada al tamaño de la ficha, con esquinas redondas, reflejos de cristal, reborde luminoso y un degradado oscuro abajo. */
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
        // Degradado oscuro abajo para que se lea el texto
        Paint gr = new Paint(Paint.ANTI_ALIAS_FLAG);
        gr.setShader(new LinearGradient(0, h * 0.35f, 0, h, 0x00000000, 0xCC000000, Shader.TileMode.CLAMP));
        cv.drawRoundRect(rect, radius, radius, gr);
        float stroke = Math.max(2f, radius / 7f);
        // Reflejo diagonal en la esquina de arriba a la izquierda (como la luz sobre un cristal)
        Paint sheen = new Paint(Paint.ANTI_ALIAS_FLAG);
        sheen.setShader(new LinearGradient(0, 0, w * 0.75f, h * 0.55f, new int[] { 0x66FFFFFF, 0x1FFFFFFF, 0x00FFFFFF }, new float[] { 0f, 0.45f, 1f }, Shader.TileMode.CLAMP));
        cv.drawRoundRect(rect, radius, radius, sheen);
        // Banda de brillo curva en la parte de arriba
        Path band = new Path();
        band.addRoundRect(new RectF(stroke, stroke, w - stroke, h * 0.42f), new float[] { radius, radius, radius, radius, h * 0.30f, h * 0.30f, h * 0.30f, h * 0.30f }, Path.Direction.CW);
        Paint top = new Paint(Paint.ANTI_ALIAS_FLAG);
        top.setShader(new LinearGradient(0, 0, 0, h * 0.42f, 0x33FFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP));
        cv.drawPath(band, top);
        // Reborde luminoso: más claro arriba a la izquierda y más tenue abajo a la derecha
        Paint edge = new Paint(Paint.ANTI_ALIAS_FLAG);
        edge.setStyle(Paint.Style.STROKE);
        edge.setStrokeWidth(stroke);
        edge.setShader(new LinearGradient(0, 0, w, h, new int[] { 0xE6FFFFFF, 0x55FFFFFF, 0x26FFFFFF, 0x99FFFFFF }, new float[] { 0f, 0.4f, 0.7f, 1f }, Shader.TileMode.CLAMP));
        cv.drawRoundRect(new RectF(stroke / 2f, stroke / 2f, w - stroke / 2f, h - stroke / 2f), radius, radius, edge);
        // Filo interior oscuro muy fino, para dar grosor al cristal
        Paint inner = new Paint(Paint.ANTI_ALIAS_FLAG);
        inner.setStyle(Paint.Style.STROKE);
        inner.setStrokeWidth(Math.max(1f, stroke / 2.5f));
        inner.setColor(0x26000000);
        cv.drawRoundRect(new RectF(stroke * 1.2f, stroke * 1.2f, w - stroke * 1.2f, h - stroke * 1.2f), Math.max(2, radius - stroke), Math.max(2, radius - stroke), inner);
        return out;
    }

    /** Punto del semáforo: con aro blanco y resplandor; el rojo (falta regalo) y el ámbar (se acerca) más llamativos. */
    private static Bitmap dot(int color, int state, float density) {
        int size = Math.round(40 * density);
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(out);
        float c = size / 2f;
        boolean hot = state == 1 || state == 2;
        float core = size * (hot ? 0.30f : 0.24f);
        Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
        int g = (color & 0x00FFFFFF);
        glow.setShader(new RadialGradient(c, c, c, new int[] { (hot ? 0xAA000000 : 0x55000000) | g, 0x00000000 | g }, new float[] { 0.35f, 1f }, Shader.TileMode.CLAMP));
        cv.drawCircle(c, c, c, glow);
        Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        ring.setColor(0xFFFFFFFF);
        cv.drawCircle(c, c, core + size * 0.06f, ring);
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        fill.setColor(color);
        cv.drawCircle(c, c, core, fill);
        Paint shine = new Paint(Paint.ANTI_ALIAS_FLAG);
        shine.setColor(0x66FFFFFF);
        cv.drawCircle(c - core * 0.3f, c - core * 0.3f, core * 0.35f, shine);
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

    /** 3.2.0 · Calendario (semana o mes). Las flechas llegan como difusión de este mismo proveedor. */
    public static class CalWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, CalWidget.class); }
        @Override public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) { update(ctx, m, id, CalWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
        @Override public void onReceive(Context ctx, Intent in) {
            if (in != null && CalWidgets.ACTION_NAV.equals(in.getAction())) CalWidgets.onNav(ctx, in);
            else super.onReceive(ctx, in);
        }
    }

    /** 3.2.0 · Agenda: los próximos eventos de los calendarios elegidos. */
    public static class AgendaWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, AgendaWidget.class); }
        @Override public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) { update(ctx, m, id, AgendaWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
    }

    public static class IdeaWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, IdeaWidget.class); }
        @Override public void onDeleted(Context ctx, int[] ids) { WidgetStore.forget(ctx, ids); }
    }
}
