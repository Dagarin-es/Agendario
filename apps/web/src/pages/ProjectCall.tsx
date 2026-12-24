import { useState } from "react";
import { Link } from "react-router";
import { interactionKindLabels, type RecentNote } from "@agendario/shared";
import { api } from "../lib/api";
import { fmtDuration } from "../lib/duration";
import { useListSwipe } from "../lib/swipePrefs";
import { AttachmentList } from "../components/Attachments";
import { useAlert, useConfirm } from "../components/Dialogs";
import { InteractionForm, localInput } from "../components/Interactions";
import { SwipeRow } from "../components/SwipeRow";
import { PrivacyMark } from "../components/Vault";

/** Una llamada, mensaje, reunión o apunte de una persona dentro de la bitácora de un proyecto. */
export function ProjectCall({ n, onChanged }: { n: RecentNote; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const confirm = useConfirm();
  const showAlert = useAlert();
  const swipeProps = useListSwipe("notas");
  const remove = async () => {
    const day = new Date(n.occurredAt).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
    if (!(await confirm({ title: "¿Borrar esta anotación?", message: `De ${n.contactName}, ${day}. No se puede deshacer.`, confirmText: "Borrar", danger: true }))) return;
    try {
      await api.del(`/interactions/${n.id}`);
      onChanged();
    } catch (e) {
      void showAlert("No se ha podido borrar", (e as Error).message);
    }
  };
  if (editing) {
    return (
      <InteractionForm
        c={{ id: n.contactId, phones: [], displayName: n.contactName }}
        editing={n.id}
        initial={{ kind: n.kind, at: localInput(new Date(n.occurredAt)), durationMin: n.durationMin != null ? String(n.durationMin) : "", channel: n.channel, notes: n.notes, projectId: n.projectId }}
        attachments={n.attachments}
        privateLevel={n.privateLevel}
        onAttachmentsChanged={onChanged}
        onCancel={() => setEditing(false)}
        onDone={() => { setEditing(false); onChanged(); }}
      />
    );
  }
  const long = n.notes.length > 220 || n.notes.split("\n").length > 4;
  return (
    <SwipeRow {...swipeProps(
      { label: "Editar", icon: "edit", color: "#4338ca", run: () => setEditing(true) },
      { label: "Borrar", icon: "trash", color: "#b91c1c", run: () => void remove() },
    )}>
      <div className="bg-white">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {interactionKindLabels[n.kind]}{n.durationMin != null && ` · ${fmtDuration(n.durationMin)}`}
        </div>
        <Link to={`/contacts/${n.contactId}`} className="font-bold text-slate-900 hover:underline">{n.contactName}</Link> <PrivacyMark level={n.privateLevel} />
        {n.notes && (
          <button type="button" className="mt-0.5 block w-full text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
            <p className={`whitespace-pre-wrap text-sm text-slate-800 ${!open && long ? "line-clamp-4" : ""}`}>{n.notes}</p>
            {long && <span className="text-xs text-indigo-700">{open ? "Ver menos" : "Ver todo"}</span>}
          </button>
        )}
        <AttachmentList items={n.attachments} canDelete={false} compact />
        <div className="mt-1 flex gap-4 text-xs">
          <button type="button" className="py-1 text-slate-500 hover:underline" onClick={() => setEditing(true)}>Editar</button>
          <button type="button" className="py-1 text-red-600 hover:underline" onClick={remove}>Borrar</button>
        </div>
      </div>
    </SwipeRow>
  );
}
