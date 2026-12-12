import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { GiftStatus } from "@agendario/shared";
import { api } from "../lib/api";
import { useListSwipe } from "../lib/swipePrefs";
import { showToast } from "../lib/toast";
import { ContactPicker } from "./ContactPicker";
import { useAlert, useConfirm } from "./Dialogs";

type Idea = { id: string; title: string; contactId: string | null; status?: GiftStatus; contactName?: string | null };

/**
 * Borrar, asignar y desasignar ideas (botones y gestos). Solo las que siguen en «Idea» pueden quedarse sin persona.
 * `refresh` recibe el contacto afectado.
 */
export function useIdeaActions(refresh: (contactId?: string | null) => void, afterAssign?: () => void) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const alert = useAlert();
  const [assigning, setAssigning] = useState<Idea | null>(null);
  const swipeProps = useListSwipe("ideas");

  const changed = (...ids: (string | null | undefined)[]) => {
    qc.invalidateQueries({ queryKey: ["gifts-ideas"] });
    qc.invalidateQueries({ queryKey: ["gifts-overview"] });
    for (const id of ids) if (id) qc.invalidateQueries({ queryKey: ["contact", id] });
    for (const id of ids.length ? ids : [null]) refresh(id);
  };

  async function remove(i: Idea) {
    if (!(await confirm({ title: "¿Borrar esta idea de regalo?", message: i.title, confirmText: "Borrar", danger: true }))) return;
    try {
      await api.del(`/gift-ideas/${i.id}`);
      changed(i.contactId);
    } catch (e) {
      void alert("No se ha podido borrar", (e as Error).message);
    }
  }

  const setContact = (id: string, contactId: string | null) => api.put(`/gift-ideas/${id}/contact`, { contactId });

  async function unassign(i: Idea) {
    const from = i.contactId;
    try {
      await setContact(i.id, null);
      changed(from);
      showToast("Idea sin asignar", {
        undo: () => void setContact(i.id, from).then(() => changed(from), (e: Error) => void alert("No se ha podido deshacer", e.message)),
      });
    } catch (e) {
      void alert("No se ha podido desasignar", (e as Error).message);
    }
  }

  async function assignTo(i: Idea, contactId: string) {
    try {
      await setContact(i.id, contactId);
      setAssigning(null);
      afterAssign?.();
      changed(i.contactId, contactId);
    } catch (e) {
      void alert("No se ha podido asignar", (e as Error).message);
    }
  }

  /** Derecha: asignar o desasignar · izquierda: borrar */
  const swipe = (i: Idea) => {
    const canUnassign = !!i.contactId && (i.status ?? "idea") === "idea";
    return swipeProps(
      !i.contactId
        ? { label: "Asignar", icon: "assign", color: "#4338ca", run: () => setAssigning(i) }
        : canUnassign
          ? { label: "Desasignar", icon: "unassign", color: "#4338ca", run: () => void unassign(i) }
          : undefined,
      { label: "Borrar", icon: "trash", color: "#b91c1c", run: () => void remove(i) },
    );
  };

  const node = assigning && <ContactPicker title={`¿Para quién es «${assigning.title}»?`} onClose={() => setAssigning(null)} onPick={(c) => void assignTo(assigning, c.id)} />;
  return { swipe, remove, assign: (i: Idea) => setAssigning(i), node };
}
