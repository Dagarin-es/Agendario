package es.dagarin.agendario;

import android.content.Context;

/** Lite no tiene servidor: los widgets se alimentan de lo que les entrega la propia app. */
final class Net {
    private Net() {}

    static final class Res {
        String body = "{}";
        boolean ok() { return false; }
    }

    static boolean configured(Context ctx) { return false; }

    static Res request(Context ctx, String method, String path, String body, int timeout) { return new Res(); }
}
