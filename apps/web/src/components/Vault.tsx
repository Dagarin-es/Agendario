/**
 * Espacio privado (3.0, marcar y ocultar): pantalla de clave, candado, ajustes y marcas de privacidad.
 * Lo privado son datos normales con una marca en el servidor; el servidor solo los entrega con el espacio abierto (`lib/vault.ts`).
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import {
  DEFAULT_IDLE_MIN, IDLE_OPTIONS, defaultShortcut, getIdleMinutes, getShortcut, setIdleMinutes, lockVault, matchShortcut, onVaultLock,
  setShortcut, shortcutFrom, shortcutText, unlockVault, useVaultLevel, useVaultManual,
} from "../lib/vault";
import { isApp, isIOS } from "../lib/platform";
import { syncNativeReminders } from "../lib/native";
import { showToast } from "../lib/toast";
import { Modal } from "./Dialogs";
import { Select } from "./Select";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MIN_PASS = 4;

/** Al bloquear: se olvida todo lo que se pidió con el espacio abierto (y las notificaciones del móvil se vuelven a calcular sin lo privado). */
function forgetOpened(qc: QueryClient, since: number) {
  qc.getQueryCache().findAll().filter((q) => q.state.dataUpdatedAt >= since).forEach((q) => void qc.resetQueries({ queryKey: q.queryKey, exact: true })); // se vacían (y las pantallas abiertas se vuelven a pedir ya sin lo privado)
  void syncNativeReminders();
}

export function LockIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

const OPEN_EVENT = "agendario-vault-open";
export const openVaultDialog = () => window.dispatchEvent(new Event(OPEN_EVENT));

/**
 * Se monta una vez en la aplicación: vigila los 5 toques (en menos de 3 s) sobre la cabecera (el título, el nombre o la foto de usuario,
 * los huecos: cualquier toque dentro de un elemento con `data-vault-tap`; los botones siguen haciendo lo suyo) y abre la petición de clave. También borra de memoria lo descifrado al bloquear.
 */
export function VaultHost() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => onVaultLock((since) => { forgetOpened(qc, since); setOpen(false); }), [qc]);
  useEffect(() => {
    const times: number[] = [];
    const onClick = (e: MouseEvent | PointerEvent) => {
      const target = e.target as HTMLElement | null;
      let hit = target?.closest?.("[data-vault-tap]") ?? null;
      // Un botón, campo o enlace de dentro de la cabecera (buscar, atrás…) es «otro toque»; solo vale el propio logo/título
      const ctl = target?.closest?.("button,input,select,textarea,a,[role=button]");
      if (hit && ctl && ctl !== hit && hit.contains(ctl)) hit = null;
      // Un toque en cualquier otra parte reinicia la cuenta: han de ser 5 toques seguidos en la cabecera
      if (!hit) { times.length = 0; return; }
      // «movil»: solo cuenta en pantallas estrechas (en el ordenador la cabecera no cuenta; allí va el atajo de teclado)
      if (hit.getAttribute("data-vault-tap") === "movil" && window.innerWidth >= 640) { times.length = 0; return; }
      const now = Date.now();
      // Si el elemento es un enlace (el logo, en la web del móvil), del segundo toque en adelante no se vuelve a navegar
      if (times.length > 0 && hit.closest("a")) e.preventDefault();
      times.push(now);
      while (times.length && now - times[0]! > 3000) times.shift();
      if (times.length >= 5) { times.length = 0; if (isIOS) window.setTimeout(() => setOpen(true), 350); else setOpen(true); }
    };
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (isApp || !matchShortcut(e)) return;
      e.preventDefault();
      setOpen(true);
    };
    // En iOS se cuenta al levantar el dedo: con toques seguidos Safari se salta algunos «click». Y se abre un poco después,
    // para que el «click» del último toque no caiga ya en la ventana y la cierre.
    const tap = isIOS ? "pointerup" : "click";
    document.addEventListener(tap, onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => { document.removeEventListener(tap, onClick); document.removeEventListener("keydown", onKey); window.removeEventListener(OPEN_EVENT, onOpen); };
  }, []);
  return open ? <UnlockDialog onClose={() => setOpen(false)} /> : null;
}

