/**
 * Elementos privados con sus campos de verdad: ficha (tarjeta) y formulario de edición para regalos, citas, fechas y apuntes.
 * Todo vive dentro del cifrado: aquí solo se muestra y se vuelve a cifrar. El elemento guarda `src` con los mismos
 * campos que el servidor acepta al crearlo, así que devolverlo a normal es recrearlo tal cual.
 */
import { useEffect, useId, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import {
  dateTypeLabels, dateTypes, giftStatuses, interactionKindIcons, interactionKindLabels, interactionKinds, occasionLabels, occasions,
  type DateType, type InteractionKind, type Occasion,
} from "@agendario/shared";
import { api } from "../lib/api";
import { euros } from "../lib/format";
import { describeSrc, restoreFromVault } from "../lib/vaultMove";
import { decryptItem, encryptItem, useVaultLevel, vaultSession, type MoveSrc, type Opened, type PrivateItem, type PrivateKind } from "../lib/vault";
import { Modal } from "./Dialogs";
import { Select } from "./Select";
import { LockIcon } from "./Vault";

type Obj = Record<string, unknown>;

/** Descifra todos los elementos que esta sesión puede leer. Los del otro nivel simplemente no aparecen. */
function useAllVaultRows() {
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

/** Elementos privados legibles con esta sesión (sin los ajustes internos). */
export function useVaultItems() {
  const q = useAllVaultRows();
  return { ...q, data: q.data?.filter((r) => r.item.kind !== "ajuste") };
}

/** Nivel con el que se guarda lo nuevo de este contacto (0 = normal). Solo si el espacio está desbloqueado. */
export function useAutoPrivate(contactId: string | null | undefined): { level: 0 | 1 | 2; row: Row | null } {
  const lv = useVaultLevel();
  const q = useAllVaultRows();
  if (!lv || !contactId) return { level: 0, row: null };
  const row = (q.data ?? []).find((r) => r.item.kind === "ajuste" && r.item.contact === contactId) ?? null;
  return { level: row ? (row.item.level === 2 && lv === 2 ? 2 : 1) : 0, row };
}


export type Row = { id: string; item: PrivateItem };

export const kindLabel: Record<PrivateKind, string> = { nota: "📝 Apunte", regalo: "🎁 Regalo", cita: "📅 Cita", fecha: "⭐ Fecha", contacto: "👤 Contacto", ajuste: "⚙️ Ajuste" };
const statusLabel: Record<string, string> = { idea: "💡 Idea", bought: "🛍️ Comprado", given: "✅ Regalado" };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : null);

// ---------- Fechas ----------

const pad = (n: number) => String(n).padStart(2, "0");
/** ISO → valor de <input type="datetime-local"> en hora local */
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const nowLocal = () => toLocal(new Date().toISOString());
const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** «12 de diciembre de 2026» a partir de AAAA-MM-DD o --MM-DD */
function longDay(v: string) {
  const m = /^(\d{4}|-)-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const y = m[1] === "-" ? "" : ` de ${m[1]}`;
  return `${Number(m[3])} de ${MONTHS[Number(m[2]) - 1] ?? ""}${y}`;
}
const when = (iso: string, withTime: boolean) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  return withTime ? `${day}, ${d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : day;
};
const safeUrl = (u: string) => { try { const x = new URL(u); return x.protocol === "http:" || x.protocol === "https:" ? x.toString() : null; } catch { return null; } };
const parsePriceCents = (t: string): number | null => {
  const v = t.replace(/[€\s]/g, "").replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
};

// ---------- De un elemento (también el antiguo, solo con título y texto) a sus campos ----------

export function srcOf(item: PrivateItem): MoveSrc {
  if (item.src && item.src.t !== "contact") return item.src;
  const at = new Date().toISOString();
  switch (item.kind) {
    case "regalo": return { t: "gift", input: { title: item.title, url: null, notes: item.text, priceCents: null, status: "idea", given: false } };
    case "cita": {
      const start = item.date ? `${item.date}T09:00:00.000Z` : at;
      return { t: "appointment", input: { title: item.title, startsAt: start, endsAt: new Date(new Date(start).getTime() + 3600_000).toISOString(), allDay: false, locationText: "", notes: item.text } };
    }
    case "fecha": return { t: "date", input: { label: item.title, type: "other", date: item.date || at.slice(0, 10), remindDaysBefore: 7 } };
    default: return { t: "interaction", input: { kind: "note", occurredAt: at, durationMin: null, channel: "", notes: [item.title, item.text].filter(Boolean).join("\n") } };
  }
}

// ---------- Tarjeta ----------

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800">{children}</span>;
}
function Line({ icon, children }: { icon: string; children: ReactNode }) {
  return <p className="flex gap-2 text-sm text-slate-700"><span aria-hidden className="w-5 shrink-0 text-center">{icon}</span><span className="min-w-0 break-words">{children}</span></p>;
}

export function PrivateCard({ row, onEdit, onDelete }: { row: Row; onEdit: () => void; onDelete: () => void }) {
  const src = srcOf(row.item);
  const i = src.t === "contact" ? ({} as Obj) : (src.input as Obj);
  let body: ReactNode = null;
  let heading = row.item.title;
  let chips: ReactNode = null;
  let label = kindLabel[row.item.kind];

  if (src.t === "gift") {
    const url = str(i.url) ? safeUrl(str(i.url)) : null;
    chips = (<>
      <Chip>{statusLabel[str(i.status)] ?? "💡 Idea"}</Chip>
      {num(i.priceCents) != null && <Chip>{euros(num(i.priceCents))}</Chip>}
      {str(i.occasion) && <Chip>{occasionLabels[i.occasion as Occasion] ?? ""}</Chip>}
    </>);
    body = (<>
      {url && <Line icon="🔗"><a href={url} target="_blank" rel="noopener noreferrer" className="text-indigo-700 underline">{new URL(url).hostname.replace(/^www\./, "")}</a></Line>}
      {(str(i.eventLabel) || str(i.givenAt)) && <Line icon="🎉">{[str(i.eventLabel), str(i.givenAt) && longDay(str(i.givenAt))].filter(Boolean).join(" · ")}</Line>}
      {num(i.rating) != null && <Line icon="⭐">{"★".repeat(Math.round((num(i.rating) ?? 0) / 2))}{"☆".repeat(5 - Math.round((num(i.rating) ?? 0) / 2))}</Line>}
      {str(i.notes) && <Line icon="📝"><span className="whitespace-pre-wrap">{str(i.notes)}</span></Line>}
      {str(i.givenNote) && <Line icon="💬"><span className="whitespace-pre-wrap">{str(i.givenNote)}</span></Line>}
    </>);
  } else if (src.t === "appointment") {
    const allDay = i.allDay === true;
    chips = allDay ? <Chip>Todo el día</Chip> : null;
    body = (<>
      <Line icon="🕒">{allDay ? longDay(dayOf(str(i.startsAt))) : when(str(i.startsAt), true)}{!allDay && str(i.endsAt) ? ` → ${new Date(str(i.endsAt)).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : ""}</Line>
      {str(i.locationText) && <Line icon="📍">{str(i.locationText)}</Line>}
      {str(i.notes) && <Line icon="📝"><span className="whitespace-pre-wrap">{str(i.notes)}</span></Line>}
      {str(i.result) && <Line icon="✔️"><span className="whitespace-pre-wrap">{str(i.result)}</span></Line>}
    </>);
  } else if (src.t === "date") {
    chips = <Chip>{dateTypeLabels[i.type as DateType] ?? "Otra"}</Chip>;
    body = <Line icon="📆">{longDay(str(i.date))}</Line>;
  } else if (src.t === "interaction") {
    const k = (str(i.kind) || "note") as InteractionKind;
    label = `${interactionKindIcons[k] ?? "📝"} ${interactionKindLabels[k] ?? "Apunte"}`;
    heading = "";
    chips = (<>{num(i.durationMin) ? <Chip>{num(i.durationMin)} min</Chip> : null}{str(i.channel) ? <Chip>{str(i.channel)}</Chip> : null}</>);
    body = (<>
      <Line icon="🕒">{when(str(i.occurredAt), true)}</Line>
      {str(i.notes) && <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{str(i.notes)}</p>}
    </>);
  }

  return (
    <article className="rounded-xl border border-blue-200 bg-white/60 p-3" data-private-card>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <span className="text-blue-600"><LockIcon className="h-3 w-3" /></span>
            {label}{row.item.level === 2 ? " · nivel 2" : ""}
          </p>
          {heading && <p className="break-words text-base font-semibold text-slate-900">{heading}</p>}
          {chips && <div className="flex flex-wrap gap-1.5">{chips}</div>}
          <div className="space-y-1">{body}</div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button className="btn-ghost px-2 py-1" onClick={onEdit} aria-label="Editar">✏️</button>
          <button className="btn-ghost px-2 py-1" onClick={onDelete} aria-label="Borrar">🗑</button>
        </div>
      </div>
    </article>
  );
}

