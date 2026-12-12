package es.dagarin.agendario;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.app.PendingIntent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widgets de la pantalla de inicio (2.9.0): próximas fechas, regalo comprado, favoritos e idea rápida. Solo pintan lo guardado en WidgetStore. */
public final class Widgets {
    private Widgets() {}

    private static final Class<?>[] ALL = { NextWidget.class, GiftWidget.class, FavsWidget.class, IdeaWidget.class };

    /** Redibuja todos los widgets colocados. */
    static void refreshAll(Context ctx) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
            for (Class<?> c : ALL) {
                int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, c));
                if (ids.length == 0) continue;
                RemoteViews v = build(ctx, c);
                for (int id : ids) mgr.updateAppWidget(id, v);
            }
        } catch (Exception ignored) {
            // un widget que falla no tumba la app
        }
    }

    private static RemoteViews build(Context ctx, Class<?> c) {
        if (c == NextWidget.class) return next(ctx);
        if (c == GiftWidget.class) return gift(ctx);
        if (c == FavsWidget.class) return favs(ctx);
        return idea(ctx);
    }

    private static PendingIntent open(Context ctx, String path) {
        return CallNotify.openPath(ctx, 7000 + Math.abs(path.hashCode() % 20000), path);
    }

    private static String contactPath(String id) { return id.isEmpty() ? "/upcoming" : "/contacts/" + id; }

    // ---------- Próximas fechas ----------

    private static RemoteViews next(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_next);
        int[] row = { R.id.nx_row0, R.id.nx_row1, R.id.nx_row2, R.id.nx_row3 };
        int[] dot = { R.id.nx_dot0, R.id.nx_dot1, R.id.nx_dot2, R.id.nx_dot3 };
        int[] name = { R.id.nx_name0, R.id.nx_name1, R.id.nx_name2, R.id.nx_name3 };
        int[] sub = { R.id.nx_sub0, R.id.nx_sub1, R.id.nx_sub2, R.id.nx_sub3 };
        JSONArray list = WidgetStore.array(ctx, "next");
        int shown = 0;
        for (int i = 0; i < list.length() && shown < 4; i++) {
            JSONObject e = list.optJSONObject(i);
            if (e == null) continue;
            int d = WidgetStore.daysUntil(e.optString("date"));
            if (d < 0) continue;
            int st = WidgetStore.state(e, d);
            String gift = e.optString("gift", "");
            String state = st == 3 ? " · 🎁 comprado" : (st == 1 || st == 2 || "none".equals(gift) || "ideas".equals(gift)) ? " · sin regalo" : "";
            v.setViewVisibility(row[shown], View.VISIBLE);
            v.setTextViewText(name[shown], e.optString("emoji") + " " + e.optString("name"));
            v.setTextViewText(sub[shown], e.optString("label") + " · " + WidgetStore.when(d) + state);
            v.setInt(dot[shown], "setColorFilter", WidgetStore.color(st));
            v.setOnClickPendingIntent(row[shown], open(ctx, contactPath(e.optString("contactId"))));
            shown++;
        }
        for (int i = shown; i < 4; i++) v.setViewVisibility(row[i], View.GONE);
        v.setViewVisibility(R.id.nx_empty, shown == 0 ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.nx_root, open(ctx, "/upcoming"));
        return v;
    }

    // ---------- Regalo comprado ----------

    private static RemoteViews gift(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_gift);
        JSONArray list = WidgetStore.array(ctx, "next");
        JSONObject pick = null, any = null;
        for (int i = 0; i < list.length(); i++) {
            JSONObject e = list.optJSONObject(i);
            if (e == null || WidgetStore.daysUntil(e.optString("date")) < 0) continue;
            if (any == null) any = e;
            if (pick == null && !e.optString("giftTitle").isEmpty()) pick = e;
        }
        JSONObject e = pick != null ? pick : any;
        if (e == null) {
            v.setTextViewText(R.id.gf_name, "Regalos");
            v.setTextViewText(R.id.gf_when, "");
            v.setTextViewText(R.id.gf_gift, "Aún no hay fechas con regalo");
            v.setViewVisibility(R.id.gf_image, View.GONE);
            v.setViewVisibility(R.id.gf_btn, View.GONE);
            v.setImageViewBitmap(R.id.gf_photo, ContactPhotos.round(ctx, "", "A", false));
            v.setInt(R.id.gf_dot, "setColorFilter", WidgetStore.color(0));
            v.setOnClickPendingIntent(R.id.gf_root, open(ctx, "/gifts"));
            return v;
        }
        int d = WidgetStore.daysUntil(e.optString("date"));
        String cid = e.optString("contactId");
        v.setImageViewBitmap(R.id.gf_photo, ContactPhotos.round(ctx, cid, e.optString("name"), false));
        v.setTextViewText(R.id.gf_name, e.optString("name"));
        v.setTextViewText(R.id.gf_when, e.optString("label") + " · " + WidgetStore.when(d));
        v.setInt(R.id.gf_dot, "setColorFilter", WidgetStore.color(WidgetStore.state(e, d)));
        String title = e.optString("giftTitle");
        v.setTextViewText(R.id.gf_gift, title.isEmpty() ? "🎁 Todavía sin regalo" : "🎁 " + title);
        String imgId = e.optString("giftImageId");
        android.graphics.Bitmap bmp = imgId.isEmpty() ? null : WidgetStore.giftImage(ctx, imgId, false);
        if (bmp != null) {
            v.setImageViewBitmap(R.id.gf_image, bmp);
            v.setViewVisibility(R.id.gf_image, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.gf_image, View.GONE);
        }
        String url = e.optString("giftUrl");
        if (!url.isEmpty() && url.startsWith("http")) {
            v.setViewVisibility(R.id.gf_btn, View.VISIBLE);
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            v.setOnClickPendingIntent(R.id.gf_btn, PendingIntent.getActivity(ctx, 6900 + Math.abs(url.hashCode() % 1000), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        } else {
            v.setViewVisibility(R.id.gf_btn, View.GONE);
        }
        v.setOnClickPendingIntent(R.id.gf_root, open(ctx, contactPath(cid)));
        return v;
    }

    // ---------- Favoritos ----------

    private static RemoteViews favs(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_favs);
        int[] slot = { R.id.fv_slot0, R.id.fv_slot1, R.id.fv_slot2, R.id.fv_slot3, R.id.fv_slot4, R.id.fv_slot5 };
        int[] photo = { R.id.fv_photo0, R.id.fv_photo1, R.id.fv_photo2, R.id.fv_photo3, R.id.fv_photo4, R.id.fv_photo5 };
        int[] name = { R.id.fv_name0, R.id.fv_name1, R.id.fv_name2, R.id.fv_name3, R.id.fv_name4, R.id.fv_name5 };
        JSONArray list = WidgetStore.array(ctx, "favorites");
        for (int i = 0; i < 6; i++) {
            JSONObject f = i < list.length() ? list.optJSONObject(i) : null;
            if (f == null) { v.setViewVisibility(slot[i], View.INVISIBLE); continue; }
            String id = f.optString("contactId");
            String n = f.optString("name");
            v.setViewVisibility(slot[i], View.VISIBLE);
            v.setImageViewBitmap(photo[i], ContactPhotos.round(ctx, id, n, false));
            v.setTextViewText(name[i], n.contains(" ") ? n.substring(0, n.indexOf(' ')) : n);
            v.setOnClickPendingIntent(slot[i], open(ctx, "/contacts/" + id));
        }
        v.setViewVisibility(R.id.fv_empty, list.length() == 0 ? View.VISIBLE : View.GONE);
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
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, build(ctx, NextWidget.class)); }
    }

    public static class GiftWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, build(ctx, GiftWidget.class)); }
    }

    public static class FavsWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, build(ctx, FavsWidget.class)); }
    }

    public static class IdeaWidget extends AppWidgetProvider {
        @Override public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) { for (int id : ids) m.updateAppWidget(id, build(ctx, IdeaWidget.class)); }
    }
}
