package es.dagarin.agendario;

import android.content.ComponentName;
import android.view.WindowManager;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import java.util.Arrays;
import java.util.HashSet;
import android.widget.Toast;
import java.util.List;
import android.content.Context;
import android.content.pm.PackageManager;
import android.view.WindowManager;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSArray;
import android.content.res.Configuration;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Expone la paleta dinámica Material You (Android 12+) a la web. */
@CapacitorPlugin(name = "MaterialYou")
public class MaterialYouPlugin extends Plugin {
    private static final int[] TONES = {0, 10, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000};

    @PluginMethod
    public void getPalette(PluginCall call) {
        JSObject ret = new JSObject();
        Context ctx = getContext();
        int night = ctx.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        ret.put("dark", night == Configuration.UI_MODE_NIGHT_YES);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            ret.put("available", false);
            call.resolve(ret);
            return;
        }
        ret.put("available", true);
        String[] groups = {"accent1", "accent2", "accent3", "neutral1", "neutral2"};
        for (String g : groups) {
            JSObject tones = new JSObject();
            for (int t : TONES) {
                int id = ctx.getResources().getIdentifier("system_" + g + "_" + t, "color", "android");
                if (id != 0) {
                    int c = ctx.getColor(id);
                    tones.put(String.valueOf(t), String.format("#%06X", 0xFFFFFF & c));
                }
            }
            ret.put(g, tones);
        }
        call.resolve(ret);
    }

    private static final String[] ICON_THEMES = {"indigo", "ocean", "lagoon", "lavender", "clay", "graphite"};

    /** Cambia el icono del lanzador activando el activity-alias del tema (y desactivando los demás). */
    @PluginMethod
    public void setIcon(PluginCall call) {
        String theme = call.getString("theme", "indigo");
        boolean known = false;
        for (String t : ICON_THEMES) if (t.equals(theme)) known = true;
        if (!known) theme = "indigo";
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        // Primero se activa el nuevo y luego se apagan los demás (nunca se queda sin icono)
        String[] order = new String[ICON_THEMES.length];
        order[0] = theme;
        int i = 1;
        for (String t : ICON_THEMES) if (!t.equals(theme)) order[i++] = t;
        for (String t : order) {
            // La clase es siempre «es.dagarin.agendario.IconXxx» (el espacio de nombres), aunque el paquete de la app sea
            // «es.dagarin.agendario.beta»: con `pkg + ".Icon…"` la app beta fallaba («componente desconocido») y se cerraba
            ComponentName cn = new ComponentName(ctx, "es.dagarin.agendario.Icon" + Character.toUpperCase(t.charAt(0)) + t.substring(1));
            int want = t.equals(theme) ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            try {
                int cur = pm.getComponentEnabledSetting(cn);
                boolean curEnabled = cur == PackageManager.COMPONENT_ENABLED_STATE_ENABLED || (cur == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && t.equals("indigo"));
                boolean wantEnabled = want == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
                if (curEnabled != wantEnabled) pm.setComponentEnabledSetting(cn, want, PackageManager.DONT_KILL_APP);
            } catch (RuntimeException e) {
                // Un icono que falla nunca debe cerrar la app
            }
        }
        call.resolve();
    }

    /** Apps de correo instaladas (las que atienden un enlace mailto:). */
    @PluginMethod
    public void mailApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"));
        List<ResolveInfo> list = Build.VERSION.SDK_INT >= 33
            ? pm.queryIntentActivities(i, PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_ALL))
            : pm.queryIntentActivities(i, PackageManager.MATCH_ALL);
        JSArray apps = new JSArray();
        HashSet<String> seen = new HashSet<>();
        for (ResolveInfo r : list) {
            String pkg = r.activityInfo.packageName;
            if (!seen.add(pkg)) continue;
            JSObject o = new JSObject();
            o.put("package", pkg);
            o.put("label", String.valueOf(r.loadLabel(pm)));
            apps.put(o);
        }
        JSObject ret = new JSObject();
        ret.put("apps", apps);
        call.resolve(ret);
    }

    /** Apps a las que se puede mandar un enlace «intent://» desde la web. */
    private static final List<String> CHAT_APPS = Arrays.asList("com.whatsapp", "com.whatsapp.w4b");

    /**
     * El WebView de Capacitor no entiende los enlaces «intent://…» (no hacía nada al pulsar WhatsApp).
     * Aquí se abren con la app que indican, sin dejar que Android elija otra (WhatsApp ≠ WhatsApp Business).
     */
    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        // 3.2.0 · un enlace de teléfono marca directamente (si hay permiso y no se ha apagado en Ajustes)
        if (url != null && "tel".equals(url.getScheme())) { dial(url); return true; }
        if (url == null || !"intent".equals(url.getScheme())) return null;
        try {
            Intent parsed = Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME);
            String pkg = parsed.getPackage();
            Uri data = parsed.getData();
            if (pkg == null || !CHAT_APPS.contains(pkg) || data == null || !"whatsapp".equals(data.getScheme())) return true;
            // Se construye un Intent limpio: nada de componentes ni extras que vengan en el enlace
            Intent i = new Intent(Intent.ACTION_VIEW, data);
            i.setPackage(pkg);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            Toast.makeText(getContext(), "No se ha podido abrir la app", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    // ---------- Llamada directa (3.2.0) ----------

    private android.content.SharedPreferences callPrefs() { return CallSync.prefs(getContext()); }

    private boolean callAllowed() {
        return ContextCompat.checkSelfPermission(getContext(), android.Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED;
    }

    /** Clave de un número para recordar su última SIM: las 9 últimas cifras (sirve igual con o sin prefijo). */
    private static String simKey(String number) {
        String d = number == null ? "" : number.replaceAll("[^0-9]", "");
        return "sim_" + (d.length() > 9 ? d.substring(d.length() - 9) : d);
    }

    /**
     * SIM o eSIM activas con su cuenta de llamadas (3.2.1). Vacío si Android no deja saberlo (sin permiso de
     * teléfono, Android anterior a la 11…): entonces se marca con la SIM predeterminada, como siempre.
     */
    private List<JSObject> activeSims() {
        List<JSObject> out = new java.util.ArrayList<>();
        try {
            if (Build.VERSION.SDK_INT < 30 || ContextCompat.checkSelfPermission(getContext(), android.Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) return out;
            android.telephony.SubscriptionManager sm = (android.telephony.SubscriptionManager) getContext().getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE);
            android.telecom.TelecomManager tc = (android.telecom.TelecomManager) getContext().getSystemService(Context.TELECOM_SERVICE);
            android.telephony.TelephonyManager tm = (android.telephony.TelephonyManager) getContext().getSystemService(Context.TELEPHONY_SERVICE);
            if (sm == null || tc == null || tm == null) return out;
            List<android.telephony.SubscriptionInfo> subs = sm.getActiveSubscriptionInfoList();
            if (subs == null) return out;
            HashSet<Integer> callable = new HashSet<>();
            for (android.telecom.PhoneAccountHandle h : tc.getCallCapablePhoneAccounts()) callable.add(tm.getSubscriptionId(h));
            for (android.telephony.SubscriptionInfo si : subs) {
                if (!callable.contains(si.getSubscriptionId())) continue;
                JSObject o = new JSObject();
                o.put("subId", si.getSubscriptionId());
                o.put("slot", si.getSimSlotIndex() + 1);
                o.put("name", si.getDisplayName() == null ? "" : si.getDisplayName().toString());
                o.put("carrier", si.getCarrierName() == null ? "" : si.getCarrierName().toString());
                o.put("esim", Build.VERSION.SDK_INT >= 28 && si.isEmbedded());
                out.add(o);
            }
        } catch (Exception e) {
            out.clear();
        }
        return out;
    }

    /** Marca con ACTION_CALL; con `subId` válido, desde esa SIM. */
    private void callNow(Uri tel, int subId) {
        Intent i = new Intent(Intent.ACTION_CALL, tel);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (subId >= 0 && Build.VERSION.SDK_INT >= 30) {
            try {
                android.telecom.TelecomManager tc = (android.telecom.TelecomManager) getContext().getSystemService(Context.TELECOM_SERVICE);
                android.telephony.TelephonyManager tm = (android.telephony.TelephonyManager) getContext().getSystemService(Context.TELEPHONY_SERVICE);
                for (android.telecom.PhoneAccountHandle h : tc.getCallCapablePhoneAccounts()) {
                    if (tm.getSubscriptionId(h) == subId) { i.putExtra(android.telecom.TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, h); break; }
                }
            } catch (Exception ignored) {
                // sin la cuenta de esa SIM se marca con la predeterminada
            }
        }
        getContext().startActivity(i);
    }

    /** Llama al número: directo con el permiso concedido (eligiendo SIM si hay más de una); si no, abre el marcador con el número puesto. */
    private void dial(Uri tel) {
        boolean wanted = callPrefs().getBoolean("directCall", true);
        try {
            if (wanted && callAllowed()) {
                // 3.2.1 · con más de una SIM activa, la web pregunta antes con cuál (la última usada con ese número va marcada)
                List<JSObject> sims = activeSims();
                if (sims.size() > 1 && hasListeners("simChoice")) {
                    JSArray arr = new JSArray();
                    for (JSObject o : sims) arr.put(o);
                    String number = tel.getSchemeSpecificPart();
                    JSObject ev = new JSObject();
                    ev.put("number", number);
                    ev.put("sims", arr);
                    ev.put("last", callPrefs().getInt(simKey(number), -1));
                    notifyListeners("simChoice", ev);
                    return;
                }
                callNow(tel, -1);
                return;
            }
            // Sin permiso: la web explica para qué sirve y lo pide (una sola vez); esta llamada pasa por el marcador
            if (wanted && !callPrefs().getBoolean("callPermAsked", false) && hasListeners("permNeeded")) {
                callPrefs().edit().putBoolean("callPermAsked", true).apply();
                JSObject ev = new JSObject();
                ev.put("id", "callPhone");
                notifyListeners("permNeeded", ev);
            }
            Intent i = new Intent(Intent.ACTION_DIAL, tel);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (SecurityException e) {
            try {
                Intent i = new Intent(Intent.ACTION_DIAL, tel);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } catch (Exception ignored) {
                Toast.makeText(getContext(), "No se ha podido llamar", Toast.LENGTH_SHORT).show();
            }
        } catch (Exception e) {
            Toast.makeText(getContext(), "No se ha podido llamar", Toast.LENGTH_SHORT).show();
        }
    }

    /** La web ya ha preguntado: llama al número con la SIM elegida y la recuerda para ese número (solo en este móvil). */
    @PluginMethod
    public void callWith(PluginCall call) {
        String number = call.getString("number", "");
        int subId = call.getInt("subId", -1);
        if (number == null || number.isEmpty()) { call.reject("Sin número"); return; }
        try {
            if (subId >= 0) callPrefs().edit().putInt(simKey(number), subId).apply();
            callNow(Uri.fromParts("tel", number, null), subId);
            call.resolve();
        } catch (Exception e) {
            Toast.makeText(getContext(), "No se ha podido llamar", Toast.LENGTH_SHORT).show();
            call.reject("No se ha podido llamar");
        }
    }

    /** ¿Llamar directo? `enabled` es el interruptor de Ajustes; `granted`, el permiso del sistema. */
    @PluginMethod
    public void directCallStatus(PluginCall call) {
        JSObject o = new JSObject();
        o.put("enabled", callPrefs().getBoolean("directCall", true));
        o.put("granted", callAllowed());
        call.resolve(o);
    }

    /** Enciende o apaga la llamada directa. El permiso se pide desde la web, con su ventana explicativa (3.2.1). */
    @PluginMethod
    public void setDirectCall(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        callPrefs().edit().putBoolean("directCall", enabled).apply();
        directCallStatus(call);
    }

    /** Vuelve a la app desde la que se compartió (Agendario queda detrás), con un aviso breve opcional. */
    @PluginMethod
    public void leaveApp(PluginCall call) {
        String message = call.getString("message", "");
        getActivity().runOnUiThread(() -> {
            if (message != null && !message.isEmpty()) Toast.makeText(getContext().getApplicationContext(), message, Toast.LENGTH_SHORT).show();
            getActivity().moveTaskToBack(true);
            call.resolve();
        });
    }

    /** ¿Hay huella o cara configuradas en el móvil? (2.10.0, bloqueo con PIN) */
    @PluginMethod
    public void biometricStatus(PluginCall call) {
        int r = BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK);
        JSObject o = new JSObject();
        o.put("available", r == BiometricManager.BIOMETRIC_SUCCESS);
        call.resolve(o);
    }

    /** Pide la huella o la cara; el botón negativo vuelve al PIN. Resuelve si se reconoce, rechaza en cualquier otro caso. */
    @PluginMethod
    public void biometricAuth(PluginCall call) {
        final String title = call.getString("title", "Desbloquear Agendario");
        final String negative = call.getString("negative", "Usar el PIN");
        final FragmentActivity act = getActivity();
        act.runOnUiThread(() -> {
            try {
                BiometricPrompt prompt = new BiometricPrompt(act, ContextCompat.getMainExecutor(act), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        call.resolve();
                    }

                    @Override
                    public void onAuthenticationError(int errorCode, CharSequence errString) {
                        call.reject(String.valueOf(errString), String.valueOf(errorCode));
                    }
                });
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setNegativeButtonText(negative)
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                    .build();
                prompt.authenticate(info);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** Oculta el contenido en «apps recientes» y en las capturas (FLAG_SECURE). Se recuerda para aplicarlo al arrancar. */
    @PluginMethod
    public void setSecure(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getContext().getSharedPreferences("agendario_lock", Context.MODE_PRIVATE).edit().putBoolean("secure", on).apply();
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    /** Título, precio y foto de un producto de Amazon, leídos desde el propio móvil (ver PageReader). */
    @PluginMethod
    public void readProduct(PluginCall call) {
        String url = call.getString("url", "");
        Uri u = Uri.parse(url == null ? "" : url);
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) { call.reject("Enlace no válido"); return; }
        if (!PageReader.isAmazon(u.getHost())) { call.reject("No es una página de Amazon"); return; }
        getActivity().runOnUiThread(() -> new PageReader(getActivity(), call).read("https" + url.substring(url.indexOf(':'))));
    }

    /** Escribe un correo con la app indicada (o con la predeterminada / el selector si no se indica). */
    @PluginMethod
    public void openMail(PluginCall call) {
        String to = call.getString("to", "");
        String pkg = call.getString("package");
        String subject = call.getString("subject", "");
        String body = call.getString("body", "");
        // El asunto y el texto van en el enlace y como extras: cada app de correo lee una cosa u otra
        StringBuilder uri = new StringBuilder("mailto:").append(Uri.encode(to, "@"));
        if (!subject.isEmpty() || !body.isEmpty()) uri.append("?subject=").append(Uri.encode(subject)).append("&body=").append(Uri.encode(body));
        Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse(uri.toString()));
        if (!subject.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, subject);
        if (!body.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, body);
        if (pkg != null && !pkg.isEmpty()) i.setPackage(pkg);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            if (pkg != null && !pkg.isEmpty()) {
                // La app ya no está: se abre la predeterminada
                try { i.setPackage(null); getContext().startActivity(i); call.resolve(); return; } catch (Exception ignored) {}
            }
            call.reject("No hay ninguna app de correo");
        }
    }

    /** Qué apps de la lista están instaladas (para ofrecer solo esas en Ajustes). */
    @PluginMethod
    public void installedApps(PluginCall call) {
        JSObject ret = new JSObject();
        PackageManager pm = getContext().getPackageManager();
        try {
            JSArray list = call.getArray("packages");
            for (int i = 0; i < list.length(); i++) {
                String pkg = list.getString(i);
                boolean ok;
                try {
                    pm.getPackageInfo(pkg, 0);
                    ok = true;
                } catch (PackageManager.NameNotFoundException e) {
                    ok = false;
                }
                ret.put(pkg, ok);
            }
        } catch (Exception e) {
            call.reject("Lista de apps no válida");
            return;
        }
        call.resolve(ret);
    }

    /** Copia un texto al portapapeles (la pulsación larga no siempre deja hacerlo desde el WebView). */
    @PluginMethod
    public void copyText(PluginCall call) {
        String text = call.getString("text", "");
        android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm == null) { call.reject("Sin portapapeles"); return; }
        cm.setPrimaryClip(android.content.ClipData.newPlainText("Agendario", text));
        call.resolve();
    }

    /** Abre un enlace web fuera de Agendario (la tienda, una red social… con su app si la tiene). */
    @PluginMethod
    public void openExternal(PluginCall call) {
        Uri u = Uri.parse(call.getString("url", ""));
        if ("tel".equals(u.getScheme())) { dial(u); call.resolve(); return; }
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) { call.reject("Enlace no válido"); return; }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("No hay ninguna app para abrir el enlace");
        }
    }

    private java.io.File shareFileFor(String name) throws java.io.IOException {
        java.io.File dir = new java.io.File(getContext().getCacheDir(), "share");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException("No se puede guardar el fichero");
        String clean = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (clean.isEmpty() || clean.startsWith(".")) clean = "agendario";
        return new java.io.File(dir, clean);
    }

    private Uri contentUri(java.io.File f) {
        return androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
    }

    /** Descarga un documento del servidor (el manual) y lo abre con el visor de PDF del móvil. */
    @PluginMethod
    public void openFile(PluginCall call) {
        String url = call.getString("url", "");
        String name = call.getString("name", "documento.pdf");
        String mime = call.getString("mime", "application/pdf");
        if (!url.startsWith("https://") && !url.startsWith("http://")) { call.reject("Enlace no válido"); return; }
        new Thread(() -> {
            try {
                java.io.File f = shareFileFor(name);
                java.io.File part = new java.io.File(f.getPath() + ".part");
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(60000);
                try {
                    int status = c.getResponseCode();
                    if (status != 200) throw new java.io.IOException("el servidor responde " + status);
                    String type = String.valueOf(c.getContentType());
                    if (type.startsWith("text/html")) throw new java.io.IOException("el servidor devuelve una página web en lugar del documento");
                    try (java.io.InputStream in = c.getInputStream(); java.io.OutputStream out = new java.io.FileOutputStream(part)) {
                        byte[] buf = new byte[65536];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    }
                } finally {
                    c.disconnect();
                }
                if (!part.renameTo(f)) throw new java.io.IOException("no se puede guardar");
                Intent view = new Intent(Intent.ACTION_VIEW);
                view.setDataAndType(contentUri(f), mime);
                view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    getContext().startActivity(view);
                } catch (android.content.ActivityNotFoundException e) {
                    // Sin visor de PDF: se ofrece mandarlo a otra app (Drive, Archivos…)
                    startChooser(new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, contentUri(f)), contentUri(f));
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("No se ha podido abrir: " + e.getMessage());
            }
        }).start();
    }

    /**
     * Envía un «SEND» (con adjunto) solo a apps de correo: la preferida si está y lo admite; si no, un
     * selector limitado a las que atienden mailto:. Sin «setSelector», que no encuentra actividad.
     */
    private void sendByMail(Intent send, Uri uri, String preferred) {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (uri != null) send.setClipData(android.content.ClipData.newRawUri("", uri));
        Intent mailto = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"));
        List<ResolveInfo> list = Build.VERSION.SDK_INT >= 33
            ? pm.queryIntentActivities(mailto, PackageManager.ResolveInfoFlags.of(PackageManager.MATCH_ALL))
            : pm.queryIntentActivities(mailto, PackageManager.MATCH_ALL);
        java.util.LinkedHashSet<String> mails = new java.util.LinkedHashSet<>();
        for (ResolveInfo r : list) mails.add(r.activityInfo.packageName);
        if (preferred != null && mails.contains(preferred)) {
            mails.clear();
            mails.add(preferred);
        }
        java.util.ArrayList<Intent> targets = new java.util.ArrayList<>();
        for (String pkg : mails) {
            Intent t = new Intent(send).setPackage(pkg);
            if (t.resolveActivity(pm) == null) continue;
            if (uri != null) ctx.grantUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            targets.add(t);
        }
        if (targets.size() == 1) {
            ctx.startActivity(targets.get(0).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        if (targets.isEmpty()) {
            // La app preferida no admite el adjunto o no se ha encontrado ninguna de correo: selector general
            if (preferred != null && !preferred.isEmpty()) sendByMail(send, uri, null);
            else startChooser(send, uri);
            return;
        }
        Intent chooser = Intent.createChooser(targets.remove(0), "Enviar correo con…");
        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, targets.toArray(new Intent[0]));
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        ctx.startActivity(chooser);
    }

    private void startChooser(Intent send, Uri uri) {
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (uri != null) send.setClipData(android.content.ClipData.newRawUri("", uri));
        Intent chooser = Intent.createChooser(send, "Compartir con…");
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getContext().startActivity(chooser);
    }

    /**
     * Compartir un texto o un fichero (la ficha en PDF o la tarjeta .vcf): con el selector de Android o,
     * con «mail», solo en apps de correo y ya redactado con el fichero adjunto.
     */
    @PluginMethod
    public void shareContent(PluginCall call) {
        try {
            String text = call.getString("text", "");
            String subject = call.getString("subject", "");
            String data = call.getString("data", "");
            String mime = call.getString("mime", "text/plain");
            boolean mail = Boolean.TRUE.equals(call.getBoolean("mail", false));
            Intent i = new Intent(Intent.ACTION_SEND);
            Uri uri = null;
            if (!data.isEmpty()) {
                java.io.File f = shareFileFor(call.getString("name", "contacto"));
                try (java.io.OutputStream out = new java.io.FileOutputStream(f)) {
                    out.write(android.util.Base64.decode(data, android.util.Base64.DEFAULT));
                }
                uri = contentUri(f);
                i.putExtra(Intent.EXTRA_STREAM, uri);
            }
            i.setType(mime);
            if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
            if (!subject.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, subject);
            if (mail) {
                sendByMail(i, uri, call.getString("package"));
            } else {
                startChooser(i, uri);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("No se ha podido compartir: " + e.getMessage());
        }
    }

    // ----- «Compartir» desde otra app (Añadir idea de regalo) -----
    static JSObject pendingShare = null;
    static MaterialYouPlugin instance = null;

    @Override
    public void load() {
        instance = this;
    }

    static void deliverShare(JSObject data) {
        if (instance != null && instance.hasListeners("share")) instance.notifyListeners("share", data, true);
        else pendingShare = data;
    }

    /** El sistema ha cambiado entre claro y oscuro con la app abierta. */
    static void deliverNight(boolean dark) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("dark", dark);
        instance.notifyListeners("night", data);
    }

    static JSObject pendingOpen = null;

    static void deliverOpen(JSObject data) {
        if (instance != null && instance.hasListeners("open")) instance.notifyListeners("open", data, true);
        else pendingOpen = data;
    }

    @PluginMethod
    public void consumeOpen(PluginCall call) {
        JSObject r = pendingOpen != null ? pendingOpen : new JSObject();
        pendingOpen = null;
        call.resolve(r);
    }

    @PluginMethod
    public void consumeShare(PluginCall call) {
        JSObject r = pendingShare != null ? pendingShare : new JSObject();
        pendingShare = null;
        call.resolve(r);
    }
}