// ---------- Selector al crear ----------

/** «Privacidad» para formularios de creación: si se elige privado, lo nuevo se guarda cifrado y nunca en claro. */
export function PrivacyChoice({ value, onChange, note, autoFocus }: { value: 0 | 1 | 2; onChange: (v: 0 | 1 | 2) => void; note?: string; autoFocus?: boolean }) {
  const level = useVaultLevel();
  const id = useId();
  // Con el espacio abierto y `autoFocus`, el foco empieza aquí (se pide antes de escribir)
  useEffect(() => { if (autoFocus && level) document.getElementById(id)?.focus(); }, [autoFocus, level, id]);
  if (!level) return null;
  return (
    <label className="block">
      <span className="label flex items-center gap-1"><LockIcon className="h-3.5 w-3.5 text-blue-600" /> Privacidad</span>
      <Select id={id} className="input" value={String(value)} onChange={(e) => onChange(e.target.value === "2" ? 2 : e.target.value === "1" ? 1 : 0)}>
        <option value="0">Normal</option>
        <option value="1">Privado</option>
        {level === 2 && <option value="2">Más privado</option>}
      </Select>
      {value > 0 && <span className="mt-1 block text-xs text-slate-500">Se guarda cifrado. {note ?? "No admite fotos ni archivos."}</span>}
    </label>
  );
}

