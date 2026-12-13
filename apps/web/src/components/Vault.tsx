/**
 * Espacio privado cifrado (beta 3.0): pantalla de clave, candado, ajustes y elementos privados de la ficha.
 * El cifrado está en `lib/vault.ts`; aquí solo la interfaz.
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import {
  AVISO_HTTPS, checkPass, createVaultBlob, cryptoDisponible, decryptItem, DEFAULT_IDLE_MIN, IDLE_OPTIONS, defaultShortcut, encryptItem, getIdleMinutes, getShortcut, setIdleMinutes, lockVault, matchShortcut, onVaultLock, openVaultBlob, privateKinds,
  rewrapBlob, setSecondPass, setShortcut, shortcutFrom, shortcutText, unlockVault, useVaultLevel, useVaultManual, vaultSession,
  type MoveSrc, type Opened, type PrivateItem, type PrivateKind,
} from "../lib/vault";
import { bundleOf, describeCounts, moveContactToVault, moveToVault, restoreFromVault } from "../lib/vaultMove";
import { isApp } from "../lib/platform";
import { syncNativeReminders } from "../lib/native";
import { showToast } from "../lib/toast";
import { Modal, useConfirm } from "./Dialogs";
import { Select } from "./Select";
import { PrivateCard, PrivateEditor, kindLabel, useAutoPrivate, useVaultItems, type Row } from "./PrivateItems";

type VaultRes = { vault: { blob: string; version: number } | null };
const fetchVault = () => api.get<VaultRes>("/vault").then((r) => r.vault);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MIN_PASS = 8;

export function LockIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// ---------- Gesto y ventana de clave ----------

const OPEN_EVENT = "agendario-vault-open";
export const openVaultDialog = () => window.dispatchEvent(new Event(OPEN_EVENT));

/**
 * Se monta una vez en la aplicación: vigila los 5 toques (en menos de 3 s) sobre la cabecera (el título, el nombre o la foto de usuario,
 * los huecos: cualquier toque dentro de un elemento con `data-vault-tap`; los botones siguen haciendo lo suyo) y abre la petición de clave. También borra de memoria lo descifrado al bloquear.
 */
export function VaultHost() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => onVaultLock(() => { qc.removeQueries({ queryKey: ["vault-items"] }); setOpen(false); }), [qc]);
  useEffect(() => {
    const times: number[] = [];
    const onClick = (e: MouseEvent) => {
      const hit = (e.target as HTMLElement | null)?.closest?.("[data-vault-tap]");
      if (!hit) return;
      // «movil»: solo cuenta en pantallas estrechas (en el ordenador la cabecera no cuenta; allí va el atajo de teclado)
      if (hit.getAttribute("data-vault-tap") === "movil" && window.innerWidth >= 640) return;
      const now = Date.now();
      // Si el elemento es un enlace (el logo, en la web del móvil), del segundo toque en adelante no se vuelve a navegar
      if (times.length > 0 && hit.closest("a")) e.preventDefault();
      times.push(now);
      while (times.length && now - times[0]! > 3000) times.shift();
      if (times.length >= 5) { times.length = 0; setOpen(true); }
    };
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (isApp || !matchShortcut(e)) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); window.removeEventListener(OPEN_EVENT, onOpen); };
  }, []);
  return open ? <UnlockDialog onClose={() => setOpen(false)} /> : null;
}

