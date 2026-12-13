import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PrivateCardItem, srcOf, useAutoPrivate, usePrivateRows, type Row as PrivRow } from "./PrivateItems";
import { PrivacySelect } from "./Vault";
import { PrivacyChoice } from "./PrivateItems";
import { interactionSrc, storePrivate } from "../lib/vaultMove";
import { useEffect, useState } from "react";
import {
  interactionKindIcons,
  interactionKindLabels,
  interactionKinds,
  type ContactDetail,
  type Interaction,
  type InteractionInput,
  type InteractionKind,
} from "@agendario/shared";
import { api, OfflineError } from "../lib/api";
import { AttachButton, AttachmentList, PendingFiles, uploadAttachments } from "./Attachments";
import { useAlert, useConfirm } from "./Dialogs";
import { ProjectChip, ProjectSelect, useAskJoinProject, useProjects } from "./ProjectLinks";
import { Select } from "./Select";
import { fmtDuration } from "../lib/duration";
import { Icon, Emo } from "./Icon";
import { useNavigate } from "react-router";
import { telLink } from "../lib/links";
import { useListSwipe } from "../lib/swipePrefs";
import { SwipeRow } from "./SwipeRow";

/** «2026-11-15T16:30» en hora local, para <input type="datetime-local"> */
export const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export type InteractionPrefill = { kind: InteractionKind; channel?: string; durationMin?: number | null; at?: Date };

export type Draft = { kind: InteractionKind; at: string; durationMin: string; channel: string; notes: string; projectId?: string | null };
const emptyDraft = (p?: InteractionPrefill): Draft => ({
  kind: p?.kind ?? "note",
  at: localInput(p?.at ?? new Date()),
  durationMin: p?.durationMin != null ? String(p.durationMin) : "",
  channel: p?.channel ?? "",
  notes: "",
});

export function InteractionForm({ c, initial, onDone, onCancel, editing, attachments, onAttachmentsChanged }: {
  c: Pick<ContactDetail, "id" | "phones"> & { displayName: string }; initial: Draft; onDone: () => void; onCancel: () => void; editing?: string;
  attachments?: Interaction["attachments"]; onAttachmentsChanged?: () => void;
}) {
  const showAlert = useAlert();
  const [d, setD] = useState(initial);
  // Archivos elegidos: se suben al guardar (la llamada nueva aún no existe en el servidor)
  const [files, setFiles] = useState<File[]>([]);
  const auto = useAutoPrivate(c.id);
  const [priv, setPriv] = useState<0 | 1 | 2>(auto.level);
  useEffect(() => setPriv(auto.level), [auto.level]);
  const isCall = d.kind.startsWith("call");
  const projectId = d.projectId ?? null;
  const projectChanged = projectId !== (initial.projectId ?? null);
  const askJoin = useAskJoinProject();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async () => {
      const body: Partial<InteractionInput> = {
        kind: d.kind,
        occurredAt: new Date(d.at).toISOString(),
        durationMin: isCall && d.durationMin ? Number(d.durationMin) : null,
        channel: d.channel,
        notes: d.notes,
        // Al editar solo se envía si se ha cambiado (sin conexión no se conoce la lista de proyectos)
        ...(!editing || projectChanged ? { projectId } : {}),
      };
      if (!editing && priv > 0) {
        // Privado: se guarda directamente cifrado (sin archivos)
        await storePrivate(c.id, interactionSrc({ ...body, projectId: null }), priv as 1 | 2);
        return "privado" as const;
      }
      const saved = editing ? await api.patch<Interaction>(`/interactions/${editing}`, body) : await api.post<Interaction>(`/contacts/${c.id}/interactions`, body);
      const id = editing ?? saved?.id;
      if (files.length && id) {
        try { await uploadAttachments(`/interactions/${id}/attachments`, files); }
        catch (e) { if (e instanceof OfflineError) return "sin-adjuntos" as const; throw e; }
      }
      return "ok" as const;
    },
    onSuccess: async (r) => {
      if (r === "privado") { void qc.invalidateQueries({ queryKey: ["vault-items"] }); onDone(); return; }
      if (projectChanged) await askJoin(projectId, [c]);
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["project"] });
      if (r === "sin-adjuntos") showAlert("Guardado sin los archivos", "Sin conexión no se pueden subir archivos. El texto sí se ha guardado; añade los archivos cuando vuelva la conexión.");
      onDone();
    },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  return (
    <form
      className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr]">
        <Select className="input" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as InteractionKind })} aria-label="Tipo">
          {interactionKinds.map((k) => (
            <option key={k} value={k}>{interactionKindIcons[k]} {interactionKindLabels[k]}</option>
          ))}
        </Select>
        <input className="input" type="datetime-local" value={d.at} onChange={(e) => setD({ ...d, at: e.target.value })} required aria-label="Fecha y hora" />
      </div>
      {(isCall || d.kind === "message") && (
        <div className="grid items-end gap-2 sm:grid-cols-[1fr_10rem]">
          <input className="input" list={`ch-${c.id}`} placeholder={isCall ? "Teléfono" : "Por dónde (WhatsApp, email…)"} value={d.channel} onChange={(e) => setD({ ...d, channel: e.target.value })} aria-label="Teléfono o canal" />
          <datalist id={`ch-${c.id}`}>
            {c.phones.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </datalist>
          {isCall && d.kind !== "call_missed" && (
            <label className="block">
              <span className="label">Duración (minutos)</span>
              <span className="relative block">
                <input className="input pr-12" type="number" min={0} max={1440} placeholder="0" value={d.durationMin} onChange={(e) => setD({ ...d, durationMin: e.target.value })} />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500">min</span>
              </span>
            </label>
          )}
        </div>
      )}
      <textarea className="input min-h-24" placeholder="¿De qué habéis hablado? Acuerdos, pendientes…" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} aria-label="Apuntes" />
      {editing && <PrivacySelect contactId={c.id} src={() => interactionSrc({ kind: d.kind, occurredAt: new Date(d.at).toISOString(), durationMin: isCall && d.durationMin ? Number(d.durationMin) : null, channel: d.channel, notes: d.notes, projectId })} remove={() => api.del(`/interactions/${editing}`)} onMoved={onDone} />}
      {!editing && <PrivacyChoice value={priv} onChange={setPriv} />}
      {priv === 0 && <ProjectSelect value={projectId} onChange={(v) => setD({ ...d, projectId: v })} contactIds={[c.id]} />}
      {attachments && attachments.length > 0 && <AttachmentList items={attachments} onChanged={onAttachmentsChanged} />}
      <PendingFiles files={files} onRemove={(i) => setFiles(files.filter((_, k) => k !== i))} />
      <div className="flex items-center justify-between gap-2">
        {priv === 0 ? <AttachButton onFiles={(f) => setFiles([...files, ...f])} /> : <span />}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn-primary" disabled={save.isPending}>{save.isPending ? (files.length ? "Subiendo…" : "Guardando…") : "Guardar"}</button>
        </div>
      </div>
    </form>
  );
}

