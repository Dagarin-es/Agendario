package es.dagarin.agendario;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Tras reiniciar el móvil o actualizar la app, vuelve a programar el registro de llamadas y las alarmas de los avisos. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (CallSync.prefs(ctx).getBoolean("enabled", false)) CallSync.schedule(ctx);
        ReminderStore.scheduleAll(ctx);
        AppBadges.scheduleDaily(ctx);
        AppBadges.refreshOverdue(ctx);
    }
}
