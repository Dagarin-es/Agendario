package es.dagarin.agendario;

import android.Manifest;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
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

/** Los permisos que Lite pide con su ventana explicativa (mismo nombre y forma que el de la completa). */
@CapacitorPlugin(
    name = "Permisos",
    permissions = {
        @Permission(alias = "notify", strings = { "android.permission.POST_NOTIFICATIONS" }),
        // Llamar directamente; el estado del teléfono solo sirve para preguntar con qué SIM cuando hay dos
        @Permission(alias = "phone", strings = { Manifest.permission.CALL_PHONE, Manifest.permission.READ_PHONE_STATE }),
        @Permission(alias = "location", strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class PermisosPlugin extends Plugin {
    private boolean has(String p) {
        return ContextCompat.checkSelfPermission(getContext(), p) == PackageManager.PERMISSION_GRANTED;
    }

    private JSObject status() {
        AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        JSObject r = new JSObject();
        r.put("notifications", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        r.put("exactAlarms", Build.VERSION.SDK_INT < 31 || (am != null && am.canScheduleExactAlarms()));
        r.put("callPhone", has(Manifest.permission.CALL_PHONE));
        r.put("location", has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION));
        r.put("callLog", false);
        r.put("overlay", false);
        r.put("battery", false);
        return r;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void request(PluginCall call) {
        String id = call.getString("id", "");
        if ("callPhone".equals(id)) requestPermissionForAlias("phone", call, "done");
        else if ("location".equals(id)) requestPermissionForAlias("location", call, "done");
        else if ("notifications".equals(id) && Build.VERSION.SDK_INT >= 33) requestPermissionForAlias("notify", call, "done");
        else call.resolve(status());
    }

    @PermissionCallback
    private void done(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) {
            // sin pantalla de ajustes que abrir
        }
        call.resolve();
    }
}
