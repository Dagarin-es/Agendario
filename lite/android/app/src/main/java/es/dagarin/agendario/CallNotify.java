package es.dagarin.agendario;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

/** De las notificaciones de llamada de la completa, Lite solo necesita «abrir la app en una pantalla» (widgets). */
final class CallNotify {
    private CallNotify() {}

    static PendingIntent openPath(Context ctx, int req, String path) {
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .setData(Uri.parse("widget:" + path)).putExtra("agendarioPath", path);
        return PendingIntent.getActivity(ctx, req, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
