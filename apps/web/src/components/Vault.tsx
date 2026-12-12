/**
 * Espacio privado cifrado (beta 3.0): pantalla de clave, candado, ajustes y elementos privados de la ficha.
 * El cifrado está en `lib/vault.ts`; aquí solo la interfaz.
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import {
  checkPass, createVaultBlob, decryptItem, defaultShortcut, encryptItem, getShortcut, lockVault, matchShortcut, onVaultLock, openVaultBlob, privateKinds,
  rewrapBlob, setSecondPass, setShortcut, shortcutFrom, shortcutText, unlockVault, useVaultLevel, useVaultManual, vaultSession,
  type MoveSrc, type Opened, type PrivateItem, type PrivateKind,
} from "../lib/vault";
import { moveContactToVault, moveToVault, restoreFromVault } from "../lib/vaultMove";
import { isApp } from "../lib/platform";
import { showToast } from "../lib/toast";
import { Modal, useConfirm } from "./Dialogs";
import { Select } from "./Select";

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
 * Se monta una vez en la aplicación: vigila los 5 toques (en menos de 3 s) sobre el título de la cabecera
 * (cualquier elemento con `data-vault-tap`) y abre la petición de clave. También borra de memoria lo descifrado al bloquear.
 */
export function VaultHost() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => onVaultLock(() => { qc.removeQueries({ queryKey: ["vault-items"] }); setOpen(false); }), [qc]);
  useEffect(() => {
    const times: number[] = [];
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest?.("[data-vault-tap]")) return;
      const now = Date.now();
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
      setError("No se ha podido comprobar la clave. Revisa la conexión.");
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
      <form id="vault-unlock" onSubmit={submit} className="space-y-2">
        <input ref={ref} type="password" className="input" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Clave" />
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
      <form id="vault-create" onSubmit={submit} className="space-y-3">
        <p className="text-sm text-slate-600">Lo privado se cifra en tu dispositivo con esta clave. El servidor nunca la ve. Una frase larga protege mucho más que un PIN corto.</p>
        <input type="password" className="input" placeholder="Clave" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" />
        <input type="password" className="input" placeholder="Repite la clave" value={b} onChange={(e) => setB(e.target.value)} autoComplete="new-password" />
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
    <Section icon="🔒" title="Espacio privado" desc="Guarda cosas cifradas que solo se ven con tu clave. Para abrirlo: en el móvil, toca 5 veces seguidas el título de la cabecera; en la web, usa el atajo de teclado.">
      <div className="flex flex-wrap gap-2">
        {!level && <button className="btn-ghost" onClick={() => setDlg("unlock")}>Abrir o crear…</button>}
        {level === 1 && (
          <>
            <button className="btn-ghost" onClick={() => setDlg("pass1")}>Cambiar clave</button>
            {manual && <button className="btn-ghost" onClick={() => setDlg("second")}>Clave adicional (opcional)</button>}
          </>
        )}
        {level === 2 && (
          <>
            <button className="btn-ghost" onClick={() => setDlg("pass1")}>Cambiar clave</button>
            <button className="btn-ghost" onClick={() => setDlg("pass2")}>Cambiar clave adicional</button>
          </>
        )}
        {level > 0 && <button className="btn-ghost" onClick={lockVault}>Bloquear</button>}
      </div>
      <ShortcutSetting />
      {dlg === "unlock" && <UnlockDialog create onClose={() => setDlg(null)} />}
      {dlg === "pass1" && <ChangePassDialog which={1} onClose={() => setDlg(null)} />}
      {dlg === "pass2" && <ChangePassDialog which={2} onClose={() => setDlg(null)} />}
      {dlg === "second" && <SecondPassDialog onClose={() => setDlg(null)} />}
    </Section>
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
      <form id="vault-pass" onSubmit={submit} className="space-y-3">
        {children}
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

const Pw = ({ v, set, ph, auto = "off" }: { v: string; set: (s: string) => void; ph: string; auto?: string }) => (
  <input type="password" className="input" placeholder={ph} value={v} onChange={(e) => set(e.target.value)} autoComplete={auto} />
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
  const [old2, setOld2] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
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
        if (!(await checkPass(v.blob, cur, 1))) throw new Error("Tu clave actual no es correcta");
        if (await openVaultBlob(v.blob, a)) throw new Error("Elige una clave distinta.");
        const blob = await setSecondPass(v.blob, s, a, old2);
        await api.put("/vault", { blob, version: v.version });
        finish(onClose);
      }}
    >
      <p className="text-sm text-slate-600">Una segunda clave que abre además un nivel más reservado. Si ya tenías una clave adicional, escríbela abajo; si no, déjalo vacío. Sin ella, lo que guardara una clave adicional anterior dejaría de poder leerse.</p>
      <Pw v={cur} set={setCur} ph="Tu clave actual" />
      <Pw v={old2} set={setOld2} ph="Clave adicional actual (vacío si no tienes)" />
      <Pw v={a} set={setA} ph="Clave adicional nueva" auto="new-password" />
      <Pw v={b} set={setB} ph="Repite la clave adicional nueva" auto="new-password" />
    </PassModal>
  );
}

