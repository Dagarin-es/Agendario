package es.dagarin.agendario;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** «No avisar más» en la notificación de la semana del cumpleaños. */
public class GiftActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String id = intent.getStringExtra("id");
        if (id != null) AppBadges.mute(ctx, id);
    }
}
