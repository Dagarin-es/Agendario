import { useEffect, useState, type FormEvent } from "react";
import { AFTER_OPTIONS, biometricsName, checkPin, getLock, lockSupported, removeLock, setPin, setUnlocking, updateLock, useLockConfig, validPin } from "../lib/lock";
import { nativeApi } from "../lib/native";
import { isApp, isIOS, iosSwitch } from "../lib/platform";
import { showToast } from "../lib/toast";
import { Section } from "./Section";
import { Select } from "./Select";

type Step = null | "new" | "change" | "remove";

/** 2.10.0 · Ajustes › Cuenta › Privacidad y bloqueo: PIN opcional (y huella o cara en el móvil). */
export function PrivacySettings() {
  useLockConfig(); // se repinta al cambiar
  const cfg = getLock();
  const [step, setStep] = useState<Step>(null);
  const [current, setCurrent] = useState("");
  const [pin, setPinV] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { void biometricsName().then(setBio); }, []);

  const close = () => { setStep(null); setCurrent(""); setPinV(""); setAgain(""); setError(""); };

  /** En iOS se comprueba antes de activarlo: así pide su permiso ahora y no con la agenda ya bloqueada. */
  async function toggleBio(on: boolean) {
    if (on && isIOS) {
      setUnlocking(true);
      try { await nativeApi.biometricAuth?.(`Activar ${bio}`); } catch { return showToast(`No se ha activado ${bio}`); } finally { setUnlocking(false); }
    }
    updateLock({ bio: on });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (step !== "new" && cfg) {
        const r = await checkPin(current);
        if (r === "wait") return setError("Demasiados intentos: espera un poco y vuelve a probar.");
        if (r !== "ok") return setError("El PIN actual no es correcto.");
      }
      if (step === "remove") {
        removeLock();
        showToast("Bloqueo quitado");
        return close();
      }
      if (!validPin(pin)) return setError("El PIN debe tener de 4 a 8 cifras.");
      if (pin !== again) return setError("Los dos PIN no coinciden.");
      await setPin(pin);
      showToast(step === "new" ? "Bloqueo activado" : "PIN cambiado");
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pinFields = (
    <>
      <label className="block max-w-xs">
        <span className="label">{step === "change" ? "PIN nuevo (4 a 8 cifras)" : "PIN (4 a 8 cifras)"}</span>
        <input className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={pin} onChange={(e) => setPinV(e.target.value.replace(/\D/g, ""))} />
      </label>
      <label className="block max-w-xs">
        <span className="label">Repite el PIN</span>
        <input className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={again} onChange={(e) => setAgain(e.target.value.replace(/\D/g, ""))} />
      </label>
    </>
  );

  return (
    <Section icon="🔒" title="Privacidad y bloqueo" desc={`Opcional. Si lo activas, Agendario pide un PIN ${isIOS ? (bio ? `(y ${bio}) ` : "") : "(y la huella o la cara en el móvil) "}al abrirla en este dispositivo.`}>
      {!lockSupported() ? (
        <p className="text-sm text-slate-500">Este navegador no permite guardar un PIN de forma segura. Prueba con la app del móvil o abre Agendario por https.</p>
      ) : !cfg && !step ? (
        <div className="space-y-2">
          <p className="text-sm text-slate-600">Ahora mismo no se pide nada al abrir Agendario.</p>
          <button className="btn-primary" onClick={() => setStep("new")}>Poner un PIN</button>
        </div>
      ) : step ? (
        <form onSubmit={submit} className="space-y-3">
          {step !== "new" && (
            <label className="block max-w-xs">
              <span className="label">PIN actual</span>
              <input className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={8} autoFocus value={current} onChange={(e) => setCurrent(e.target.value.replace(/\D/g, ""))} />
            </label>
          )}
          {step !== "remove" && pinFields}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy}>{step === "remove" ? "Quitar el bloqueo" : "Guardar"}</button>
            <button type="button" className="btn-ghost" onClick={close}>Cancelar</button>
          </div>
        </form>
      ) : (
        cfg && (
          <div className="space-y-3 text-sm">
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">✓ El bloqueo está activado en este dispositivo.</p>
            <label className="block max-w-xs">
              <span className="label">Volver a pedirlo</span>
              <Select className="input" value={String(cfg.after)} onChange={(e) => updateLock({ after: Number(e.target.value) })}>
                {AFTER_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
              <span className="mt-1 block text-xs text-slate-500">Al cerrar y abrir la app siempre se pide. Esto es el tiempo que puedes salir a otra app y volver sin que lo pida.</span>
            </label>
            {isApp && bio && (
              <label className="flex items-center gap-2">
                <input {...iosSwitch} type="checkbox" checked={cfg.bio} onChange={(e) => void toggleBio(e.target.checked)} /> Usar {bio} (el PIN sigue valiendo)
              </label>
            )}
            {isApp && nativeApi.setSecure && (
              <label className="flex items-start gap-2">
                <input {...iosSwitch} type="checkbox" className="mt-0.5" checked={cfg.secure} onChange={(e) => { updateLock({ secure: e.target.checked }); void nativeApi.setSecure?.(e.target.checked).catch(() => undefined); }} />
                <span>Ocultar el contenido en «apps recientes» y en las capturas de pantalla</span>
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost border border-slate-200" onClick={() => setStep("change")}>Cambiar el PIN</button>
              <button className="btn-ghost text-red-700" onClick={() => setStep("remove")}>Quitar el bloqueo</button>
            </div>
          </div>
        )
      )}
      <p className="text-xs text-slate-500">
        Es un bloqueo de pantalla de este dispositivo: el PIN no es tu contraseña ni se envía al servidor. No cifra tus datos. {isIOS ? "Las notificaciones y los widgets no piden el PIN. " : "Las llamadas entrantes, las notificaciones y los widgets no piden el PIN. "}Si lo olvidas, se cierra la sesión y se borran las copias guardadas aquí; vuelves a entrar con tu contraseña.
      </p>
    </Section>
  );
}