/** Llamadas y apuntes de conversaciones (privados: solo los ves tú). */
export function Interactions({ c, prefill, onPrefillUsed, embedded, openId }: { c: ContactDetail; prefill?: InteractionPrefill | null; onPrefillUsed?: () => void; embedded?: boolean; openId?: string | null }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [adding, setAdding] = useState<Draft | null>(null);
  // Desde el aviso «¿Quieres apuntar algo?» se abre directamente esa llamada para escribir la nota
  const [editing, setEditing] = useState<string | null>(openId ?? null);
  const [showAll, setShowAll] = useState(false);
  const [soloNotas, setSoloNotas] = useState(false);
  const [proyecto, setProyecto] = useState("");
  const { data: proyectos = [] } = useProjects();
  const proyectosUsados = proyectos.filter((p) => c.interactions.some((i: Interaction) => i.projectId === p.id));
  const swipeProps = useListSwipe("llamadas");
  const nav = useNavigate();
  // Deslizar una llamada: devolverla, o anotarla y crear un recordatorio
  const callSwipe = (it: Interaction) => {
    const number = it.channel.replace(/[^\d+*#]/g, "").length >= 3 ? it.channel : c.phones[0]?.value;
    const p = swipeProps(
      number ? { label: "Llamar", icon: "phone", color: "#047857", run: () => { window.location.href = telLink(number); } } : undefined,
      { label: "Anotar", icon: "note", color: "#4338ca", run: () => nav(`/contacts/${c.id}/llamada/${it.id}`) },
    );
    return { ...p, enabled: p.enabled && it.kind.startsWith("call") };
  };
  const refresh = () => qc.invalidateQueries({ queryKey: ["contact", c.id] });

  useEffect(() => {
    if (prefill) {
      setAdding(emptyDraft(prefill));
      onPrefillUsed?.();
    }
  }, [prefill, onPrefillUsed]);

  const remove = useMutation({ mutationFn: (id: string) => api.del(`/interactions/${id}`), onSuccess: refresh });
  const filtradas = c.interactions.filter((i: Interaction) => (!soloNotas || i.notes.trim()) && (!proyecto || i.projectId === proyecto));
  // beta.8: los apuntes privados van mezclados con los normales, por fecha, con su candado
  const privNotes = usePrivateRows(c.id, (src) => src.t === "interaction");
  const entries: { k: string; it?: Interaction; row?: PrivRow }[] = [
    ...filtradas.map((it: Interaction) => ({ k: it.occurredAt, it })),
    ...privNotes
      .map((row) => ({ k: String(((srcOf(row.item) as { input: Record<string, unknown> }).input.occurredAt as string) ?? row.item.at), row, notes: String(((srcOf(row.item) as { input: Record<string, unknown> }).input.notes as string) ?? "") }))
      .filter((x) => !proyecto && (!soloNotas || x.notes.trim())),
  ].sort((a, b) => b.k.localeCompare(a.k));
  const list = showAll ? entries : entries.slice(0, 5);

  const Wrap = embedded ? "div" : "section";
  return (
    <Wrap className={embedded ? "" : "card"}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {embedded ? null : <h2 className="section-title mb-0">Llamadas y apuntes</h2>}
        {c.interactions.length > 1 && !adding ? (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={soloNotas} className={`glass glass-btn gb ${soloNotas ? "gb-primary" : ""}`} onClick={() => setSoloNotas(!soloNotas)}>{soloNotas ? "✓ " : ""}📝 Solo con anotaciones</button>
            {proyectosUsados.length > 0 && (
              <Select className="input !w-auto min-w-40" value={proyecto} onChange={(e) => setProyecto(e.target.value)} aria-label="Filtrar por proyecto">
                <option value="">Todos los proyectos</option>
                {proyectosUsados.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            )}
            {(soloNotas || proyecto) && <span className="text-sm text-slate-500" aria-live="polite">{filtradas.length} de {c.interactions.length}</span>}
          </div>
        ) : <span />}
        {!adding && (
          <div className="ml-auto flex flex-wrap gap-2">
            <button className="glass glass-btn add-btn" onClick={() => setAdding(emptyDraft({ kind: "call_out", channel: c.phones[0]?.value }))}><Icon name="plus" size={16} /> Añadir llamada</button>
            <button className="glass glass-btn add-btn" onClick={() => setAdding(emptyDraft({ kind: "note" }))}><Icon name="plus" size={16} /> Añadir apunte</button>
          </div>
        )}
      </div>
      {adding && (
        <div className="mb-3">
          <InteractionForm c={c} initial={adding} onCancel={() => setAdding(null)} onDone={() => { setAdding(null); refresh(); }} />
        </div>
      )}
      {c.interactions.length > 0 && filtradas.length === 0 && <p className="text-sm text-slate-500">Nada con esos filtros.</p>}
      {!c.interactions.length && !privNotes.length && !adding && <p className="text-sm text-slate-500">Aún no hay nada. Apunta las llamadas y de qué habláis: solo lo ves tú.</p>}
      <ol className="relative space-y-3 border-l-2 border-indigo-100 pl-4">
        {list.map((e) => {
          if (e.row) return <li key={e.row.id}><PrivateCardItem row={e.row} /></li>;
          const it = e.it!;
          return editing === it.id ? (
            <li key={it.id}>
              <InteractionForm
                c={c}
                editing={it.id}
                initial={{ kind: it.kind, at: localInput(new Date(it.occurredAt)), durationMin: it.durationMin != null ? String(it.durationMin) : "", channel: it.channel, notes: it.notes, projectId: it.projectId }}
                attachments={it.attachments}
                onAttachmentsChanged={refresh}
                onCancel={() => setEditing(null)}
                onDone={() => { setEditing(null); refresh(); }}
              />
            </li>
          ) : (
            <li key={it.id} className="relative">
              <span className="absolute -left-[1.6rem] top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm ring-2 ring-indigo-100">{interactionKindIcons[it.kind].slice(0, 2)}</span>
              <SwipeRow {...callSwipe(it)}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="text-sm font-medium text-slate-800">
                  {interactionKindLabels[it.kind]}
                  {it.durationMin != null && <span className="font-normal text-slate-500"> · {fmtDuration(it.durationMin)}</span>}
                  {it.channel && <span className="font-normal text-slate-500"> · {it.channel}</span>}
                  {c.reminders?.some((r) => r.interactionId === it.id) && <span className="font-normal text-indigo-700" title="Tiene un aviso"> · <Icon name="alarm" size={13} /></span>}
                  {it.attachments?.length > 0 && <span className="font-normal text-slate-500" title={`${it.attachments.length} adjunto(s)`}> · <Icon name="attach" size={13} />{it.attachments.length > 1 ? it.attachments.length : ""}</span>}
                </span>
                <span className="text-xs text-slate-500">{fmt(it.occurredAt)}</span>
              </div>
              {it.notes && <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{it.notes}</p>}
              {it.projectId && <div className="mt-0.5"><ProjectChip id={it.projectId} /></div>}
              <AttachmentList items={it.attachments ?? []} onChanged={refresh} canDelete={false} compact />
              <div className="mt-0.5 flex gap-3 text-xs">
                <button className="text-slate-500 hover:underline" onClick={() => setEditing(it.id)}>Editar</button>
                <button
                  className="text-red-700 hover:underline"
                  onClick={async () => (await confirm({ title: "¿Borrar este apunte?", confirmText: "Borrar", danger: true })) && remove.mutate(it.id)}
                >
                  Borrar
                </button>
              </div>
              </SwipeRow>
            </li>
          );
        })}
      </ol>
      {entries.length > 5 && (
        <button className="mt-3 text-sm text-indigo-700 hover:underline" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Ver menos" : `Ver las ${entries.length}`}
        </button>
      )}
    </Wrap>
  );
}
