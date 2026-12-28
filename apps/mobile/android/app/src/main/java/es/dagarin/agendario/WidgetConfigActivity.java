package es.dagarin.agendario;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Ajustes de un widget (2.10.0): fondo sólido o cristal, transparencia del cristal y, en Efemérides, si se enseña la foto.
 * 2.10.1: en Próximas fechas y Efemérides, aspecto en fichas o en lista.
 * Se abre al colocar el widget (o desde «Reconfigurar» del menú de pulsación larga, Android 9+). Si se cierra sin
 * guardar al colocarlo, queda con el fondo sólido por defecto. Interfaz hecha en código (sin layout) para no depender de temas.
 */
public class WidgetConfigActivity extends Activity {
    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent in = getIntent();
        if (in != null && in.getExtras() != null) widgetId = in.getExtras().getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        setResult(RESULT_CANCELED);
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }

        AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(widgetId);
        final boolean isEfem = info != null && info.provider != null && info.provider.getClassName().endsWith("EfemWidget");
        final boolean isCal = info != null && info.provider != null && info.provider.getClassName().endsWith("CalWidget");
        final boolean isAgenda = info != null && info.provider != null && info.provider.getClassName().endsWith("AgendaWidget");
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int bg = dark ? 0xFF0F172A : 0xFFF8FAFC, fg = dark ? 0xFFF1F5F9 : 0xFF0F172A, sub = dark ? 0xFFCBD5E1 : 0xFF475569, accent = dark ? 0xFF818CF8 : 0xFF4338CA;
        float d = getResources().getDisplayMetrics().density;
        int pad = Math.round(20 * d);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(bg);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(pad, pad * 2, pad, pad);
        scroll.addView(col);

        TextView title = new TextView(this);
        title.setText("Ajustes del widget");
        title.setTextColor(fg);
        title.setTextSize(22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        col.addView(title);

        final boolean hasMode = info != null && info.provider != null && (info.provider.getClassName().endsWith("NextWidget") || isEfem);
        final RadioButton fichas = radio("Fichas (con foto)", fg, accent);
        final RadioButton lista = radio("Lista (filas compactas)", fg, accent);
        if (hasMode) {
            col.addView(label("Aspecto", sub, d));
            final RadioGroup mode = new RadioGroup(this);
            fichas.setId(View.generateViewId());
            lista.setId(View.generateViewId());
            mode.addView(fichas);
            mode.addView(lista);
            col.addView(mode);
        }

        // 3.2.0 · Calendario: semana o mes; Calendario y Agenda: qué calendarios se ven
        final RadioButton vSemana = radio("Semana", fg, accent);
        final RadioButton vMes = radio("Mes", fg, accent);
        final java.util.ArrayList<CheckBox> calBoxes = new java.util.ArrayList<>();
        final java.util.ArrayList<String> calKeys = new java.util.ArrayList<>();
        if (isCal) {
            col.addView(label("Vista", sub, d));
            final RadioGroup vg = new RadioGroup(this);
            vSemana.setId(View.generateViewId());
            vMes.setId(View.generateViewId());
            vg.addView(vSemana);
            vg.addView(vMes);
            col.addView(vg);
            (WidgetStore.calView(this, widgetId) == 1 ? vMes : vSemana).setChecked(true);
        }
        if (isCal || isAgenda) {
            col.addView(label("Calendarios que se ven", sub, d));
            java.util.List<CalWidgets.Cal> cals = CalWidgets.calendars(this);
            java.util.Set<String> chosen = WidgetStore.calKeys(this, widgetId);
            if (cals.isEmpty()) {
                TextView none = new TextView(this);
                none.setText("Aún no hay calendarios: abre Agendario con conexión y vuelve a este ajuste.");
                none.setTextColor(sub);
                none.setTextSize(14);
                col.addView(none);
            }
            for (CalWidgets.Cal c : cals) {
                CheckBox cb = new CheckBox(this);
                cb.setText(c.name);
                cb.setTextColor(fg);
                cb.setTextSize(16);
                cb.setButtonTintList(android.content.res.ColorStateList.valueOf(c.color));
                cb.setChecked(chosen == null || chosen.contains(c.key));
                calBoxes.add(cb);
                calKeys.add(c.key);
                col.addView(cb);
            }
        }

        col.addView(label("Fondo", sub, d));
        final RadioGroup style = new RadioGroup(this);
        final RadioButton solid = radio("Sólido", fg, accent);
        final RadioButton glass = radio("Cristal (translúcido)", fg, accent);
        solid.setId(View.generateViewId());
        glass.setId(View.generateViewId());
        style.addView(solid);
        style.addView(glass);
        col.addView(style);

        final TextView levelLabel = label("Transparencia del cristal", sub, d);
        col.addView(levelLabel);
        final RadioGroup level = new RadioGroup(this);
        final RadioButton l0 = radio("Suave (se ve más el fondo)", fg, accent);
        final RadioButton l1 = radio("Media", fg, accent);
        final RadioButton l2 = radio("Intensa (más opaco)", fg, accent);
        l0.setId(View.generateViewId());
        l1.setId(View.generateViewId());
        l2.setId(View.generateViewId());
        level.addView(l0);
        level.addView(l1);
        level.addView(l2);
        col.addView(level);

        final CheckBox photo = new CheckBox(this);
        photo.setText("Mostrar la foto de la efeméride (en fichas)");
        photo.setTextColor(fg);
        photo.setTextSize(16);
        if (isEfem) {
            col.addView(label("Efemérides", sub, d));
            col.addView(photo);
        }

        if (hasMode) (WidgetStore.mode(this, widgetId) == 1 ? lista : fichas).setChecked(true);
        (WidgetStore.style(this, widgetId) == 1 ? glass : solid).setChecked(true);
        int lv = WidgetStore.level(this, widgetId);
        (lv == 0 ? l0 : lv == 2 ? l2 : l1).setChecked(true);
        photo.setChecked(WidgetStore.showPhoto(this, widgetId));
        final Runnable sync = () -> {
            int vis = glass.isChecked() ? View.VISIBLE : View.GONE;
            levelLabel.setVisibility(vis);
            level.setVisibility(vis);
        };
        style.setOnCheckedChangeListener((g, id) -> sync.run());
        sync.run();

        Button save = new Button(this);
        save.setText("Guardar");
        save.setOnClickListener(v -> {
            WidgetStore.saveConfig(this, widgetId, glass.isChecked() ? 1 : 0, l0.isChecked() ? 0 : l2.isChecked() ? 2 : 1, photo.isChecked(), hasMode && lista.isChecked() ? 1 : 0);
            if (isCal || isAgenda) {
                java.util.ArrayList<String> picked = new java.util.ArrayList<>();
                for (int i = 0; i < calBoxes.size(); i++) if (calBoxes.get(i).isChecked()) picked.add(calKeys.get(i));
                // Todos marcados (o ninguno por error) = todos, también los que se añadan después
                boolean all = picked.isEmpty() || picked.size() == calBoxes.size();
                WidgetStore.saveCalConfig(this, widgetId, isCal && vMes.isChecked() ? 1 : isCal ? 0 : WidgetStore.calView(this, widgetId), all ? null : picked);
            }
            Widgets.refreshAll(this);
            Intent res = new Intent();
            res.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
            setResult(RESULT_OK, res);
            finish();
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = Math.round(24 * d);
        col.addView(save, lp);

        TextView note = new TextView(this);
        note.setText("Podrás cambiarlo cuando quieras: mantén pulsado el widget y elige «Reconfigurar» (Android 9 o posterior).");
        note.setTextColor(sub);
        note.setTextSize(13);
        note.setGravity(Gravity.START);
        note.setPadding(0, Math.round(12 * d), 0, 0);
        col.addView(note);

        setContentView(scroll);
    }

    private TextView label(String t, int color, float d) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(color);
        v.setTextSize(14);
        v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding(0, Math.round(20 * d), 0, Math.round(4 * d));
        return v;
    }

    private RadioButton radio(String t, int color, int accent) {
        RadioButton r = new RadioButton(this);
        r.setText(t);
        r.setTextColor(color);
        r.setTextSize(16);
        r.setButtonTintList(android.content.res.ColorStateList.valueOf(accent));
        return r;
    }
}