// ---------- Editor ----------

type Form = Record<string, string | boolean>;

function formOf(src: MoveSrc): Form {
  const i = (src.t === "contact" ? {} : src.input) as Obj;
  switch (src.t) {
    case "gift": return {
      title: str(i.title), url: str(i.url), notes: str(i.notes), price: num(i.priceCents) != null ? ((num(i.priceCents) as number) / 100).toFixed(2).replace(".", ",") : "",
      status: str(i.status) || "idea", givenAt: str(i.givenAt), occasion: str(i.occasion), eventLabel: str(i.eventLabel), rating: num(i.rating) != null ? String(Math.round((num(i.rating) as number) / 2)) : "", givenNote: str(i.givenNote),
    };
    case "appointment": {
      const allDay = i.allDay === true;
      const s = str(i.startsAt), e = str(i.endsAt);
      return {
        title: str(i.title), allDay, locationText: str(i.locationText), notes: str(i.notes), result: str(i.result),
        start: allDay ? "" : toLocal(s), end: allDay ? "" : toLocal(e),
        startDay: allDay ? dayOf(s) : toLocal(s).slice(0, 10), endDay: allDay ? addDays(dayOf(e), -1) : toLocal(e).slice(0, 10),
      };
    }
    case "date": return { label: str(i.label), type: str(i.type) || "other", date: str(i.date), remind: String(num(i.remindDaysBefore) ?? 7) };
    default: return { kind: str(i.kind) || "note", at: toLocal(str(i.occurredAt)) || nowLocal(), duration: num(i.durationMin) != null ? String(num(i.durationMin)) : "", channel: str(i.channel), notes: str(i.notes) };
  }
}