// ---------- Elementos privados ----------

type Row = { id: string; item: PrivateItem };
const kindLabel: Record<PrivateKind, string> = { nota: "📝 Nota", regalo: "🎁 Regalo", cita: "📅 Cita", fecha: "⭐ Fecha", contacto: "👤 Contacto" };

/** Descifra todos los elementos que esta sesión puede leer. Los del otro nivel simplemente no aparecen. */
function useVaultItems() {
  const level = useVaultLevel();
  return useQuery({
    queryKey: ["vault-items"],
    enabled: level > 0,
    gcTime: 0,
    staleTime: 0,
    queryFn: async (): Promise<Row[]> => {
      const s = vaultSession()?.opened;
      if (!s) return [];
      const { items } = await api.get<{ items: { id: string; blob: string }[] }>("/vault/items");
      const rows: Row[] = [];
      for (const it of items) {
        const item = await decryptItem(s, it.blob);
        if (item) rows.push({ id: it.id, item });
      }
      return rows.sort((x, y) => y.item.at.localeCompare(x.item.at));
    },
  });
}

/** Recuadro «Privado» de la ficha: solo existe con el espacio desbloqueado. */
export function PrivateItemsBox({ contactId }: { contactId: string }) {
  const level = useVaultLevel();
  const { data } = useVaultItems();
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const qc = useQueryClient();
  const ask = useConfirm();
  if (!level) return null;
  const mine = (data ?? []).filter((r) => r.item.contact === contactId && r.item.kind !== "contacto");

  const remove = async (r: Row) => {
    if (!(await ask({ title: "¿Borrar este elemento privado?", message: "No se puede deshacer.", confirmText: "Borrar", danger: true }))) return;
    await api.del(`/vault/items/${r.id}`);
    void qc.invalidateQueries({ queryKey: ["vault-items"] });
  };

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-indigo-950"><span className="text-blue-600"><LockIcon className="h-4 w-4" /></span> Privado</h2>
        <button className="btn-ghost" onClick={() => setEditing("new")}>Añadir</button>
      </div>
      {mine.length === 0 ? (
        <p className="text-sm text-slate-500">Nada guardado aquí todavía.</p>
      ) : (
        <ul className="space-y-2">
          {mine.map((r) => (
            <li key={r.id} className="rounded-lg border border-slate-200 p-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">{kindLabel[r.item.kind]}{r.item.date ? ` · ${r.item.date}` : ""}</p>
                  <p className="break-words font-medium text-slate-900">{r.item.title}</p>
                  {r.item.text && <p className="whitespace-pre-wrap break-words text-sm text-slate-600">{r.item.text}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button className="btn-ghost" onClick={() => setEditing(r)}>Editar</button>
                  <button className="btn-ghost" onClick={() => remove(r)} aria-label="Borrar">🗑</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <ItemDialog contactId={contactId} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function ItemDialog({ contactId, row, onClose }: { contactId: string; row: Row | null; onClose: () => void }) {
  const qc = useQueryClient();
  const level = useVaultLevel();
  const [kind, setKind] = useState<PrivateKind>(row?.item.kind ?? "nota");
  const [title, setTitle] = useState(row?.item.title ?? "");
  const [text, setText] = useState(row?.item.text ?? "");
  const [date, setDate] = useState(row?.item.date ?? "");
  const [lv, setLv] = useState<0 | 1 | 2>(row?.item.level ?? 1);
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const s = vaultSession()?.opened as Opened | undefined;
      if (!s) throw new Error("Vuelve a entrar");
      if (!title.trim()) throw new Error("Pon un título");
      if (lv === 0 && row) { await restoreFromVault(row.id, row.item); return; }
      const item: PrivateItem = {
        v: 1, contact: contactId, kind, title: title.trim(), text, date: kind === "cita" || kind === "fecha" ? date || undefined : undefined,
        level: level === 2 && lv === 2 ? 2 : 1, at: row?.item.at ?? new Date().toISOString(), src: row?.item.src,
      };
      const blob = await encryptItem(s, item);
      if (row) await api.put(`/vault/items/${row.id}`, { blob });
      else await api.post("/vault/items", { blob });
    },
    onSuccess: () => { void qc.invalidateQueries(); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "No se ha podido guardar"),
  });
  return (
    <Modal
      title={row ? "Editar elemento privado" : "Nuevo elemento privado"}
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn-primary" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Guardando…" : "Guardar"}</button>
        </div>
      }
    >
      <div className="space-y-3">
        <Select className="input" value={kind} onChange={(e) => setKind(e.target.value as PrivateKind)}>
          {privateKinds.map((k) => <option key={k} value={k}>{kindLabel[k]}</option>)}
        </Select>
        <input className="input" placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
        {(kind === "cita" || kind === "fecha") && <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />}
        <textarea className="input min-h-24" placeholder="Texto" value={text} onChange={(e) => setText(e.target.value)} />
        {(level === 2 || row?.item.src) && (
          <Select className="input" value={String(lv)} onChange={(e) => setLv(e.target.value === "2" ? 2 : e.target.value === "0" ? 0 : 1)}>
            {row?.item.src && <option value="0">Normal (sacarlo del espacio privado)</option>}
            <option value="1">Privado</option>
            {level === 2 && <option value="2">Más privado</option>}
          </Select>
        )}
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </div>
    </Modal>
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
    if (!(await ask({
      title: `¿Pasar a ${name} a privado?`,
      message: "El contacto, sus fechas, ideas de regalo y apuntes se guardan cifrados y desaparecen de la agenda (y de Gmail, Fastmail y los calendarios). No se pasan: foto, etiquetas, citas, avisos, regalos recibidos ni relaciones. Se borra del todo, sin pasar por la papelera.",
      confirmText: "Pasar a privado", danger: true,
    }))) return;
    try {
      await moveContactToVault(contactId, lv);
      void qc.invalidateQueries();
      showToast("Contacto pasado a privado");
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
    try { await restoreFromVault(row.id, row.item); void qc.invalidateQueries(); showToast("Contacto devuelto a normal"); onClose(); } catch (e) { setError(e instanceof Error ? e.message : "No se ha podido"); }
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
      <div className="space-y-1 text-sm text-slate-800">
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
  if (isApp) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
      <span>Atajo de teclado para abrirlo:</span>
      <kbd className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs">{capturing ? "Pulsa la combinación…" : shortcutText(sc)}</kbd>
      <button className="btn-ghost" onClick={() => setCapturing((c) => !c)}>{capturing ? "Cancelar" : "Cambiar"}</button>
      {shortcutText(sc) !== shortcutText(defaultShortcut) && !capturing && <button className="btn-ghost" onClick={() => { setShortcut(null); setSc(defaultShortcut); }}>Restablecer</button>}
    </div>
  );
}
