package es.dagarin.agendario;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import es.dagarin.agendario.lite.R;

/** Los widgets de Calendario y Agenda enseñan calendarios externos, que Lite no tiene: no se declaran en el manifiesto. */
final class CalWidgets {
    private CalWidgets() {}

    static final String ACTION_NAV = "es.dagarin.agendario.lite.CAL_NAV";

    static final class Cal {
        String key = "", name = "";
        int color;
    }

    static java.util.List<Cal> calendars(Context ctx) { return new java.util.ArrayList<>(); }

    static void onNav(Context ctx, Intent in) {}

    static RemoteViews calendar(Context ctx, int id, int w, int h, Class<?> c) { return new RemoteViews(ctx.getPackageName(), R.layout.widget_idea); }

    static RemoteViews agenda(Context ctx, int id, int w, int h) { return new RemoteViews(ctx.getPackageName(), R.layout.widget_idea); }
}
