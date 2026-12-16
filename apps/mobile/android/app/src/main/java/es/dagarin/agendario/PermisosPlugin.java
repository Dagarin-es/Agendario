package es.dagarin.agendario;

import android.Manifest;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Asistente de permisos (3.2.1): estado de cada permiso que usa Agendario y petición de uno concreto.
 * Los «normales» salen como diálogo de Android; los especiales (alarmas exactas, mostrar sobre otras apps,
 * batería) abren su pantalla de ajustes. La web explica antes, con su propia ventana, para qué sirve cada uno.
 */
@CapacitorPlugin(
    name = "Permisos",
    permissions = {
        @Permission(alias = "notify", strings = { "android.permission.POST_NOTIFICATIONS" }),
        @Permission(alias = "calls", strings = { Manifest.permission.READ_CALL_LOG, Manifest.permission.READ_PHONE_STATE }),
        @Permission(alias = "outgoing", strings = { "android.permission.PROCESS_OUTGOING_CALLS" }),
        @Permission(alias = "phone", strings = { Manifest.permission.CALL_PHONE }),
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class PermisosPlugin extends Plugin {

    private boolean has(String p) {
        return ContextCompat.checkSelfPermission(getContext(), p) == PackageManager.PERMISSION_GRANTED;
    }

    private JSObject status() {
        Context ctx = getContext();
        JSObject r = new JSObject();
        r.put("notifications", NotificationManagerCompat.from(ctx).areNotificationsEnabled());
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        r.put("exactAlarms", Build.VERSION.SDK_INT < 31 || (am != null && am.canScheduleExactAlarms()));
        r.put("callLog", has(Manifest.permission.READ_CALL_LOG) && has(Manifest.permission.READ_PHONE_STATE));
        r.put("overlay", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx));
        r.put("callPhone", has(Manifest.permission.CALL_PHONE));
        r.put("location", has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION));
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        r.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
        return r;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(status());
    }

    private void settings(String action, boolean withPackage) {
        try {
            Intent i = withPackage ? new Intent(action, Uri.parse("package:" + getContext().getPackageName())) : new Intent(action);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } catch (Exception ignored) {
                // sin pantalla de ajustes que abrir
            }
        }
    }

    /** Pide un permiso: diálogo de Android o su pantalla de ajustes. Devuelve el estado en cuanto responde Android. */
    @PluginMethod
    public void request(PluginCall call) {
        String id = call.getString("id", "");
        switch (id == null ? "" : id) {
            case "notifications":
                if (Build.VERSION.SDK_INT >= 33 && !has("android.permission.POST_NOTIFICATIONS")) requestPermissionForAlias("notify", call, "done");
                else {
                    // Android 12 o anterior, o permiso ya negado para siempre: los ajustes de notificaciones de la app
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { getContext().startActivity(i); } catch (Exception ignored) { settings(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, true); }
                    call.resolve(status());
                }
                return;
            case "callLog":
                requestPermissionForAliases(new String[] { "calls", "outgoing" }, call, "done");
                return;
            case "callPhone":
                requestPermissionForAlias("phone", call, "done");
                return;
            case "location":
                requestPermissionForAlias("location", call, "done");
                return;
            case "exactAlarms":
                settings(Build.VERSION.SDK_INT >= 31 ? Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM : Settings.ACTION_APPLICATION_DETAILS_SETTINGS, true);
                call.resolve(status());
                return;
            case "overlay":
                settings(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, true);
                call.resolve(status());
                return;
            case "battery":
                settings(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, true);
                call.resolve(status());
                return;
            default:
                call.reject("Permiso desconocido");
        }
    }

    @PermissionCallback
    private void done(PluginCall call) {
        call.resolve(status());
    }

    /** Ajustes de Android de Agendario (para un permiso negado para siempre). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        settings(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, true);
        call.resolve();
    }
}
