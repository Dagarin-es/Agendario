import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLogout } from "../lib/auth";
import { biometricsName, checkPin, getLock, removeLock, setUnlocking, unlock, useLocked, waitSeconds } from "../lib/lock";
import { nativeApi } from "../lib/native";
import { isApp, isIOS } from "../lib/platform";
import { useConfirm } from "./Dialogs";

/** Borra las copias locales (sin conexión) de este dispositivo. */
async function wipeLocal() {
  for (const name of ["agendario-offline", "agendario-cache"]) {
    await new Promise<void>((done) => {
      try {
        const r = indexedDB.deleteDatabase(name);
        r.onsuccess = r.onerror = r.onblocked = () => done();
      } catch { done(); }
    });
  }
}

/** 2.10.0 · Pantalla de bloqueo: PIN con teclado numérico y, en el móvil, huella o cara. */
export function LockGate() {
  const locked = useLocked();
  return locked ? <LockScreen /> : null;
}

function LockScreen() {
  const confirm = useConfirm();
  const logout = useLogout();
  const qc = useQueryClient();
  const cfg = getLock()!;
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  const [wait, setWait] = useState(waitSeconds());
  const [busy, setBusy] = useState(false);
  const bioTried = useRef(false);
  const [bioName, setBioName] = useState("");
  useEffect(() => { if (cfg.bio) void biometricsName().then(setBioName); }, [cfg.bio]);

  const biometric = useCallback(async () => {
    if (!cfg.bio || !nativeApi.biometricAuth) return;
    setUnlocking(true);
    try {
      await nativeApi.biometricAuth("Desbloquear Agendario", "Usar el PIN");
      unlock();
    } catch { /* se cancela o falla: se queda el PIN */ } finally {
      setUnlocking(false);
    }
  }, [cfg.bio]);

  // Al aparecer, pide la huella o la cara una vez
  useEffect(() => {
    if (!bioTried.current && cfg.bio) { bioTried.current = true; void biometric(); }
  }, [biometric, cfg.bio]);

  // Cuenta atrás cuando hay que esperar
  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setWait(waitSeconds()), 500);
    return () => clearInterval(t);
  }, [wait]);

  const submit = useCallback(async (value: string) => {
    if (busy || value.length < 4) return;
    setBusy(true);
    const r = await checkPin(value);
    setBusy(false);
    if (r === "ok") return unlock();
    setPin("");
    if (r === "wait" || waitSeconds() > 0) { setWait(waitSeconds()); setMsg(""); return; }
    setMsg("PIN incorrecto");
  }, [busy]);

  const press = useCallback((d: string) => {
    if (wait > 0) return;
    setMsg("");
    setPin((p) => {
      if (p.length >= 8) return p;
      const n = p + d;
      if (n.length === cfg.len) void submit(n);
      return n;
    });
  }, [cfg.len, submit, wait]);

  // Teclado del ordenador
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
      else if (e.key === "Enter") setPin((p) => { void submit(p); return p; });
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [press, submit]);

  const forgot = async () => {
    const ok = await confirm({
      title: "¿Has olvidado el PIN?",
      message: "Se cerrará la sesión en este dispositivo y se borrarán las copias guardadas aquí para uso sin conexión. Después volverás a entrar con tu contraseña y podrás poner otro PIN. Lo que tienes en el servidor no se toca.",
      confirmText: "Cerrar sesión y borrar",
      danger: true,
    });
    if (!ok) return;
    await logout();
    await wipeLocal();
    qc.clear();
    removeLock();
    window.location.reload();
  };

  const dots = Array.from({ length: cfg.len }, (_, i) => i < pin.length);
  const key = (d: string) => (
    <button key={d} type="button" className="glass glass-btn gb flex h-16 w-16 items-center justify-center rounded-full text-2xl font-semibold" onClick={() => press(d)} aria-label={d}>{d}</button>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label="Agendario bloqueada" className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-5 bg-slate-100 p-6" style={{ paddingTop: "max(1.5rem, var(--sat, 0px))" }}>
      <div className="text-center">
        <div className="text-xl font-semibold text-indigo-950">Agendario</div>
        <p className="mt-1 text-sm text-slate-500">{wait > 0 ? `Demasiados intentos. Espera ${wait >= 60 ? `${Math.ceil(wait / 60)} min` : `${wait} s`}.` : "Escribe tu PIN"}</p>
      </div>
      <div className="flex gap-3" aria-live="polite" aria-label={`${pin.length} de ${cfg.len} cifras`}>
        {dots.map((on, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 ${on ? "border-indigo-600 bg-indigo-600" : "border-slate-400"}`} />)}
      </div>
      <p role="alert" className="h-5 text-sm font-medium text-red-700">{msg}</p>
      <div className="grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(key)}
        {cfg.bio && isApp && (!isIOS || bioName) ? (
          <button type="button" className="glass glass-btn gb flex h-16 w-16 items-center justify-center rounded-full text-xs font-semibold" onClick={() => void biometric()} aria-label={`Usar ${bioName || "huella o cara"}`}>{isIOS ? bioName : "Huella"}</button>
        ) : <span />}
        {key("0")}
        <button type="button" className="glass glass-btn gb flex h-16 w-16 items-center justify-center rounded-full text-lg" onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Borrar la última cifra">⌫</button>
      </div>
      <button type="button" className="text-sm font-medium text-indigo-700 underline" onClick={forgot}>¿Has olvidado el PIN?</button>
    </div>
  );
}
