package es.dagarin.agendario;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Ficheros que genera Agendario Lite (exportar .vcf). Llegan por trozos, porque con fotos pueden ser grandes,
 * y después se guardan donde elija la persona o se comparten con otra app.
 */
@CapacitorPlugin(name = "Ficheros")
public class FicherosPlugin extends Plugin {

    private File fichero(String nombre) throws java.io.IOException {
        File dir = new File(getContext().getCacheDir(), "share");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException("No se puede guardar el fichero");
        String limpio = nombre == null ? "" : nombre.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (limpio.isEmpty() || limpio.startsWith(".")) limpio = "agendario";
        return new File(dir, limpio);
    }

    @PluginMethod
    public void escribir(PluginCall call) {
        try (OutputStream out = new FileOutputStream(fichero(call.getString("name")), !Boolean.TRUE.equals(call.getBoolean("nuevo", false)))) {
            out.write(android.util.Base64.decode(call.getString("data", ""), android.util.Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se ha podido preparar el fichero: " + e.getMessage());
        }
    }

    @PluginMethod
    public void compartir(PluginCall call) {
        try {
            Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", fichero(call.getString("name")));
            Intent send = new Intent(Intent.ACTION_SEND).setType(call.getString("mime", "*/*")).putExtra(Intent.EXTRA_STREAM, uri);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(android.content.ClipData.newRawUri("", uri));
            Intent chooser = Intent.createChooser(send, "Compartir con…");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se ha podido compartir: " + e.getMessage());
        }
    }

    /** Abrir un adjunto con la app del móvil que sepa leerlo. */
    @PluginMethod
    public void abrir(PluginCall call) {
        try {
            Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", fichero(call.getString("name")));
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, call.getString("mime", "*/*"));
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(view);
            call.resolve();
        } catch (Exception e) {
            call.reject("No hay ninguna app para abrirlo");
        }
    }

    /** «Guardar como» del sistema: la persona elige la carpeta (Descargas, Drive…). */
    @PluginMethod
    public void guardar(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("mime", "*/*")).putExtra(Intent.EXTRA_TITLE, call.getString("name", "agendario"));
        startActivityForResult(call, i, "guardado");
    }

    @ActivityCallback
    private void guardado(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            r.put("guardado", false);
            call.resolve(r);
            return;
        }
        try (InputStream in = new FileInputStream(fichero(call.getString("name")));
             OutputStream out = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            r.put("guardado", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("No se ha podido guardar: " + e.getMessage());
        }
    }
}