let failures = 0;

type Opened = { level: 1 | 2; token: string };

/** Pantalla de clave: igual para todos, haya o no espacio privado (con `create`, además deja crear uno). */
export function UnlockDialog({ onClose, create }: { onClose: () => void; create?: boolean }) {
  const qc = useQueryClient();
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pass || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.post<Opened>("/privado/unlock", { pass });
      failures = 0;
      unlockVault(r.level, r.token, true);
      void qc.invalidateQueries();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 429)) {
        failures++;
        if (err.status === 401) await sleep(Math.min(failures, 6) * 400);
        setError(err.status === 429 ? err.message : "Clave incorrecta");
        setPass("");
      } else setError("No se ha podido comprobar la clave. Revisa la conexión.");
    } finally {
      setBusy(false);
    }
  };

  if (creating) return <CreateDialog onClose={onClose} />;
  return (
    <Modal
      size="sm"
      title="Clave"
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          {create ? <button type="button" className="text-sm text-indigo-700 underline" onClick={() => setCreating(true)}>Crear uno nuevo</button> : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" form="vault-unlock" className="btn-primary" disabled={busy || !pass}>{busy ? "Comprobando…" : "Entrar"}</button>
          </div>
        </div>
      }
    >
      <form id="vault-unlock" onSubmit={submit} className="space-y-2 p-4">
        <input ref={ref} type="password" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" className="input" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Clave" />
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

export function CreateDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (a.length < MIN_PASS) return setError(`Usa al menos ${MIN_PASS} caracteres.`);
    if (a !== b) return setError("Las dos claves no coinciden.");
    setBusy(true);
    setError("");
    try {
      const r = await api.post<Opened>("/privado/setup", { pass: a });
      unlockVault(r.level, r.token, true);
      void qc.invalidateQueries();
      showToast("Espacio privado creado");
      onClose();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? "Ya hay un espacio privado en esta cuenta." : "No se ha podido crear.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      size="sm"
      title="Crear espacio privado"
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form="vault-create" className="btn-primary" disabled={busy}>{busy ? "Creando…" : "Crear"}</button>
        </div>
      }
    >
      <form id="vault-create" onSubmit={submit} className="space-y-3 p-4">
        <p className="text-sm text-slate-600">Es una opción discreta: lo que marques como privado no se enseña en la app mientras el espacio esté cerrado (y tampoco se sincroniza con Gmail, calendarios, etc.). Se abre con esta clave.</p>
        <input type="password" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" className="input" placeholder="Clave" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" />
        <input type="password" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" className="input" placeholder="Repite la clave" value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" />
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

/** Candado de la cabecera: solo se ve con el espacio desbloqueado; al pulsarlo se bloquea. Mismo color con las dos claves. */
export function VaultLockButton() {
  const level = useVaultLevel();
  if (!level) return null;
  return (
    <button type="button" onClick={lockVault} className="glass glass-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-blue-600" aria-label="Bloquear" title="Bloquear">
      <LockIcon />
    </button>
  );
}

// ---------- Ajustes ----------

type SectionType = (p: { title: string; icon: ReactNode; desc?: string; children: ReactNode }) => ReactNode;

/** Ajustes › Privacidad. La pantalla es la misma para todos: no dice si hay espacio privado ni si hay segunda clave. */
export function VaultSettings({ Section }: { Section: SectionType }) {
  const level = useVaultLevel();
  const manual = useVaultManual();
  const [dlg, setDlg] = useState<"unlock" | "pass1" | "pass2" | "second" | null>(null);
  return (
    <Section icon="🔒" title="Espacio privado" desc="Lo que marques como privado no se ve ni se sincroniza mientras el espacio esté cerrado. Para abrirlo: en el móvil, toca 5 veces seguidas la cabecera (la barra de arriba); en la web, usa el atajo de teclado.">
      <div className="flex flex-wrap gap-2">
        {!level && <button className="btn-ghost" onClick={() => setDlg("unlock")}>Abrir o crear…</button>}
        {level === 1 && (
          <>
            <button className="btn-ghost" onClick={() => setDlg("pass1")}>Cambiar clave</button>
            {/* Se ve siempre, exista o no una clave adicional: no hay marca que diga si ya hay una (así no se delata) */}
            {manual && <button className="btn-ghost" onClick={() => setDlg("second")}>Clave adicional (opcional)</button>}
          </>
        )}
        {/* Con la clave adicional, solo se ve lo suyo: quien solo conoce la clave 1 no llega a saber que hay dos */}
        {level === 2 && <button className="btn-ghost" onClick={() => setDlg("pass2")}>Cambiar clave adicional</button>}
        {level > 0 && <button className="btn-ghost" onClick={lockVault}>Bloquear</button>}
      </div>
      <IdleSetting />
      <ShortcutSetting />
      {dlg === "unlock" && <UnlockDialog create onClose={() => setDlg(null)} />}
      {dlg === "pass1" && <ChangePassDialog which={1} onClose={() => setDlg(null)} />}
      {dlg === "pass2" && <ChangePassDialog which={2} onClose={() => setDlg(null)} />}
      {dlg === "second" && <SecondPassDialog onClose={() => setDlg(null)} />}
    </Section>
  );
}

/** Cuánto tiempo sin tocar nada queda desbloqueado. Se guarda en este dispositivo. */
function IdleSetting() {
  const [min, setMin] = useState(getIdleMinutes());
  return (
    <div className="space-y-1">
      <label className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <span>Bloquear solo tras</span>
        <Select className="input !w-auto !py-1 text-sm" value={String(min)} onChange={(e) => { const v = Number(e.target.value); setIdleMinutes(v); setMin(v); }}>
          {IDLE_OPTIONS.map((m) => <option key={m} value={String(m)}>{m} {m === 1 ? "minuto" : "minutos"}{m === DEFAULT_IDLE_MIN ? " (por defecto)" : ""}</option>)}
        </Select>
        <span>sin actividad</span>
      </label>
      <p className="text-xs text-slate-500">Siempre se bloquea al salir de la app, apagar la pantalla, cambiar de pestaña, cerrar sesión o pulsar el candado. Este tiempo vale solo para este dispositivo.</p>
    </div>
  );
}

function PassModal({ title, onClose, onSubmit, children, submitText = "Guardar" }: { title: string; onClose: () => void; onSubmit: () => Promise<void>; children: ReactNode; submitText?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido guardar");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      size="sm"
      title={title}
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form="vault-pass" className="btn-primary" disabled={busy}>{busy ? "Guardando…" : submitText}</button>
        </div>
      }
    >
      <form id="vault-pass" onSubmit={submit} className="space-y-3 p-4">
        {children}
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

const Pw = ({ v, set, ph, auto = "off" }: { v: string; set: (s: string) => void; ph: string; auto?: string }) => (
  <input type="password" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" className="input" placeholder={ph} value={v} onChange={(e) => set(e.target.value)} autoComplete={auto} />
);

/** Tras cambiar una clave se bloquea: hay que volver a entrar a mano con la nueva. */
function finish(onClose: () => void) {
  lockVault();
  showToast("Clave guardada. Vuelve a entrar con la nueva.");
  onClose();
}

function ChangePassDialog({ which, onClose }: { which: 1 | 2; onClose: () => void }) {
  const [cur, setCur] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  return (
    <PassModal
      title={which === 1 ? "Cambiar clave" : "Cambiar clave adicional"}
      onClose={onClose}
      onSubmit={async () => {
        if (a.length < MIN_PASS) throw new Error(`Usa al menos ${MIN_PASS} caracteres.`);
        if (a !== b) throw new Error("Las dos claves no coinciden.");
        await api.put(which === 1 ? "/privado/pass1" : "/privado/pass2", which === 1 ? { current: cur, next: a } : { auth: cur, next: a });
        finish(onClose);
      }}
    >
      <Pw v={cur} set={setCur} ph="Clave actual" />
      <Pw v={a} set={setA} ph="Clave nueva" auto="new-password" />
      <Pw v={b} set={setB} ph="Repite la clave nueva" auto="new-password" />
    </PassModal>
  );
}

function SecondPassDialog({ onClose }: { onClose: () => void }) {
  const [cur, setCur] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  return (
    <PassModal
      title="Clave adicional (opcional)"
      onClose={onClose}
      onSubmit={async () => {
        if (a.length < MIN_PASS) throw new Error(`Usa al menos ${MIN_PASS} caracteres.`);
        if (a !== b) throw new Error("Las dos claves no coinciden.");
        await api.put("/privado/pass2", { auth: cur, next: a });
        finish(onClose);
      }}
    >
      <p className="text-sm text-slate-600">Una segunda clave que abre además un nivel más reservado («Más privado»). Lo que ya estuviera marcado como más privado se abre con la clave adicional nueva.</p>
      <Pw v={cur} set={setCur} ph="Tu clave actual" />
      <Pw v={a} set={setA} ph="Clave adicional nueva" auto="new-password" />
      <Pw v={b} set={setB} ph="Repite la clave adicional nueva" auto="new-password" />
    </PassModal>
  );
}

// ---------- Marcas de privacidad ----------

export type MarkKind = "contact" | "date" | "idea" | "note" | "appointment";

/** Candadito de una fila privada (mismo color con los dos niveles: no delata cuál es). */
export function PrivacyMark({ level, className = "h-3.5 w-3.5" }: { level?: number; className?: string }) {
  if (!level) return null;
  return <span className="inline-flex shrink-0 align-middle text-blue-600" title="Privado" aria-label="Privado"><LockIcon className={className} /></span>;
}

/** Pone o quita la marca a algo que ya existe. Hace falta tener el espacio abierto. */
export async function markPrivate(kind: MarkKind, id: string, level: 0 | 1 | 2) {
  return api.post<{ ok: boolean }>("/privado/mark", { kind, id, level });
}

/**
 * Selector «Normal / Privado / Más privado» de algo que ya existe (regalo, cita, fecha, apunte).
 * Solo aparece con el espacio abierto. `current` es su marca de ahora.
 */
export function PrivacySelect({ kind, id, current, onChanged }: { kind: MarkKind; id: string; current?: number; onChanged?: () => void }) {
  const level = useVaultLevel();
  const qc = useQueryClient();
  const [error, setError] = useState("");
  if (!level) return null;
  const cur = current ?? 0;
  const change = async (v: string) => {
    const lv = Number(v) as 0 | 1 | 2;
    try {
      await markPrivate(kind, id, lv);
      void qc.invalidateQueries();
      if (lv === 0) void syncNativeReminders();
      else void syncNativeReminders();
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido cambiar");
    }
  };
  return (
    <div className="space-y-1">
      <span className="label flex items-center gap-1"><LockIcon className="h-3.5 w-3.5 text-blue-600" /> Privacidad</span>
      <Select className="input" value={String(cur)} onChange={(e) => void change(e.target.value)}>
        <option value="0">Normal</option>
        <option value="1">Privado</option>
        {level === 2 && <option value="2">Más privado</option>}
      </Select>
      {cur > 0 && kind !== "idea" && kind !== "date" && <p className="text-xs text-slate-500">No se enseña con el espacio cerrado ni se sincroniza con servicios de fuera.</p>}
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}

/**
 * Selector al CREAR algo nuevo: devuelve 0, 1 o 2. Solo aparece con el espacio abierto.
 * Tras crearlo, se llama a `markPrivate(kind, id, valor)` con lo que haya elegido.
 */
export function PrivacyChoice({ value, onChange, note }: { value: number; onChange: (v: 0 | 1 | 2) => void; autoFocus?: boolean; note?: string }) {
  const level = useVaultLevel();
  if (!level) return null;
  return (
    <div className="space-y-1">
      <span className="label flex items-center gap-1"><LockIcon className="h-3.5 w-3.5 text-blue-600" /> Privacidad</span>
      <Select className="input" value={String(value)} onChange={(e) => onChange(Number(e.target.value) as 0 | 1 | 2)}>
        <option value="0">Normal</option>
        <option value="1">Privado</option>
        {level === 2 && <option value="2">Más privado</option>}
      </Select>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  );
}

/** Botón de la ficha: marca el contacto entero (con sus fechas, ideas, apuntes y citas suyas) como privado, o lo devuelve a normal. */
export function ContactPrivacyButton({ contactId, name, current, onChanged }: { contactId: string; name: string; current?: number; onChanged?: () => void }) {
  const level = useVaultLevel();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!level) return null;
  const cur = current ?? 0;
  const go = async (lv: 0 | 1 | 2) => {
    setBusy(true);
    try {
      await markPrivate("contact", contactId, lv);
      setOpen(false);
      void qc.invalidateQueries();
      void syncNativeReminders();
      showToast(lv ? "Contacto marcado como privado" : "Contacto devuelto a normal");
      onChanged?.();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "No se ha podido");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="glass glass-btn flex items-center gap-1 px-3 py-2 text-sm" onClick={() => setOpen(true)}>
        <LockIcon className="h-4 w-4 text-blue-600" /> {cur ? "Privacidad" : "Hacer privado"}
      </button>
      {open && (
        <Modal size="sm" title={`Privacidad de ${name}`} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-2 p-4">
            <p className="text-sm text-slate-600">Un contacto privado, con todo lo suyo (fechas, regalos, apuntes y sus citas), no se enseña con el espacio cerrado y deja de sincronizarse con Gmail, CardDAV, calendarios y Todoist. Lo que ya esté copiado fuera se queda como está: Agendario no lo toca ni lo borra.</p>
            <button className="btn-ghost" disabled={busy || cur === 0} onClick={() => void go(0)}>Normal{cur === 0 ? " (ahora)" : ""}</button>
            <button className="btn-ghost" disabled={busy || cur === 1} onClick={() => void go(1)}>Privado{cur === 1 ? " (ahora)" : ""}</button>
            {level === 2 && <button className="btn-ghost" disabled={busy || cur === 2} onClick={() => void go(2)}>Más privado{cur === 2 ? " (ahora)" : ""}</button>}
          </div>
        </Modal>
      )}
    </>
  );
}

/** Ajustes: atajo de teclado de la web de escritorio (configurable). */
export function ShortcutSetting() {
  const [sc, setSc] = useState(getShortcut());
  const [capturing, setCapturing] = useState(false);
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return setCapturing(false);
      const n = shortcutFrom(e);
      if (!n) return; // aún no vale (hace falta Ctrl, Alt o Cmd más una letra o cifra)
      setShortcut(n);
      setSc(n);
      setCapturing(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [capturing]);
  const tapHint = <p className="text-sm text-slate-600">En el móvil: 5 toques seguidos (en menos de 3 segundos) en la cabecera, la barra de arriba.</p>;
  if (isApp) return tapHint;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <span>Atajo de teclado para abrirlo:</span>
        <kbd className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs">{capturing ? "Pulsa la combinación…" : shortcutText(sc)}</kbd>
        <button className="btn-ghost" onClick={() => setCapturing((c) => !c)}>{capturing ? "Cancelar" : "Cambiar"}</button>
        {shortcutText(sc) !== shortcutText(defaultShortcut) && !capturing && <button className="btn-ghost" onClick={() => { setShortcut(null); setSc(defaultShortcut); }}>Restablecer</button>}
      </div>
      {tapHint}
    </div>
  );
}
