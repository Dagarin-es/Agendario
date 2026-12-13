/** Ficha de un contacto privado (beta.8): se abre desde la lista de contactos y se edita aquí, siempre cifrada. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { dateTypeLabels, dateTypes, giftStatuses, interactionKindLabels, interactionKinds } from "@agendario/shared";
import { api } from "../lib/api";
import { syncNativeReminders } from "../lib/native";
import { showToast } from "../lib/toast";
import { useVaultLevel } from "../lib/vault";
import { describeCounts, restoreFromVault } from "../lib/vaultMove";
import { hasBundle, loadBundle, newRow, photoOf, saveBundle, type Bundle } from "../lib/privateContact";
import { Avatar } from "../components/Avatar";
import { Modal, useConfirm } from "../components/Dialogs";
import { Select } from "../components/Select";
import { LockIcon } from "../components/Vault";
import { useVaultItems } from "../components/PrivateItems";

type Obj = Record<string, unknown>;
type LV = { value: string; label?: string };
const str = (v: unknown) => (typeof v === "string" ? v : "");
const lv = (a: unknown): LV[] => (Array.isArray(a) ? (a as LV[]) : []);
const statusLabel: Record<string, string> = { idea: "💡 Idea", bought: "🛍️ Comprado", given: "✅ Ya regalado" };
const dayText = (d: string) => (d.startsWith("--") ? d.slice(2).split("-").reverse().join("/") : d.split("-").reverse().join("/"));
const when = (iso: string) => new Date(iso).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" });
const localInput = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function PrivateContactPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const ask = useConfirm();
  const level = useVaultLevel();
  const { data: rows, isLoading } = useVaultItems();
  const row = rows?.find((r) => r.id === id && r.item.kind === "contacto");
  const [b, setB] = useState<Bundle | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<null | "contact" | { t: "date" | "gift" | "note"; row: Obj | null }>(null);
  const loaded = useRef<string | null>(null);

  // Al bloquear, fuera: nada privado se queda en pantalla
  useEffect(() => { if (!level) nav("/", { replace: true }); }, [level, nav]);
  useEffect(() => {
    if (!row || loaded.current === row.id) return;
    loaded.current = row.id;
    loadBundle(row).then(setB).catch((e) => setError(e instanceof Error ? e.message : "No se ha podido abrir"));
  }, [row]);

  if (!level) return null;
  if (isLoading || (row && !b && !error)) return <p className="p-4 text-slate-500">Descifrando…</p>;
  if (!row) return <div className="card text-center text-slate-500">Este contacto privado no está disponible con esta clave. <Link to="/" className="text-indigo-700 underline">Volver a la lista</Link></div>;
  if (!b) return <p className="p-4 text-red-600" role="alert">{error}</p>;

  const c = b.rows.contacts![0]!;
  const lock = row.item.level === 2 ? "text-red-600" : "text-blue-600";
  const photo = photoOf(b);

  const commit = async (next: Bundle) => {
    try {
      await saveBundle(row, next);
      setB({ ...next });
      void qc.invalidateQueries({ queryKey: ["vault-items"] });
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido guardar");
      throw e;
    }
  };
  const mutate = (fn: (nb: Bundle) => void) => {
    const nb = structuredClone(b);
    fn(nb);
    return commit(nb);
  };
  const upsert = (table: string, fields: Obj, old: Obj | null) =>
    mutate((nb) => {
      const list = (nb.rows[table] ??= []);
      if (old) { const i = list.findIndex((r) => r.id === old.id); if (i >= 0) list[i] = { ...list[i], ...fields }; } else list.push(newRow(nb, fields));
    });
  const remove = async (table: string, r: Obj, what: string) => {
    if (!(await ask({ title: `¿Borrar ${what}?`, message: "No se puede deshacer.", confirmText: "Borrar", danger: true }))) return;
    await mutate((nb) => { nb.rows[table] = (nb.rows[table] ?? []).filter((x) => x.id !== r.id); }).catch(() => undefined);
  };

  const normal = async () => {
    if (!(await ask({ title: "¿Devolver a normal?", message: "Vuelve a la agenda normal con todo lo suyo y deja de ser privado.", confirmText: "Hacer normal" }))) return;
    try {
      const sk = await restoreFromVault(row.id, row.item);
      void qc.invalidateQueries();
      void syncNativeReminders();
      showToast(sk.length ? `Devuelto a normal. No se pudo recomponer: ${sk.join("; ")}` : "Contacto devuelto a normal");
      nav(hasBundle(row) ? `/contacts/${b.contactId}` : "/", { replace: true });
    } catch (e) { setError(e instanceof Error ? e.message : "No se ha podido"); }
  };
  const del = async () => {
    if (!(await ask({ title: "¿Borrar este contacto privado?", message: "Se borra del todo, con sus fechas, ideas y apuntes. No se puede deshacer.", confirmText: "Borrar", danger: true }))) return;
    const blobId = row.item.src?.t === "contact" ? row.item.src.blobId : undefined;
    await api.del(`/vault/items/${row.id}`);
    if (blobId) await api.del(`/vault/blobs/${blobId}`).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["vault-items"] });
    nav("/", { replace: true });
  };

  const dates = [...(b.rows.important_dates ?? [])].sort((x, y) => str(x.label).localeCompare(str(y.label), "es"));
  const ideas = b.rows.gift_ideas ?? [];
  const notes = [...(b.rows.interactions ?? [])].sort((x, y) => str(y.occurredAt).localeCompare(str(x.occurredAt)));
  const addr = (a: unknown) => Object.values((a ?? {}) as Obj).filter((v) => typeof v === "string" && v).join(", ");

  return (
    <div className="space-y-4" data-private-card={row.item.level}>
      <Link to="/" className="text-sm text-indigo-700">← Contactos</Link>
      <section className="card flex items-start gap-4">
        {photo ? <img src={photo} alt="" className="h-16 w-16 rounded-full object-cover" /> : <Avatar id={row.id} name={str(c.displayName)} hasPhoto={false} size={64} />}
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-semibold text-indigo-950">
            <span className={lock} title={row.item.level === 2 ? "Más privado" : "Privado"}><LockIcon className="h-5 w-5" /></span>
            <span className="break-words">{str(c.displayName)}</span>
          </h1>
          <p className="text-sm text-slate-600">{[str(c.jobTitle), str(c.organization)].filter(Boolean).join(" · ")}</p>
          {str(c.nickname) && <p className="text-sm text-slate-500">«{str(c.nickname)}»</p>}
        </div>
        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
          <button className="btn-primary" onClick={() => setEdit("contact")}>Editar</button>
          <button className="btn-ghost" onClick={() => void normal()}>Hacer normal</button>
          <button className="btn-ghost" onClick={() => void del()}>Borrar</button>
        </div>
      </section>
      {error && <p className="text-red-600" role="alert">{error}</p>}

      <section className="card space-y-1 text-sm">
        {lv(c.phones).map((p, k) => <p key={`p${k}`}><span className="text-slate-500">Teléfono{p.label ? ` (${p.label})` : ""}: </span><a className="text-indigo-700" href={`tel:${p.value}`}>{p.value}</a></p>)}
        {lv(c.emails).map((p, k) => <p key={`e${k}`}><span className="text-slate-500">Email{p.label ? ` (${p.label})` : ""}: </span><a className="text-indigo-700" href={`mailto:${p.value}`}>{p.value}</a></p>)}
        {lv(c.urls).map((p, k) => <p key={`u${k}`}><span className="text-slate-500">{p.label || "Web"}: </span><span className="break-all">{p.value}</span></p>)}
        {(Array.isArray(c.addresses) ? c.addresses : []).map((a, k) => addr(a) && <p key={`a${k}`}><span className="text-slate-500">Dirección: </span>{addr(a)}</p>)}
        {str(c.birthday) && <p><span className="text-slate-500">Cumpleaños: </span>{dayText(str(c.birthday))}</p>}
        {str(c.notes) && <p className="whitespace-pre-wrap pt-1">{str(c.notes)}</p>}
        {!lv(c.phones).length && !lv(c.emails).length && !str(c.notes) && !str(c.birthday) && <p className="text-slate-500">Sin datos de contacto.</p>}
      </section>

      <Block title="⭐ Fechas importantes" onAdd={() => setEdit({ t: "date", row: null })} empty={!dates.length}>
        {dates.map((d) => (
          <Item key={String(d.id)} onEdit={() => setEdit({ t: "date", row: d })} onDel={() => void remove("important_dates", d, "esta fecha")}>
            <span className="font-medium">{str(d.label) || dateTypeLabels[d.type as keyof typeof dateTypeLabels]}</span> <span className="text-slate-500">{dayText(str(d.date))}</span>
          </Item>
        ))}
      </Block>
      <Block title="🎁 Ideas y regalos" onAdd={() => setEdit({ t: "gift", row: null })} empty={!ideas.length}>
        {ideas.map((g) => (
          <Item key={String(g.id)} onEdit={() => setEdit({ t: "gift", row: g })} onDel={() => void remove("gift_ideas", g, "esta idea")}>
            <span className="font-medium">{str(g.title)}</span> <span className="text-xs text-slate-500">{statusLabel[str(g.status)] ?? ""}</span>
            {str(g.notes) && <p className="whitespace-pre-wrap text-slate-600">{str(g.notes)}</p>}
          </Item>
        ))}
      </Block>
      <Block title="📝 Apuntes y llamadas" onAdd={() => setEdit({ t: "note", row: null })} empty={!notes.length}>
        {notes.map((n) => (
          <Item key={String(n.id)} onEdit={() => setEdit({ t: "note", row: n })} onDel={() => void remove("interactions", n, "este apunte")}>
            <span className="text-xs text-slate-500">{when(str(n.occurredAt))} · {interactionKindLabels[n.kind as keyof typeof interactionKindLabels] ?? ""}</span>
            <p className="whitespace-pre-wrap">{str(n.notes)}</p>
          </Item>
        ))}
      </Block>
      <p className="text-xs text-slate-500">
        También guarda cifrado: {describeCounts(b as never)}. Las citas, los avisos, las relaciones, las etiquetas, las fotos y los adjuntos se ven y se cambian al devolverlo a normal.
      </p>

      {edit === "contact" && <ContactForm c={c} onClose={() => setEdit(null)} onSave={(f) => mutate((nb) => { nb.rows.contacts![0] = { ...nb.rows.contacts![0], ...f }; })} />}
      {edit && edit !== "contact" && edit.t === "date" && <DateForm r={edit.row} onClose={() => setEdit(null)} onSave={(f) => upsert("important_dates", f, edit.row)} />}
      {edit && edit !== "contact" && edit.t === "gift" && <GiftForm r={edit.row} onClose={() => setEdit(null)} onSave={(f) => upsert("gift_ideas", f, edit.row)} />}
      {edit && edit !== "contact" && edit.t === "note" && <NoteForm r={edit.row} onClose={() => setEdit(null)} onSave={(f) => upsert("interactions", f, edit.row)} />}
    </div>
  );
}

function Block({ title, onAdd, empty, children }: { title: string; onAdd: () => void; empty: boolean; children: ReactNode }) {
  return (
    <section className="card space-y-2">
      <div className="flex items-center justify-between"><h2 className="text-base font-semibold text-indigo-950">{title}</h2><button className="btn-ghost" onClick={onAdd}>+ Añadir</button></div>
      {empty ? <p className="text-sm text-slate-500">Nada todavía.</p> : <ul className="divide-y divide-slate-100 text-sm">{children}</ul>}
    </section>
  );
}
function Item({ children, onEdit, onDel }: { children: ReactNode; onEdit: () => void; onDel: () => void }) {
  return (
    <li className="flex items-start justify-between gap-2 py-2">
      <div className="min-w-0 flex-1">{children}</div>
      <div className="flex shrink-0 gap-1"><button className="btn-ghost" onClick={onEdit}>Editar</button><button className="btn-ghost" onClick={onDel}>Borrar</button></div>
    </li>
  );
}

function FormModal({ title, onClose, onSubmit, children }: { title: string; onClose: () => void; onSubmit: () => Promise<unknown>; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    setErr("");
    try { await onSubmit(); onClose(); } catch (e) { setErr(e instanceof Error ? e.message : "No se ha podido guardar"); setBusy(false); }
  };
  return (
    <Modal title={`🔒 ${title}`} onClose={onClose} footer={<div className="flex w-full justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={busy} onClick={() => void go()}>Guardar</button></div>}>
      <div className="space-y-3 p-4 text-sm">{children}{err && <p className="text-red-600" role="alert">{err}</p>}</div>
    </Modal>
  );
}
const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="block space-y-1"><span className="text-slate-600">{label}</span>{children}</label>;

function LabeledList({ label, value, onChange }: { label: string; value: LV[]; onChange: (v: LV[]) => void }) {
  return (
    <div className="space-y-1">
      <span className="text-slate-600">{label}</span>
      {value.map((p, k) => (
        <div key={k} className="flex gap-2">
          <input className="input w-28" placeholder="Etiqueta" value={p.label ?? ""} onChange={(e) => onChange(value.map((x, j) => (j === k ? { ...x, label: e.target.value } : x)))} />
          <input className="input flex-1" value={p.value} onChange={(e) => onChange(value.map((x, j) => (j === k ? { ...x, value: e.target.value } : x)))} />
          <button type="button" className="btn-ghost" aria-label="Quitar" onClick={() => onChange(value.filter((_, j) => j !== k))}>✕</button>
        </div>
      ))}
      <button type="button" className="btn-ghost" onClick={() => onChange([...value, { value: "", label: "" }])}>+ Añadir</button>
    </div>
  );
}

function ContactForm({ c, onClose, onSave }: { c: Obj; onClose: () => void; onSave: (f: Obj) => Promise<unknown> }) {
  const [f, setF] = useState({
    givenName: str(c.givenName), familyName: str(c.familyName), displayName: str(c.displayName), nickname: str(c.nickname),
    organization: str(c.organization), jobTitle: str(c.jobTitle), birthday: str(c.birthday), notes: str(c.notes),
    phones: lv(c.phones), emails: lv(c.emails), urls: lv(c.urls),
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <FormModal title="Editar contacto privado" onClose={onClose} onSubmit={async () => {
      const displayName = f.displayName.trim() || [f.givenName, f.familyName].filter(Boolean).join(" ").trim();
      if (!displayName) throw new Error("Pon un nombre");
      const clean = (a: LV[]) => a.filter((x) => x.value.trim()).map((x) => ({ value: x.value.trim(), ...(x.label?.trim() ? { label: x.label.trim() } : {}) }));
      await onSave({ ...f, displayName, birthday: f.birthday.trim() || null, phones: clean(f.phones), emails: clean(f.emails), urls: clean(f.urls) });
    }}>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Nombre"><input className="input" value={f.givenName} onChange={set("givenName")} /></Field>
        <Field label="Apellidos"><input className="input" value={f.familyName} onChange={set("familyName")} /></Field>
      </div>
      <Field label="Nombre a mostrar"><input className="input" value={f.displayName} onChange={set("displayName")} /></Field>
      <Field label="Apodo"><input className="input" value={f.nickname} onChange={set("nickname")} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Empresa"><input className="input" value={f.organization} onChange={set("organization")} /></Field>
        <Field label="Cargo"><input className="input" value={f.jobTitle} onChange={set("jobTitle")} /></Field>
      </div>
      <Field label="Cumpleaños (AAAA-MM-DD o --MM-DD)"><input className="input" value={f.birthday} onChange={set("birthday")} placeholder="1980-05-17" /></Field>
      <LabeledList label="Teléfonos" value={f.phones} onChange={(phones) => setF({ ...f, phones })} />
      <LabeledList label="Correos" value={f.emails} onChange={(emails) => setF({ ...f, emails })} />
      <LabeledList label="Webs y redes" value={f.urls} onChange={(urls) => setF({ ...f, urls })} />
      <Field label="Notas"><textarea className="input min-h-24" value={f.notes} onChange={set("notes")} /></Field>
    </FormModal>
  );
}

function DateForm({ r, onClose, onSave }: { r: Obj | null; onClose: () => void; onSave: (f: Obj) => Promise<unknown> }) {
  const [label, setLabel] = useState(str(r?.label));
  const [type, setType] = useState(str(r?.type) || "other");
  const [date, setDate] = useState(str(r?.date));
  const [days, setDays] = useState(String(r?.remindDaysBefore ?? 7));
  return (
    <FormModal title={r ? "Editar fecha" : "Nueva fecha"} onClose={onClose} onSubmit={async () => {
      if (!label.trim()) throw new Error("Pon un nombre a la fecha");
      if (!/^(\d{4}|-)-\d{2}-\d{2}$/.test(date.trim())) throw new Error("La fecha va como AAAA-MM-DD o --MM-DD");
      await onSave({ label: label.trim(), type, date: date.trim(), remindDaysBefore: Math.min(90, Math.max(0, Number(days) || 0)) });
    }}>
      <Field label="Qué es"><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
      <Field label="Tipo"><Select className="input" value={type} onChange={(e) => setType(e.target.value)}>{dateTypes.map((t) => <option key={t} value={t}>{dateTypeLabels[t]}</option>)}</Select></Field>
      <Field label="Fecha (AAAA-MM-DD o --MM-DD)"><input className="input" value={date} onChange={(e) => setDate(e.target.value)} placeholder="2027-03-21" /></Field>
      <Field label="Avisar días antes"><input className="input w-24" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
    </FormModal>
  );
}

function GiftForm({ r, onClose, onSave }: { r: Obj | null; onClose: () => void; onSave: (f: Obj) => Promise<unknown> }) {
  const [title, setTitle] = useState(str(r?.title));
  const [status, setStatus] = useState(str(r?.status) || "idea");
  const [url, setUrl] = useState(str(r?.url));
  const [notes, setNotes] = useState(str(r?.notes));
  return (
    <FormModal title={r ? "Editar idea" : "Nueva idea"} onClose={onClose} onSubmit={async () => {
      if (!title.trim()) throw new Error("Pon un título");
      await onSave({ title: title.trim(), status, given: status === "given", url: url.trim() || null, notes });
    }}>
      <Field label="Título"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Estado"><Select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>{giftStatuses.map((s) => <option key={s} value={s}>{statusLabel[s] ?? s}</option>)}</Select></Field>
      <Field label="Enlace"><input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
      <Field label="Notas"><textarea className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
    </FormModal>
  );
}

function NoteForm({ r, onClose, onSave }: { r: Obj | null; onClose: () => void; onSave: (f: Obj) => Promise<unknown> }) {
  const [kind, setKind] = useState(str(r?.kind) || "note");
  const [at, setAt] = useState(localInput(str(r?.occurredAt) || new Date().toISOString()));
  const [notes, setNotes] = useState(str(r?.notes));
  return (
    <FormModal title={r ? "Editar apunte" : "Nuevo apunte"} onClose={onClose} onSubmit={async () => {
      const d = new Date(at);
      if (Number.isNaN(d.getTime())) throw new Error("Fecha no válida");
      await onSave({ kind, occurredAt: d.toISOString(), notes, channel: str(r?.channel) });
    }}>
      <Field label="Tipo"><Select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>{interactionKinds.map((k) => <option key={k} value={k}>{interactionKindLabels[k]}</option>)}</Select></Field>
      <Field label="Cuándo"><input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></Field>
      <Field label="Apunte"><textarea className="input min-h-32" value={notes} onChange={(e) => setNotes(e.target.value)} autoFocus /></Field>
    </FormModal>
  );
}
