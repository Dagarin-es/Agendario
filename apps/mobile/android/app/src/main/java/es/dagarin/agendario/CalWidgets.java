package es.dagarin.agendario;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Widgets de Calendario (semana o mes) y Agenda (3.2.0). Pintan lo que guarda WidgetStore en el bloque «calendar» de
 * /api/upcoming/widgets: los eventos de los calendarios que el usuario enseña en Agendario y sus citas. Cada widget elige
 * cuáles de esos calendarios enseña. Al pulsar un día se abre ese día en Fechas › Calendario; el «+» abre una cita nueva.
 */
final class CalWidgets {
    private CalWidgets() {}

    static final String ACTION_NAV = "es.dagarin.agendario.CAL_NAV";
    private static final String[] DOW = { "L", "M", "X", "J", "V", "S", "D" };
    private static final String[] MONTHS = { "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre" };
    private static final String[] WEEKDAYS = { "domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado" };

    static final class Ev {
        String cal = "", title = "", place = "", id = "";
        Date start, end;
        boolean allDay, own;
        int color = 0xFF4F46E5;
    }

    static final class Cal {
        String key = "", name = "";
        int color = 0xFF4F46E5;
    }

    // ---------- Datos ----------

    private static SimpleDateFormat fmt(String pattern, boolean utc) {
        SimpleDateFormat f = new SimpleDateFormat(pattern, Locale.US);
        if (utc) f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f;
    }

    private static Date iso(String s) {
        try { return fmt("yyyy-MM-dd'T'HH:mm:ss", true).parse(s.substring(0, 19)); } catch (Exception e) { return null; }
    }

    private static int color(String s, int def) {
        try { return Color.parseColor(s); } catch (Exception e) { return def; }
    }

    private static JSONObject block(Context ctx) {
        JSONObject c = WidgetStore.data(ctx).optJSONObject("calendar");
        return c == null ? new JSONObject() : c;
    }