/** Convierte el formulario en los campos del elemento; lanza Error con un mensaje para la persona si algo no vale. */
function inputOf(t: MoveSrc["t"], f: Form, base: Obj): Obj {
  const s = (k: string) => String(f[k] ?? "");
  if (t === "gift") {
    if (!s("title").trim()) throw new Error("Pon qué es el regalo");
    const url = s("url").trim();
    if (url && !safeUrl(url)) throw new Error("El enlace no es válido (debe empezar por http:// o https://)");
    const price = parsePriceCents(s("price"));
    if (Number.isNaN(price)) throw new Error("El precio no es válido");
    const status = s("status") || "idea";
    return {
      ...base, title: s("title").trim().slice(0, 200), url: url || null, notes: s("notes"), priceCents: price, status, given: status === "given",
      givenAt: status === "idea" ? null : s("givenAt") || null, occasion: s("occasion") || null, eventLabel: s("eventLabel"),
      rating: s("rating") ? Number(s("rating")) * 2 : null, givenNote: s("givenNote"),
    };
  }
  if (t === "appointment") {
    if (!s("title").trim()) throw new Error("Pon un título");
    const allDay = f.allDay === true;
    let startsAt: string, endsAt: string;
    if (allDay) {
      if (!s("startDay") || !s("endDay") || s("endDay") < s("startDay")) throw new Error("Revisa los días: el último no puede ser anterior al primero");
      startsAt = `${s("startDay")}T00:00:00.000Z`;
      endsAt = `${addDays(s("endDay"), 1)}T00:00:00.000Z`;
    } else {
      if (!s("start") || !s("end") || new Date(s("end")) < new Date(s("start"))) throw new Error("Revisa las horas: el final no puede ser anterior al principio");
      startsAt = new Date(s("start")).toISOString();
      endsAt = new Date(s("end")).toISOString();
    }
    return { ...base, title: s("title").trim(), allDay, startsAt, endsAt, locationText: s("locationText"), notes: s("notes"), result: s("result"), calendar: null, projectId: null, reminderMin: null };
  }
  if (t === "date") {
    if (!s("label").trim()) throw new Error("Pon un nombre");
    if (!/^(\d{4}-|--)\d{2}-\d{2}$/.test(s("date"))) throw new Error("Pon la fecha");
    return { ...base, label: s("label").trim().slice(0, 100), type: s("type") || "other", date: s("date"), remindDaysBefore: Number(s("remind")) || 0 };
  }
  if (!s("notes").trim()) throw new Error("Escribe algo");
  if (!s("at")) throw new Error("Pon cuándo fue");
  const kind = s("kind") || "note";
  return { ...base, kind, occurredAt: new Date(s("at")).toISOString(), durationMin: kind.startsWith("call") && s("duration") ? Number(s("duration")) : null, channel: s("channel"), notes: s("notes"), projectId: null };
}

const TYPES: { t: Exclude<MoveSrc["t"], "contact">; label: string; kind: PrivateKind }[] = [
  { t: "gift", label: "🎁 Regalo", kind: "regalo" }, { t: "appointment", label: "📅 Cita", kind: "cita" },
  { t: "date", label: "⭐ Fecha importante", kind: "fecha" }, { t: "interaction", label: "📝 Apunte o llamada", kind: "nota" },
];

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="label">{label}</span>{children}</label>;
}

