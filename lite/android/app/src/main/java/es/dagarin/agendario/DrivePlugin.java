package es.dagarin.agendario;

import android.app.Activity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/**
 * Permiso de Google para guardar copias en la carpeta oculta de la app en Drive (drive.appdata).
 * Google reconoce la app por su paquete y su firma: aquí no hay ninguna clave.
 */
@CapacitorPlugin(name = "Drive")
public class DrivePlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> ventana;
    private PluginCall esperando;

    @Override
    public void load() {
        ventana = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), (r) -> {
            PluginCall call = esperando;
            esperando = null;
            if (call == null) return;
            if (r.getResultCode() != Activity.RESULT_OK) {
                call.reject("No se ha dado el permiso", "CANCELADO");
                return;
            }
            try {
                entregar(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(r.getData()));
            } catch (ApiException e) {
                fallo(call, e);
            }
        });
    }

    /** El permiso vigente. Con «preguntar» muestra la ventana de Google si hace falta. */
    @PluginMethod
    public void token(PluginCall call) {
        boolean preguntar = Boolean.TRUE.equals(call.getBoolean("preguntar", false));
        AuthorizationRequest peticion = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/drive.appdata")))
            .build();
        Identity.getAuthorizationClient(getActivity()).authorize(peticion)
            .addOnSuccessListener((r) -> {
                if (!r.hasResolution()) entregar(call, r);
                else if (!preguntar) call.reject("Hay que volver a conectar con Google", "SIN_PERMISO");
                else {
                    esperando = call;
                    ventana.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
                }
            })
            .addOnFailureListener((e) -> fallo(call, e));
    }

    /** Google guarda el permiso un rato: si lo ha rechazado, hay que tirarlo para pedir otro. */
    @PluginMethod
    public void olvidar(PluginCall call) {
        Identity.getAuthorizationClient(getActivity())
            .clearToken(ClearTokenRequest.builder().setToken(call.getString("token", "")).build())
            .addOnCompleteListener((t) -> call.resolve());
    }

    private void entregar(PluginCall call, AuthorizationResult r) {
        if (r.getAccessToken() == null) {
            call.reject("Google no ha dado el permiso", "SIN_PERMISO");
            return;
        }
        JSObject o = new JSObject();
        o.put("token", r.getAccessToken());
        call.resolve(o);
    }

    private void fallo(PluginCall call, Exception e) {
        int codigo = e instanceof ApiException ? ((ApiException) e).getStatusCode() : 0;
        String texto = codigo == 7 ? "No hay conexión a internet"
            : codigo == 10 ? "Google no reconoce esta app (paquete o firma sin registrar)"
            : "Google no responde (" + (codigo != 0 ? "código " + codigo : e.getMessage()) + ")";
        call.reject(texto, "GOOGLE");
    }
}