    /** Calendarios que se ven en Agendario (los que el usuario deja visibles) con su color. */
    static List<Cal> calendars(Context ctx) {
        ArrayList<Cal> out = new ArrayList<>();
        JSONArray a = block(ctx).optJSONArray("calendars");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            Cal c = new Cal();
            c.key = o.optString("key");
            c.name = o.optString("name");
            c.color = color(o.optString("color"), 0xFF4F46E5);
            out.add(c);
        }
        return out;
    }

    /** Eventos de los calendarios elegidos para este widget (sin elegir = todos), por orden de comienzo. */
    static List<Ev> events(Context ctx, int widgetId) {
        Set<String> chosen = WidgetStore.calKeys(ctx, widgetId);
        java.util.HashMap<String, Integer> colors = new java.util.HashMap<>();
        for (Cal c : calendars(ctx)) colors.put(c.key, c.color);
        ArrayList<Ev> out = new ArrayList<>();
        JSONArray a = block(ctx).optJSONArray("events");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            Ev e = new Ev();
            e.cal = o.optString("cal");
            if (chosen != null && !chosen.contains(e.cal)) continue;
            e.start = iso(o.optString("start"));
            e.end = iso(o.optString("end"));
            if (e.start == null) continue;
            if (e.end == null) e.end = e.start;
            e.title = o.optString("title");
            e.place = o.optString("place");
            e.allDay = o.optBoolean("allDay");
            e.own = o.optBoolean("own");
            e.id = o.optString("id");
            Integer col = colors.get(e.cal);
            e.color = col != null ? col : 0xFF4F46E5;
            out.add(e);
        }
        Collections.sort(out, (x, y) -> x.start.compareTo(y.start));
        return out;
    }

    /** Eventos por día (AAAA-MM-DD): los de todo el día cuentan en fechas UTC y los demás en la zona del móvil, como en la web. */
    static Map<String, List<Ev>> byDay(List<Ev> events) {
        SimpleDateFormat utc = fmt("yyyy-MM-dd", true);
        SimpleDateFormat loc = fmt("yyyy-MM-dd", false);
        Map<String, List<Ev>> m = new LinkedHashMap<>();
        for (Ev e : events) {
            if (e.allDay) {
                for (int i = 0; i < 62; i++) {
                    long t = e.start.getTime() + i * 86_400_000L;
                    if (i > 0 && t >= e.end.getTime()) break;
                    add(m, utc.format(new Date(t)), e);
                }
            } else {
                Date last = e.end.getTime() > e.start.getTime() ? new Date(e.end.getTime() - 1) : e.start;
                String lastKey = loc.format(last);
                Calendar c = Calendar.getInstance();
                c.setTime(e.start);
                c.set(Calendar.HOUR_OF_DAY, 12);
                for (int i = 0; i < 62; i++) {
                    String k = loc.format(c.getTime());
                    if (k.compareTo(lastKey) > 0) break;
                    add(m, k, e);
                    c.add(Calendar.DAY_OF_MONTH, 1);
                }
            }
        }
        for (List<Ev> l : m.values()) {
            Collections.sort(l, (x, y) -> x.allDay != y.allDay ? (x.allDay ? -1 : 1) : x.start.compareTo(y.start));
        }
        return m;
    }

    private static void add(Map<String, List<Ev>> m, String k, Ev e) {
        List<Ev> l = m.get(k);
        if (l == null) { l = new ArrayList<>(); m.put(k, l); }
        l.add(e);
    }

    private static String todayKey() { return fmt("yyyy-MM-dd", false).format(new Date()); }

    private static String key(int y, int mo, int d) { return String.format(Locale.US, "%04d-%02d-%02d", y, mo + 1, d); }

    // ---------- Intents ----------

    private static PendingIntent open(Context ctx, String path) {
        return CallNotify.openPath(ctx, 9000 + Math.abs(path.hashCode() % 100000), path);
    }

    private static String dayPath(String key, boolean month) { return "/upcoming?vista=calendario&v=" + (month ? "month" : "week") + "&d=" + key; }

    private static PendingIntent nav(Context ctx, Class<?> provider, int widgetId, int delta, boolean reset) {
        Intent i = new Intent(ctx, provider).setAction(ACTION_NAV).putExtra("appWidgetId", widgetId).putExtra("delta", delta).putExtra("reset", reset);
        return PendingIntent.getBroadcast(ctx, widgetId * 10 + (reset ? 2 : delta < 0 ? 0 : 1), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Un toque en una flecha: mueve el mes o la semana que se enseña (se queda dentro de lo que hay guardado). */
    static void onNav(Context ctx, Intent in) {
        int id = in.getIntExtra("appWidgetId", -1);
        if (id < 0) return;
        int off = in.getBooleanExtra("reset", false) ? 0 : WidgetStore.offset(ctx, id) + in.getIntExtra("delta", 0);
        boolean month = WidgetStore.calView(ctx, id) == 1;
        // Lo guardado cubre el mes en curso y el siguiente
        WidgetStore.setOffset(ctx, id, month ? Math.max(0, Math.min(1, off)) : Math.max(-4, Math.min(8, off)));
        Widgets.refreshAll(ctx);
    }

    // ---------- Dibujo ----------

    private static boolean light(int c) {
        return (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) > 170;
    }

    /** Puntos de colores (hasta 4, uno por calendario) bajo el número del día. */
    private static Bitmap dots(List<Integer> colors, float density, float dp) {
        int n = Math.min(colors.size(), 4);
        int d = Math.round(dp * density), gap = Math.round(2 * density);
        Bitmap out = Bitmap.createBitmap(n * d + (n - 1) * gap + 2, d + 2, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(out);
        Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        ring.setColor(0xFFFFFFFF);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < n; i++) {
            float cx = 1 + d / 2f + i * (d + gap), cy = 1 + d / 2f;
            cv.drawCircle(cx, cy, d / 2f, ring);
            p.setColor(colors.get(i));
            cv.drawCircle(cx, cy, d / 2f - Math.max(0.5f, density * 0.6f), p);
        }
        return out;
    }

    private static List<Integer> distinctColors(List<Ev> l) {
        ArrayList<Integer> out = new ArrayList<>();
        HashSet<Integer> seen = new HashSet<>();
        for (Ev e : l) if (seen.add(e.color)) out.add(e.color);
        return out;
    }

    private static String cap(String s) { return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1); }

    /** Tamaño del título (sp) para que quepa en el hueco que dejan el logo y los botones: de 14 a 22. */
    private static float titleSp(int w, String text, boolean logo, int buttons) {
        float avail = w - 12 - (logo ? 38 : 0) - buttons * 48 - 8;
        return Math.max(14f, Math.min(22f, avail / (Math.max(6, text.length()) * 0.56f)));
    }

    /** Con el widget muy estrecho el logo se quita para dejar sitio al título. */
    private static boolean showLogo(int w) { return w >= 270; }

    // ---------- Calendario (semana o mes) ----------

    static RemoteViews calendar(Context ctx, int id, int w, int h, Class<?> provider) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_cal);
        float density = ctx.getResources().getDisplayMetrics().density;
        boolean month = WidgetStore.calView(ctx, id) == 1;
        int off = WidgetStore.offset(ctx, id);
        Map<String, List<Ev>> days = byDay(events(ctx, id));
        String today = todayKey();
        v.removeAllViews(R.id.cal_dow);
        v.removeAllViews(R.id.cal_grid);
        v.setOnClickPendingIntent(R.id.cal_prev, nav(ctx, provider, id, -1, false));
        v.setOnClickPendingIntent(R.id.cal_next, nav(ctx, provider, id, 1, false));
        v.setOnClickPendingIntent(R.id.cal_title, nav(ctx, provider, id, 0, true));
        v.setOnClickPendingIntent(R.id.cal_add, open(ctx, "/upcoming?vista=calendario&nueva=1&d=" + today));
        // 3.2.1 · el icono de Agendario lleva a la página principal
        v.setOnClickPendingIntent(R.id.cal_logo, open(ctx, "/"));
        v.setViewVisibility(R.id.cal_logo, showLogo(w) ? View.VISIBLE : View.GONE);
        if (month) {
            Calendar m = Calendar.getInstance();
            m.set(Calendar.DAY_OF_MONTH, 1);
            m.add(Calendar.MONTH, off);
            int y = m.get(Calendar.YEAR), mo = m.get(Calendar.MONTH);
            int lead = (m.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            int count = m.getActualMaximum(Calendar.DAY_OF_MONTH);
            int rows = (lead + count + 6) / 7;
            String mt = cap(MONTHS[mo]) + " " + y;
            v.setTextViewText(R.id.cal_title, mt);
            v.setTextViewTextSize(R.id.cal_title, android.util.TypedValue.COMPLEX_UNIT_SP, titleSp(w, mt, showLogo(w), 3));
            for (String d : DOW) {
                RemoteViews t = new RemoteViews(ctx.getPackageName(), R.layout.widget_cal_dow);
                t.setTextViewText(R.id.dw_t, d);
                v.addView(R.id.cal_dow, t);
            }
            float cellH = (h - 12 - 44 - 16) / (float) rows;
            float dotDp = cellH >= 44 ? 6f : 5f;
            boolean roomy = cellH >= 30;
            int n = 1 - lead;
            for (int r = 0; r < rows; r++) {
                RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_cal_row);
                for (int c = 0; c < 7; c++, n++) {
                    RemoteViews cell = new RemoteViews(ctx.getPackageName(), R.layout.widget_cal_cell);
                    if (n < 1 || n > count) {
                        cell.setViewVisibility(R.id.cc_num, View.INVISIBLE);
                        cell.setViewVisibility(R.id.cc_dots, View.GONE);
                    } else {
                        String k = key(y, mo, n);
                        cell.setTextViewText(R.id.cc_num, String.valueOf(n));
                        cell.setTextViewTextSize(R.id.cc_num, android.util.TypedValue.COMPLEX_UNIT_SP, roomy ? 13 : 11);
                        List<Ev> l = days.get(k);
                        if (l != null && !l.isEmpty()) {
                            cell.setImageViewBitmap(R.id.cc_dots, dots(distinctColors(l), density, dotDp));
                            cell.setViewVisibility(R.id.cc_dots, View.VISIBLE);
                        } else {
                            cell.setViewVisibility(R.id.cc_dots, View.GONE);
                        }
                        if (k.equals(today)) cell.setInt(R.id.cc_cell, "setBackgroundResource", R.drawable.widget_cal_today);
                        cell.setOnClickPendingIntent(R.id.cc_cell, open(ctx, dayPath(k, true)));
                    }
                    row.addView(R.id.cr_row, cell);
                }
                v.addView(R.id.cal_grid, row);
            }
        } else {
            Calendar mon = Calendar.getInstance();
            mon.set(Calendar.HOUR_OF_DAY, 12);
            mon.add(Calendar.DAY_OF_MONTH, -((mon.get(Calendar.DAY_OF_WEEK) + 5) % 7) + off * 7);
            // Semana del mes: la 1 es la que trae el día 1 (se cuenta por el jueves, como en la web)
            Calendar thu = (Calendar) mon.clone();
            thu.add(Calendar.DAY_OF_MONTH, 3);
            Calendar first = (Calendar) thu.clone();
            first.set(Calendar.DAY_OF_MONTH, 1);
            int leadW = (first.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            int weekOfMonth = (thu.get(Calendar.DAY_OF_MONTH) + leadW + 6) / 7;
            String wt = "Semana " + weekOfMonth + " · " + MONTHS[thu.get(Calendar.MONTH)].substring(0, 3);
            v.setTextViewText(R.id.cal_title, wt);
            v.setTextViewTextSize(R.id.cal_title, android.util.TypedValue.COMPLEX_UNIT_SP, titleSp(w, wt, showLogo(w), 3));
            RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_cal_row);
            int maxEv = (int) Math.max(1, Math.min(6, (h - 12 - 44 - 40) / 15f));
            int[] ids = { R.id.wk_e1, R.id.wk_e2, R.id.wk_e3, R.id.wk_e4, R.id.wk_e5, R.id.wk_e6 };
            SimpleDateFormat loc = fmt("yyyy-MM-dd", false);
            for (int i = 0; i < 7; i++) {
                String k = loc.format(mon.getTime());
                RemoteViews cell = new RemoteViews(ctx.getPackageName(), R.layout.widget_cal_week_cell);
                cell.setTextViewText(R.id.wk_dow, DOW[i]);
                cell.setTextViewText(R.id.wk_num, String.valueOf(mon.get(Calendar.DAY_OF_MONTH)));
                List<Ev> l = days.get(k);
                int total = l == null ? 0 : l.size();
                int shown = total > maxEv ? maxEv - 1 : total;
                for (int j = 0; j < ids.length; j++) {
                    if (j < shown) {
                        Ev e = l.get(j);
                        cell.setViewVisibility(ids[j], View.VISIBLE);
                        cell.setTextViewText(ids[j], e.title.isEmpty() ? "·" : e.title);
                        cell.setInt(ids[j], "setBackgroundColor", e.color);
                        cell.setTextColor(ids[j], light(e.color) ? 0xFF0F172A : 0xFFFFFFFF);
                    } else if (j == shown && total > maxEv) {
                        cell.setViewVisibility(ids[j], View.VISIBLE);
                        cell.setTextViewText(ids[j], "+" + (total - shown));
                        cell.setInt(ids[j], "setBackgroundColor", 0x00000000);
                        cell.setTextColor(ids[j], ctx.getResources().getColor(R.color.widget_sub));
                    } else {
                        cell.setViewVisibility(ids[j], View.GONE);
                    }
                }
                if (k.equals(today)) cell.setInt(R.id.wk_cell, "setBackgroundResource", R.drawable.widget_cal_today);
                cell.setOnClickPendingIntent(R.id.wk_cell, open(ctx, dayPath(k, false)));
                row.addView(R.id.cr_row, cell);
                mon.add(Calendar.DAY_OF_MONTH, 1);
            }
            v.addView(R.id.cal_grid, row);
        }
        return v;
    }

    // ---------- Agenda (próximos eventos) ----------

    private static String dayLabel(String k, String today) {
        try {
            Date d = fmt("yyyy-MM-dd", false).parse(k);
            Calendar c = Calendar.getInstance();
            c.setTime(d);
            String base = WEEKDAYS[c.get(Calendar.DAY_OF_WEEK) - 1] + " " + c.get(Calendar.DAY_OF_MONTH) + " de " + MONTHS[c.get(Calendar.MONTH)];
            long diff = Math.round((d.getTime() - fmt("yyyy-MM-dd", false).parse(today).getTime()) / 86_400_000.0);
            return cap(diff == 0 ? "Hoy · " + base : diff == 1 ? "Mañana · " + base : base);
        } catch (Exception e) {
            return k;
        }
    }

    /** Lista de los próximos eventos, agrupados por día (los que aún no han terminado), tantos como quepan. */
    static RemoteViews agenda(Context ctx, int id, int w, int h) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_agenda);
        v.removeAllViews(R.id.ag_list);
        String today = todayKey();
        long now = System.currentTimeMillis();
        List<Ev> evs = events(ctx, id);
        ArrayList<Ev> upcoming = new ArrayList<>();
        for (Ev e : evs) if (e.allDay || e.end.getTime() > now) upcoming.add(e);
        Map<String, List<Ev>> days = byDay(upcoming);
        SimpleDateFormat hm = fmt("HH:mm", false);
        // Alto disponible (dp): cabecera 36, día 22, evento 40
        float avail = h - 12 - 44;
        int used = 0;
        boolean any = false;
        outer:
        for (Map.Entry<String, List<Ev>> en : new java.util.TreeMap<>(days).entrySet()) {
            if (en.getKey().compareTo(today) < 0) continue;
            if (avail - used < 22 + 40) break;
            RemoteViews day = new RemoteViews(ctx.getPackageName(), R.layout.widget_agenda_day);
            day.setTextViewText(R.id.ad_day, dayLabel(en.getKey(), today));
            v.addView(R.id.ag_list, day);
            used += 22;
            for (Ev e : en.getValue()) {
                if (avail - used < 40) break outer;
                RemoteViews row = new RemoteViews(ctx.getPackageName(), R.layout.widget_agenda_item);
                row.setInt(R.id.ai_row, "setBackgroundResource", WidgetStore.style(ctx, id) == 0 ? R.drawable.widget_card_solid : R.drawable.widget_card_glass);
                row.setInt(R.id.ai_bar, "setBackgroundColor", e.color);
                row.setTextViewText(R.id.ai_time, e.allDay ? "Todo el día" : hm.format(e.start));
                row.setTextViewTextSize(R.id.ai_time, android.util.TypedValue.COMPLEX_UNIT_SP, e.allDay ? 10 : 12);
                row.setTextViewText(R.id.ai_title, e.title.isEmpty() ? "(sin título)" : e.title);
                String sub = e.place;
                row.setTextViewText(R.id.ai_sub, sub);
                row.setViewVisibility(R.id.ai_sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
                // Una cita de Agendario abre su ficha de cita; las de otros calendarios, el día en el calendario
                row.setOnClickPendingIntent(R.id.ai_row, open(ctx, e.own && !e.id.isEmpty() ? "/upcoming?vista=citas&c=" + e.id : dayPath(en.getKey(), false)));
                v.addView(R.id.ag_list, row);
                used += 40;
                any = true;
            }
        }
        v.setViewVisibility(R.id.ag_empty, any ? View.GONE : View.VISIBLE);
        v.setOnClickPendingIntent(R.id.ag_add, open(ctx, "/upcoming?vista=calendario&nueva=1&d=" + today));
        v.setOnClickPendingIntent(R.id.ag_title, open(ctx, dayPath(today, false)));
        v.setOnClickPendingIntent(R.id.ag_logo, open(ctx, "/"));
        v.setViewVisibility(R.id.ag_logo, showLogo(w) ? View.VISIBLE : View.GONE);
        return v;
    }
}