export function PrivateEditor({ contactId, row, onClose }: { contactId: string; row: Row | null; onClose: () => void }) {
  const qc = useQueryClient();
  const level = useVaultLevel();
  const first = row ? srcOf(row.item) : null;
  const [t, setT] = useState<Exclude<MoveSrc["t"], "contact">>((first?.t as Exclude<MoveSrc["t"], "contact">) ?? "gift");
  const [f, setF] = useState<Form>(() => formOf(first ?? { t: "gift", input: {} }));
  const [lv, setLv] = useState<0 | 1 | 2>(row?.item.level ?? 1);
  const [error, setError] = useState("");
  const set = (k: string, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const text = (k: string, props: Record<string, unknown> = {}) => <input className="input" value={String(f[k] ?? "")} onChange={(e) => set(k, e.target.value)} {...props} />;

  const pickType = (nt: typeof t) => { setT(nt); setF(formOf({ t: nt, input: {} } as MoveSrc)); };

  const save = useMutation({
    mutationFn: async () => {
      const s = vaultSession()?.opened as Opened | undefined;
      if (!s) throw new Error("Vuelve a entrar en el espacio privado");
      const base = (first && first.t === t ? (first.input as Obj) : {}) as Obj;
      const input = inputOf(t, f, base);
      const src = { t, input } as MoveSrc;
      if (lv === 0 && row) {
        // Devolver a normal: primero se guardan los cambios cifrados, luego se recrea y se borra la copia privada
        const d0 = describeSrc(src);
        const keep: PrivateItem = { ...row.item, kind: d0.kind, title: d0.title, text: d0.text, date: d0.date, src };
        await restoreFromVault(row.id, keep);
        return;
      }
      const d = describeSrc(src);
      const item: PrivateItem = {
        v: 1, contact: row?.item.contact ?? contactId, kind: d.kind, title: d.title, text: d.text, date: d.date,
        level: level === 2 && lv === 2 ? 2 : 1, at: row?.item.at ?? new Date().toISOString(), src,
      };
      const blob = await encryptItem(s, item);
      if (row) await api.put(`/vault/items/${row.id}`, { blob });
      else await api.post("/vault/items", { blob });
    },
    onSuccess: () => { void qc.invalidateQueries(); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : "No se ha podido guardar"),
  });

  const status = String(f.status ?? "idea");
  const call = String(f.kind ?? "").startsWith("call");
  return (
    <Modal
      title={row ? "Editar elemento privado" : "Nuevo elemento privado"}
      onClose={onClose}
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn-primary" disabled={save.isPending} onClick={() => { setError(""); save.mutate(); }}>{save.isPending ? "Guardando…" : "Guardar"}</button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        {!row && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:col-span-2" role="radiogroup" aria-label="Qué guardar">
            {TYPES.map((x) => (
              <button key={x.t} type="button" role="radio" aria-checked={t === x.t} onClick={() => pickType(x.t)}
                className={`rounded-lg px-2 py-2 text-[13px] font-semibold ${t === x.t ? "bg-white text-indigo-800 shadow" : "text-slate-600"}`}>{x.label}</button>
            ))}
          </div>
        )}

        {t === "gift" && (<>
          <Field label="Qué es" wide>{text("title", { placeholder: "Ej. Bufanda de lana", maxLength: 200, autoFocus: true })}</Field>
          <Field label="Enlace">{text("url", { type: "url", placeholder: "https://…" })}</Field>
          <Field label="Precio (€)">{text("price", { inputMode: "decimal", placeholder: "0,00" })}</Field>
          <Field label="Estado">
            <Select className="input" value={status} onChange={(e) => set("status", e.target.value)}>
              {giftStatuses.map((g) => <option key={g} value={g}>{statusLabel[g]}</option>)}
            </Select>
          </Field>
          {status !== "idea" && <Field label={status === "given" ? "Fecha en que se regaló" : "Fecha en que se regalará"}>{text("givenAt", { type: "date" })}</Field>}
          <Field label="Ocasión">
            <Select className="input" value={String(f.occasion ?? "")} onChange={(e) => set("occasion", e.target.value)}>
              <option value="">Sin ocasión</option>
              {occasions.map((o) => <option key={o} value={o}>{occasionLabels[o]}</option>)}
            </Select>
          </Field>
          <Field label="Evento (texto libre)">{text("eventLabel", { placeholder: "Cumpleaños 2027…", maxLength: 120 })}</Field>
          {status === "given" && (<>
            <Field label="Valoración">
              <Select className="input" value={String(f.rating ?? "")} onChange={(e) => set("rating", e.target.value)}>
                <option value="">Sin valorar</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
              </Select>
            </Field>
            <Field label="Cómo salió" wide><textarea className="input min-h-16" value={String(f.givenNote ?? "")} onChange={(e) => set("givenNote", e.target.value)} /></Field>
          </>)}
          <Field label="Notas" wide><textarea className="input min-h-20" placeholder="Talla, color, dónde lo viste…" value={String(f.notes ?? "")} onChange={(e) => set("notes", e.target.value)} /></Field>
        </>)}

        {t === "appointment" && (<>
          <Field label="Título" wide>{text("title", { maxLength: 200, autoFocus: true })}</Field>
          <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2"><input type="checkbox" checked={f.allDay === true} onChange={(e) => set("allDay", e.target.checked)} /> Todo el día</label>
          {f.allDay === true ? (<>
            <Field label="Primer día">{text("startDay", { type: "date" })}</Field>
            <Field label="Último día">{text("endDay", { type: "date" })}</Field>
          </>) : (<>
            <Field label="Empieza">{text("start", { type: "datetime-local" })}</Field>
            <Field label="Termina">{text("end", { type: "datetime-local" })}</Field>
          </>)}
          <Field label="Lugar" wide>{text("locationText", { maxLength: 500 })}</Field>
          <Field label="Notas" wide><textarea className="input min-h-20" value={String(f.notes ?? "")} onChange={(e) => set("notes", e.target.value)} /></Field>
          <Field label="Cómo fue" wide><textarea className="input min-h-16" value={String(f.result ?? "")} onChange={(e) => set("result", e.target.value)} /></Field>
        </>)}

        {t === "date" && (<>
          <Field label="Nombre" wide>{text("label", { maxLength: 100, autoFocus: true, placeholder: "Ej. Aniversario" })}</Field>
          <Field label="Tipo">
            <Select className="input" value={String(f.type ?? "other")} onChange={(e) => set("type", e.target.value)}>
              {dateTypes.map((d) => <option key={d} value={d}>{dateTypeLabels[d]}</option>)}
            </Select>
          </Field>
          <Field label="Fecha">{text("date", { type: "date" })}</Field>
        </>)}

        {t === "interaction" && (<>
          <Field label="Tipo">
            <Select className="input" value={String(f.kind ?? "note")} onChange={(e) => set("kind", e.target.value)}>
              {interactionKinds.map((k) => <option key={k} value={k}>{interactionKindIcons[k]} {interactionKindLabels[k]}</option>)}
            </Select>
          </Field>
          <Field label="Cuándo">{text("at", { type: "datetime-local" })}</Field>
          {call && <Field label="Duración (min)">{text("duration", { type: "number", min: 0, max: 1440, inputMode: "numeric" })}</Field>}
          <Field label="Canal">{text("channel", { placeholder: "WhatsApp, en persona…", maxLength: 200 })}</Field>
          <Field label="Texto" wide><textarea className="input min-h-28" value={String(f.notes ?? "")} onChange={(e) => set("notes", e.target.value)} autoFocus /></Field>
        </>)}

        {(level === 2 || row) && (
          <Field label="Privacidad" wide>
            <Select className="input" value={String(lv)} onChange={(e) => setLv(e.target.value === "2" ? 2 : e.target.value === "0" ? 0 : 1)}>
              {row && <option value="0">Normal (sacarlo del espacio privado)</option>}
              <option value="1">Privado</option>
              {level === 2 && <option value="2">Más privado</option>}
            </Select>
          </Field>
        )}
        {error && <p className="text-sm text-red-600 sm:col-span-2" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}


// ---------- Lo privado, en su sitio (solo con el espacio desbloqueado) ----------

/**
 * Elementos privados dentro de una lista normal (ficha, regalos, citas…). Con el espacio bloqueado no existe nada:
 * no se dibuja ni un hueco. `match` elige qué elementos van aquí; `contactId` limita a un contacto.
 */
export function PrivateInPlace({ contactId, match, className = "mt-3", sort = "date" }: { contactId?: string; match: (src: MoveSrc, row: Row) => boolean; className?: string; sort?: "date" | "none" }) {
  const level = useVaultLevel();
  const { data } = useVaultItems();
  const [editing, setEditing] = useState<Row | null>(null);
  const qc = useQueryClient();
  if (!level) return null;
  const keyOf = (r: Row) => {
    const i = srcOf(r.item);
    const x = i.t === "contact" ? {} : (i.input as Obj);
    return str(x.startsAt) || str(x.occurredAt) || str(x.date) || str(x.givenAt) || r.item.at;
  };
  const rows = (data ?? [])
    .filter((r) => r.item.kind !== "contacto" && (!contactId || r.item.contact === contactId) && match(srcOf(r.item), r))
    .sort((a, b) => (sort === "date" ? keyOf(b).localeCompare(keyOf(a)) : 0));
  if (rows.length === 0) return null;
  const remove = async (r: Row) => {
    if (!window.confirm("¿Borrar este elemento privado? No se puede deshacer.")) return;
    await api.del(`/vault/items/${r.id}`);
    void qc.invalidateQueries({ queryKey: ["vault-items"] });
  };
  return (
    <div className={`space-y-2 ${className}`}>
      {rows.map((r) => (
        <div key={r.id}>
          {!contactId && r.item.contact && <Link className="mb-0.5 block text-xs text-blue-700 underline" to={`/contacts/${r.item.contact}`}>Ver la ficha</Link>}
          <PrivateCard row={r} onEdit={() => setEditing(r)} onDelete={() => void remove(r)} />
        </div>
      ))}
      {editing && <PrivateEditor contactId={editing.item.contact ?? ""} row={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Cuántos elementos privados hay de cada tipo para un contacto (0 si el espacio está bloqueado). */
export function usePrivateCount(contactId: string | undefined, match: (src: MoveSrc) => boolean): number {
  const level = useVaultLevel();
  const { data } = useVaultItems();
  if (!level) return 0;
  return (data ?? []).filter((r) => r.item.kind !== "contacto" && (!contactId || r.item.contact === contactId) && match(srcOf(r.item))).length;
}


/**
 * Un elemento privado como fila más de una lista normal (beta.8): misma fila compacta que las normales, con su candado
 * (azul nivel 1, rojo nivel 2), y se coloca donde le toca por orden. Editar y borrar van en la propia fila.
 */
export function usePrivateRows(contactId: string | undefined, match: (src: MoveSrc, row: Row) => boolean): Row[] {
  const level = useVaultLevel();
  const { data } = useVaultItems();
  if (!level) return [];
  return (data ?? []).filter((r) => r.item.kind !== "contacto" && (!contactId || r.item.contact === contactId) && match(srcOf(r.item), r));
}

export function PrivateRow({ row, detail }: { row: Row; detail?: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const qc = useQueryClient();
  const src = srcOf(row.item);
  const i = src.t === "contact" ? ({} as Obj) : (src.input as Obj);
  const lock = row.item.level === 2 ? "text-red-600" : "text-blue-600";
  const remove = async () => {
    if (!window.confirm("¿Borrar este elemento privado? No se puede deshacer.")) return;
    await api.del(`/vault/items/${row.id}`);
    void qc.invalidateQueries({ queryKey: ["vault-items"] });
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-slate-50" data-private-card={row.item.level}>
      <span className="min-w-[9rem] flex-1">
        <span className={`mr-1 inline-block align-[-2px] ${lock}`} title={row.item.level === 2 ? "Más privado" : "Privado"}><LockIcon className="h-3.5 w-3.5" /></span>
        {row.item.title || str(i.label)}{detail}
      </span>
      <button className="btn-ghost px-1.5 py-1 text-xs" title="Editar" onClick={() => setEditing(true)}>✎</button>
      <button aria-label="Borrar" className="btn-danger text-xs" onClick={() => void remove()}>🗑</button>
      {editing && <PrivateEditor contactId={row.item.contact ?? ""} row={row} onClose={() => setEditing(false)} />}
    </div>
  );
}

/** Tarjeta privada completa (apunte, idea, cita) para colarla en su sitio dentro de una lista normal. */
export function PrivateCardItem({ row }: { row: Row }) {
  const [editing, setEditing] = useState(false);
  const qc = useQueryClient();
  const remove = async () => {
    if (!window.confirm("¿Borrar este elemento privado? No se puede deshacer.")) return;
    await api.del(`/vault/items/${row.id}`);
    void qc.invalidateQueries({ queryKey: ["vault-items"] });
  };
  return (
    <>
      <PrivateCard row={row} onEdit={() => setEditing(true)} onDelete={() => void remove()} />
      {editing && <PrivateEditor contactId={row.item.contact ?? ""} row={row} onClose={() => setEditing(false)} />}
    </>
  );
}
