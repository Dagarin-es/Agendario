import { useLeaveTo } from "../lib/nav";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { interactionKindLabels, type ContactDetail } from "@agendario/shared";
import { api } from "../lib/api";
import { Avatar } from "../components/Avatar";
import { InteractionForm, localInput, type Draft } from "../components/Interactions";
import { ReminderDialog, ReminderRow } from "../components/Reminders";
import { Icon } from "../components/Icon";
import { fmtDuration } from "../lib/duration";


/**
 * Anotar una llamada (desde el aviso al colgar): solo lo básico del contacto, la llamada y los apuntes,
 * con «Crear recordatorio» y «Ver ficha completa». ?remind=1 abre directamente el recordatorio.
 */
export function CallNotePage() {
  const { id, callId } = useParams() as { id: string; callId: string };
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const leaveTo = useLeaveTo();
  const qc = useQueryClient();
  const { data: c, isLoading, error } = useQuery({ queryKey: ["contact", id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
  const [reminder, setReminder] = useState(params.get("remind") === "1");
  useEffect(() => {
    if (params.get("remind") === "1") { params.delete("remind"); setParams(params, { replace: true }); }
  }, [params, setParams]);

  if (isLoading) return <p className="p-4 text-slate-500">Cargando…</p>;
  if (error || !c) return <p className="p-4 text-red-700">No se ha encontrado el contacto.</p>;
  const call = c.interactions.find((x) => x.id === callId);
  const phone = call?.channel || c.phones[0]?.value || "";
  const sub = [c.jobTitle, c.organization].filter(Boolean).join(" · ");
  const initial: Draft | null = call
    ? { kind: call.kind, at: localInput(new Date(call.occurredAt)), durationMin: call.durationMin != null ? String(call.durationMin) : "", channel: call.channel, notes: call.notes, projectId: call.projectId }
    : null;
  const refresh = () => qc.invalidateQueries({ queryKey: ["contact", id] });
  const linked = c.reminders.filter((r) => r.interactionId === callId);

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4">
      <div className="card flex items-center gap-3">
        <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={56} version={c.updatedAt} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-slate-900">{c.displayName}</h1>
          {sub && <p className="truncate text-sm text-slate-500">{sub}</p>}
          {phone && <a href={`tel:${phone}`} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700"><Icon name="phone" /> {phone}</a>}
        </div>
      </div>

      {call && (
        <p className="px-1 text-sm text-slate-600">
          <b className="text-slate-800">{interactionKindLabels[call.kind]}</b>
          {" · "}
          {new Date(call.occurredAt).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}
          {call.durationMin != null && <> · duración {fmtDuration(call.durationMin)}</>}
        </p>
      )}

      {initial ? (
        <InteractionForm
          c={c}
          initial={initial}
          editing={call!.id}
          attachments={call!.attachments}
          onAttachmentsChanged={refresh}
          onCancel={() => nav(-1)}
          onDone={() => { refresh(); leaveTo(`/contacts/${c.id}`); }}
        />
      ) : (
        <p className="card text-sm text-slate-500">Esta llamada ya no está registrada.</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost flex-1 border border-slate-200" onClick={() => setReminder(true)}><Icon name="alarm" /> Crear aviso</button>
        <Link to={`/contacts/${c.id}`} className="btn-ghost flex-1 border border-slate-200 text-center"><Icon name="user" /> Ver ficha completa</Link>
      </div>

      {linked.length > 0 && (
        <section className="card">
          <h2 className="text-sm font-semibold text-slate-700">Avisos de esta llamada</h2>
          <ul className="divide-y divide-slate-100">{linked.map((r) => <ReminderRow key={r.id} r={r} showContact={false} />)}</ul>
        </section>
      )}

      {reminder && <ReminderDialog contact={{ id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto, updatedAt: c.updatedAt }} interactionId={call?.id} onClose={() => setReminder(false)} />}
    </div>
  );
}