let failures = 0;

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
      const v = await fetchVault();
      const opened = await openVaultBlob(v?.blob ?? null, pass);
      if (!opened) {
        failures++;
        await sleep(Math.min(failures, 8) * 700); // cada fallo espera un poco más
        setError("Clave incorrecta");
        setPass("");
        return;
      }
      failures = 0;
      unlockVault(opened, true);
      void qc.invalidateQueries({ queryKey: ["vault-items"] });
      onClose();
    } catch {
      setError(cryptoDisponible() ? "No se ha podido comprobar la clave. Revisa la conexión." : AVISO_HTTPS);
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

function CreateDialog({ onClose }: { onClose: () => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (a.length < MIN_PASS) return setError(`Usa al menos ${MIN_PASS} caracteres (mejor una frase larga).`);
    if (a !== b) return setError("Las dos claves no coinciden.");
    if (!ok) return setError("Marca que entiendes que no se puede recuperar.");
    if (!cryptoDisponible()) return setError(AVISO_HTTPS);
    setBusy(true);
    setError("");
    try {
      const { blob, opened } = await createVaultBlob(a);
      await api.post("/vault", { blob });
      unlockVault(opened, true);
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
        <p className="text-sm text-slate-600">Lo privado se cifra en tu dispositivo con esta clave. El servidor nunca la ve. Una frase larga protege mucho más que un PIN corto.</p>
        {!cryptoDisponible() && <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800" role="alert">{AVISO_HTTPS}</p>}
        <input type="password" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" className="input" placeholder="Clave" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" />
        <input type="password" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" className="input" placeholder="Repite la clave" value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" />
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-1" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span>Entiendo que si olvido la clave <strong>no hay forma de recuperar</strong> lo privado, ni yo ni nadie.</span>
        </label>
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
    <Section icon="🔒" title="Espacio privado" desc="Guarda cosas cifradas que solo se ven con tu clave. Para abrirlo: en el móvil, toca 5 veces seguidas la cabecera (la barra de arriba); en la web, usa el atajo de teclado.">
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
        const s = vaultSession()?.opened;
        const v = await fetchVault();
        if (!s || !v) throw new Error("Vuelve a entrar");
        if (a.length < MIN_PASS) throw new Error(`Usa al menos ${MIN_PASS} caracteres.`);
        if (a !== b) throw new Error("Las dos claves no coinciden.");
        if (!(await checkPass(v.blob, cur, which))) throw new Error("La clave actual no es correcta");
        if (await openVaultBlob(v.blob, a)) throw new Error("Elige una clave distinta.");
        const blob = await rewrapBlob(v.blob, s, which, a);
        await api.put("/vault", { blob, version: v.version });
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
  const [word, setWord] = useState("");
  return (
    <PassModal
      title="Clave adicional (opcional)"
      onClose={onClose}
      onSubmit={async () => {
        const s = vaultSession()?.opened;
        const v = await fetchVault();
        if (!s || !v) throw new Error("Vuelve a entrar");
        if (a.length < MIN_PASS) throw new Error(`Usa al menos ${MIN_PASS} caracteres.`);
        if (a !== b) throw new Error("Las dos claves no coinciden.");
        if (word.trim().toLowerCase() !== "sustituir") throw new Error("Escribe la palabra «sustituir» para confirmar.");
        if (!(await checkPass(v.blob, cur, 1))) throw new Error("Tu clave actual no es correcta");
        if (await openVaultBlob(v.blob, a)) throw new Error("Elige una clave distinta.");
        const blob = await setSecondPass(v.blob, s, a, "");
        await api.put("/vault", { blob, version: v.version });
        finish(onClose);
      }}
    >
      <p className="text-sm text-slate-600">Una segunda clave que abre además un nivel más reservado.</p>
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200" role="note">Si ya hay una clave adicional, <strong>se sustituirá y se perderá todo lo que tuviera</strong>. Para cambiarla sin perder nada, entra con esa clave adicional y usa «Cambiar clave adicional».</p>
      <Pw v={cur} set={setCur} ph="Tu clave actual" />
      <Pw v={a} set={setA} ph="Clave adicional nueva" auto="new-password" />
      <Pw v={b} set={setB} ph="Repite la clave adicional nueva" auto="new-password" />
      <input className="input" data-bwignore="true" data-1p-ignore="true" data-lpignore="true" autoComplete="off" placeholder="Escribe «sustituir» para confirmar" value={word} onChange={(e) => setWord(e.target.value)} />
    </PassModal>
  );
}

// ---------- Elementos privados ----------


/** «Lo nuevo de este contacto es privado»: apuntes, regalos, citas y fechas nuevos nacen cifrados (se puede cambiar al crearlos). */
function AutoPrivateSwitch({ contactId }: { contactId: string }) {
  const lv = useVaultLevel();
  const { level, row } = useAutoPrivate(contactId);
  const qc = useQueryClient();
  const set = async (next: 0 | 1 | 2) => {
    const s = vaultSession()?.opened;
    if (!s) return;
    try {
      if (next === 0) {
        if (row) await api.del(`/vault/items/${row.id}`);
      } else {
        const item: PrivateItem = { v: 1, contact: contactId, kind: "ajuste", title: "", text: "", level: next, at: new Date().toISOString() };
        const blob = await encryptItem(s, item);
        if (row) await api.put(`/vault/items/${row.id}`, { blob }); else await api.post("/vault/items", { blob });
      }
      void qc.invalidateQueries({ queryKey: ["vault-items"] });
    } catch (e) { showToast(e instanceof Error ? e.message : "No se ha podido"); }
  };
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={level > 0} onChange={(e) => void set(e.target.checked ? 1 : 0)} />
      <span>Lo nuevo de este contacto es privado</span>
      {level > 0 && lv === 2 && (
        <Select className="input !w-auto !py-1 text-sm" value={String(level)} onChange={(e) => void set(e.target.value === "2" ? 2 : 1)}>
          <option value="1">Privado</option>
          <option value="2">Más privado</option>
        </Select>
      )}
    </label>
  );
}

/** Recuadro «Privado» de la ficha: solo existe con el espacio desbloqueado. */
export function PrivateItemsBox({ contactId }: { contactId: string }) {
  const level = useVaultLevel();
  const { data } = useVaultItems();
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  if (!level) return null;
  const mine = (data ?? []).filter((r) => r.item.contact === contactId && r.item.kind !== "contacto");

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-indigo-950"><span className="text-blue-600"><LockIcon className="h-4 w-4" /></span> Privado</h2>
        <button className="btn-ghost" onClick={() => setEditing("new")}>Añadir</button>
      </div>
      <AutoPrivateSwitch contactId={contactId} />
      <p className="text-xs text-slate-500">{mine.length === 0 ? "Nada privado todavía." : `${mine.length} elemento(s) privado(s), cada uno en su sitio (marcados con el candado azul).`}</p>
      {editing && <PrivateEditor contactId={contactId} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

// ---------- Pasar a privado lo que ya existe ----------

/**
 * Selector «Normal / Privado / Más privado» para un elemento que ya existe (regalo, cita, fecha, nota).
 * Solo aparece con el espacio abierto. Elegir privado lo guarda cifrado y lo quita de aquí (fotos y adjuntos no se pasan).
 */
export function PrivacySelect({ contactId, src, remove, onMoved }: { contactId: string | null; src: () => MoveSrc; remove: () => Promise<unknown>; onMoved: () => void }) {
  const level = useVaultLevel();
  const qc = useQueryClient();
  const ask = useConfirm();
  const [error, setError] = useState("");
  if (!level) return null;
  const change = async (v: string) => {
    if (v === "0") return;
    const lv: 1 | 2 = v === "2" ? 2 : 1;
    if (!(await ask({ title: "¿Pasarlo a privado?", message: "Se guarda cifrado y desaparece de aquí. Se pierden sus fotos y adjuntos. Podrás devolverlo a normal desde el recuadro «Privado» de la ficha.", confirmText: "Pasar a privado" }))) return;
    try {
      await moveToVault(contactId, src(), lv, remove);
      void qc.invalidateQueries();
      showToast("Pasado a privado");
      onMoved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido pasar a privado");
    }
  };
  return (
    <div className="space-y-1">
      <span className="label flex items-center gap-1"><LockIcon className="h-3.5 w-3.5 text-blue-600" /> Privacidad</span>
      <Select className="input" value="0" onChange={(e) => void change(e.target.value)}>
        <option value="0">Normal</option>
        <option value="1">Privado</option>
        {level === 2 && <option value="2">Más privado</option>}
      </Select>
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}

/** Botón de la ficha: pasa el contacto entero (con sus fechas, ideas de regalo y apuntes) al espacio privado. */
export function MakeContactPrivateButton({ contactId, name, onMoved }: { contactId: string; name: string; onMoved: () => void }) {
  const level = useVaultLevel();
  const qc = useQueryClient();
  const ask = useConfirm();
  const [open, setOpen] = useState(false);
  if (!level) return null;
  const go = async (lv: 1 | 2) => {
    setOpen(false);
    let info: Awaited<ReturnType<typeof bundleOf>>;
    try { info = await bundleOf(contactId); } catch (e) { showToast(e instanceof Error ? e.message : "No se ha podido"); return; }
    if (!(await ask({
      title: `¿Pasar a ${name} a privado?`,
      message: `Se guarda cifrado TODO lo suyo: ${describeCounts(info)}. Desaparece solo de Agendario (no pasa por la papelera). No se toca nada en Gmail, Fastmail, CardDAV, calendarios ni Todoist: lo que ya esté allí se queda tal cual y Agendario lo ignora mientras sea privado. Al hacerlo normal otra vez, vuelve todo como estaba (con su historial). Las citas, regalos y avisos compartidos con otras personas siguen para ellas; de ${name} solo se guarda su parte.`,
      confirmText: "Pasar a privado", danger: true,
    }))) return;
    try {
      const r = await moveContactToVault(contactId, lv, info);
      qc.removeQueries({ queryKey: ["contact", contactId] });
      void qc.invalidateQueries();
      void syncNativeReminders(); // las notificaciones del móvil de sus citas y avisos se retiran
      showToast(r.syncFailed.length ? `Pasado a privado. Ojo, no se pudo retirar de: ${r.syncFailed.join("; ")}` : "Contacto pasado a privado");
      onMoved();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "No se ha podido");
    }
  };
  return (
    <>
      <button type="button" className="glass glass-btn flex items-center gap-1 px-3 py-2 text-sm" onClick={() => (level === 2 ? setOpen(true) : void go(1))}>
        <LockIcon className="h-4 w-4 text-blue-600" /> Hacer privado
      </button>
      {open && (
        <Modal size="sm" title="Hacer privado" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-2 p-4">
            <button className="btn-ghost" onClick={() => void go(1)}>Privado</button>
            <button className="btn-ghost" onClick={() => void go(2)}>Más privado</button>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Lista de contactos: los contactos privados que esta sesión puede ver. */
export function PrivateContactsBox() {
  const level = useVaultLevel();
  const { data } = useVaultItems();
  const [view, setView] = useState<Row | null>(null);
  if (!level) return null;
  const rows = (data ?? []).filter((r) => r.item.kind === "contacto");
  if (!rows.length) return null;
  return (
    <section className="card space-y-2">
      <h2 className="flex items-center gap-2 text-base font-semibold text-indigo-950"><span className="text-blue-600"><LockIcon className="h-4 w-4" /></span> Contactos privados</h2>
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" className="w-full py-2 text-left" onClick={() => setView(r)}>
              <span className="font-medium text-slate-900">{r.item.title}</span>
              {r.item.text && <span className="ml-2 text-sm text-slate-500">{r.item.text}</span>}
            </button>
          </li>
        ))}
      </ul>
      {view && <PrivateContactDialog row={view} onClose={() => setView(null)} />}
    </section>
  );
}

const lv = (a: unknown): { value: string; label?: string }[] => (Array.isArray(a) ? (a as { value: string; label?: string }[]) : []);

function PrivateContactDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const qc = useQueryClient();
  const ask = useConfirm();
  const src = row.item.src?.t === "contact" ? row.item.src : null;
  const i = (src?.input ?? {}) as Record<string, unknown>;
  const [error, setError] = useState("");
  const normal = async () => {
    try { const sk = await restoreFromVault(row.id, row.item); void qc.invalidateQueries(); void syncNativeReminders(); showToast(sk.length ? `Devuelto a normal. No se pudo recomponer: ${sk.join("; ")}` : "Contacto devuelto a normal"); onClose(); } catch (e) { setError(e instanceof Error ? e.message : "No se ha podido"); }
  };
  const del = async () => {
    if (!(await ask({ title: "¿Borrar este contacto privado?", message: "No se puede deshacer.", confirmText: "Borrar", danger: true }))) return;
    await api.del(`/vault/items/${row.id}`);
    void qc.invalidateQueries({ queryKey: ["vault-items"] });
    onClose();
  };
  const line = (label: string, v: unknown) => (v ? <p><span className="text-slate-500">{label}: </span><span className="break-words">{String(v)}</span></p> : null);
  return (
    <Modal
      title={`🔒 ${row.item.title}`}
      onClose={onClose}
      footer={
        <div className="flex w-full justify-between gap-2">
          <button className="btn-ghost" onClick={() => void del()}>Borrar</button>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={onClose}>Cerrar</button>
            <button className="btn-primary" onClick={() => void normal()}>Hacer normal</button>
          </div>
        </div>
      }
    >
      <div className="space-y-1 p-4 text-sm text-slate-800">
        {line("Empresa", i.organization)}{line("Cargo", i.jobTitle)}{line("Cumpleaños", i.birthday)}
        {lv(i.phones).map((p, k) => <p key={`p${k}`}><span className="text-slate-500">Teléfono{p.label ? ` (${p.label})` : ""}: </span>{p.value}</p>)}
        {lv(i.emails).map((p, k) => <p key={`e${k}`}><span className="text-slate-500">Email{p.label ? ` (${p.label})` : ""}: </span>{p.value}</p>)}
        {line("Notas", i.notes)}
        {(src?.dates.length ?? 0) > 0 && <p className="pt-2 font-medium">Fechas</p>}
        {src?.dates.map((d, k) => <p key={`d${k}`}>{String(d.label)}: {String(d.date)}</p>)}
        {(src?.ideas.length ?? 0) > 0 && <p className="pt-2 font-medium">Ideas de regalo</p>}
        {src?.ideas.map((g, k) => <p key={`g${k}`}>{String(g.title)}</p>)}
        {(src?.notes.length ?? 0) > 0 && <p className="pt-2 font-medium">Apuntes</p>}
        {src?.notes.map((n, k) => <p key={`n${k}`} className="whitespace-pre-wrap">{String(n.notes)}</p>)}
        {error && <p className="text-red-600" role="alert">{error}</p>}
      </div>
    </Modal>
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
