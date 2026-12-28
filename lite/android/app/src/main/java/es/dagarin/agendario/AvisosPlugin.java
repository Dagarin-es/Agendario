package es.dagarin.agendario;

import android.Manifest;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Iterator;
import org.json.JSONArray;

/** Puente entre la app y las notificaciones de Lite (ver Avisos). */
@CapacitorPlugin(name = "Avisos", permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class AvisosPlugin extends Plugin {
    @PluginMethod
    public void programar(PluginCall call) {
        Context ctx = getContext();
        JSObject fotos = call.getObject("fotos", new JSObject());
        File dir = Avisos.fotos(ctx);
        File[] viejas = dir.listFiles();
        if (viejas != null) for (File f : viejas) f.delete();
        for (Iterator<String> it = fotos.keys(); it.hasNext(); ) {
            String id = it.next();
            String data = fotos.getString(id, "");
            try (FileOutputStream out = new FileOutputStream(new File(dir, Avisos.limpio(id)))) {
                out.write(Base64.decode(data.substring(data.indexOf(',') + 1), Base64.DEFAULT));
            } catch (Exception ignored) {
                // saldrán las iniciales
            }
        }
        Avisos.programar(ctx, call.getString("avisos", "[]"), call.getString("fechas", "[]"), call.getString("config", "{}"));
        call.resolve();
    }

    /** Datos y fotos para los widgets de la pantalla de inicio: la app los entrega y ellos solo pintan. */
    @PluginMethod
    public void widgets(PluginCall call) {
        Context ctx = getContext();
        guardar(new File(ctx.getFilesDir(), "contact-photos"), call.getObject("caras", new JSObject()));
        guardar(new File(ctx.getFilesDir(), "contact-photos-big"), call.getObject("grandes", new JSObject()));
        guardar(new File(ctx.getFilesDir(), "efem-photos"), call.getObject("efemerides", new JSObject()));
        WidgetStore.saveAsync(ctx, call.getString("datos", "{}"));
        call.resolve();
    }

    /** Deja en la carpeta solo las fotos recibidas ({id: dataURL}). */
    private static void guardar(File dir, JSObject fotos) {
        if (!dir.exists()) dir.mkdirs();
        File[] viejas = dir.listFiles();
        if (viejas != null) for (File f : viejas) f.delete();
        for (Iterator<String> it = fotos.keys(); it.hasNext(); ) {
            String id = it.next();
            String data = fotos.getString(id, "");
            try (FileOutputStream out = new FileOutputStream(new File(dir, id.replaceAll("[^A-Za-z0-9-]", "") + ".img"))) {
                out.write(Base64.decode(data.substring(data.indexOf(',') + 1), Base64.DEFAULT));
            } catch (Exception ignored) {
                // saldrán las iniciales
            }
        }
    }

    @PluginMethod
    public void acciones(PluginCall call) {
        JSObject r = new JSObject();
        try {
            r.put("acciones", new JSArray(Avisos.sacarAcciones(getContext()).toString()));
        } catch (Exception e) {
            r.put("acciones", new JSArray());
        }
        call.resolve(r);
    }

    @PluginMethod
    public void estado(PluginCall call) {
        AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        JSObject r = new JSObject();
        r.put("permitido", Avisos.permitido(getContext()));
        r.put("exactas", Build.VERSION.SDK_INT < 31 || (am != null && am.canScheduleExactAlarms()));
        call.resolve(r);
    }

    @PluginMethod
    public void pedirPermiso(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notify") != PermissionState.GRANTED) {
            requestPermissionForAlias("notify", call, "contestado");
            return;
        }
        contestado(call);
    }

    @PermissionCallback
    private void contestado(PluginCall call) {
        if (Avisos.permitido(getContext())) Avisos.programarTodo(getContext()); // los que quedaron sin salir
        JSObject r = new JSObject();
        r.put("permitido", Avisos.permitido(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void ajustes(PluginCall call) {
        abrir(call, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
    }

    @PluginMethod
    public void ajustesAlarmas(PluginCall call) {
        Uri pkg = Uri.parse("package:" + getContext().getPackageName());
        abrir(call, new Intent(Build.VERSION.SDK_INT >= 31 ? Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM : Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg));
    }

    private void abrir(PluginCall call, Intent i) {
        try {
            getContext().startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se han podido abrir los ajustes");
        }
    }

    @PluginMethod
    public void probar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("hay", Avisos.probar(getContext(), Boolean.TRUE.equals(call.getBoolean("felicitar", false))));
        call.resolve(r);
    }
}
