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
import android.util.TypedValue;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Widgets de la pantalla de inicio: próximas fechas, favoritos e idea rápida. Solo pintan lo guardado en WidgetStore.
 * Próximas fechas y Favoritos se adaptan al tamaño que se les da (2.9.1): más filas o fotos y letra más grande.
 */
public final class Widgets {
    private Widgets() {}

    private static final Class<?>[] ALL = { NextWidget.class, FavsWidget.class, IdeaWidget.class };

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
        if (c == NextWidget.class) v = next(ctx, w, h);
        else if (c == FavsWidget.class) v = favs(ctx, w, h);
        else v = idea(ctx);
        mgr.updateAppWidget(id, v);
    }

    private static PendingIntent open(Context ctx, String path) {
        return CallNotify.openPath(ctx, 7000 + Math.abs(path.hashCode() % 20000), path);
    }

    private static String contactPath(String id) { return id.isEmpty() ? "/upcoming" : "/contacts/" + id; }

    // ---------- Próximas fechas ----------

    /**
     * Según el alto: 2, 4, 6, 8 o 10 fechas, con la letra lo más grande que deje el hueco
     * (de 13 a 20 sp, sin pasar de lo que cabe a lo ancho).
     */
    private static RemoteViews next(Context ctx, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_next);
        boolean head = h >= 150;
        float usable = h - 20 - (head ? 26 : 0);
        int[] cand = { 10, 8, 6, 4, 2 };
        int rows = 0;
        float size = 12;
        for (int c : cand) {
            float s = (usable / c - 6) / 2.5f;
            if (s >= 13) { rows = c; size = s; break; }
        }
        if (rows == 0) rows = Math.max(1, (int) (usable / 36f));
        size = Math.max(12, Math.min(size, Math.min(20, w / 10f)));
        v.setViewVisibility(R.id.nx_head, head ? View.VISIBLE : View.GONE);
        v.removeAllViews(R.id.nx_list);
        JSONArray list = WidgetStore.array(ctx, "next");
        int shown = 0;
        for (int i = 0; i < list.length() && shown < rows; i++) {
            JSONObject e = list.optJSONObject(i);
            if (e == null) continue;
            int d = WidgetStore.daysUntil(e.optString("date"));
            if (d < 0) continue;
            int st = WidgetStore.state(e, d);
            String gift = e.optString("gift", "");
            String state = st == 3 ? " · 🎁 comprado" : (st == 1 || st == 2 || "none".equals(gift) || "ideas".equals(gift)) ? " · sin regalo" : "";
            RemoteViews r = new RemoteViews(ctx.getPackageName(), R.layout.widget_next_row);
            r.setTextViewText(R.id.nx_name, e.optString("emoji") + " " + e.optString("name"));
            r.setTextViewTextSize(R.id.nx_name, TypedValue.COMPLEX_UNIT_SP, size);
            r.setTextViewText(R.id.nx_sub, e.optString("label") + " · " + WidgetStore.when(d) + state);
            r.setTextViewTextSize(R.id.nx_sub, TypedValue.COMPLEX_UNIT_SP, Math.max(11, size - 2));
            r.setInt(R.id.nx_dot, "setColorFilter", WidgetStore.color(st));
            r.setOnClickPendingIntent(R.id.nx_row, open(ctx, contactPath(e.optString("contactId"))));
            v.addView(R.id.nx_list, r);
            shown++;
        }
        v.setViewVisibility(R.id.nx_empty, shown == 0 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.nx_root, open(ctx, "/upcoming"));
        return v;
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
    }

    public static class FavsWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, FavsWidget.class); }
        @Override public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle o) { update(ctx, m, id, FavsWidget.class); }
    }

    public static class IdeaWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) update(ctx, m, id, IdeaWidget.class); }
    }
}
