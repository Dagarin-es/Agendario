import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePrivateCount } from "./PrivateItems";
import { Emo } from "./Icon";
import { useEffect, useState } from "react";
import type { GiftIdea, GiftReceived, Tastes } from "@agendario/shared";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { useAlert } from "./Dialogs";
import { MiniTabs } from "./GiftExtras";
import { GiftIdeas, GivenGifts } from "./Gifts";
import { GiftsReceived } from "./GiftsReceived";

type Tab = "ideas" | "regalados" | "recibidos" | "gustos";

/** Recuadro «Regalos» de la ficha: tres pestañas (Ideas · Regalados · Recibidos · Gustos). Todo es personal de cada usuario. */
export function GiftsBox({ contactId, contactName, ideas, received, tastes }: { contactId: string; contactName: string; ideas: GiftIdea[]; received: GiftReceived[]; tastes: Tastes }) {
  const [tab, setTab] = useState<Tab>("ideas");
  const privIdeas = usePrivateCount(contactId, (s) => s.t === "gift" && s.input.status !== "given");
  const privGiven = usePrivateCount(contactId, (s) => s.t === "gift" && s.input.status === "given");
  const open = ideas.filter((i) => i.status !== "given").length + privIdeas;
  const given = ideas.length - ideas.filter((i) => i.status !== "given").length + privGiven;
  return (
    <section className="card">
      <h2 className="section-title"><Emo e="🎁" /> Regalos</h2>
      <MiniTabs<Tab>
        label="Regalos"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "ideas", emoji: "💡", label: "Ideas", count: open },
          { id: "regalados", emoji: "✅", label: "Regalados", count: given },
          { id: "recibidos", emoji: "🎀", label: "Recibidos", count: received.length },
          { id: "gustos", emoji: "❤️", label: "Gustos" },
        ]}
      />
      <div className="mt-3">
        {tab === "ideas" && <GiftIdeas contactId={contactId} ideas={ideas} />}
        {tab === "regalados" && <GivenGifts contactId={contactId} ideas={ideas} />}
        {tab === "recibidos" && <GiftsReceived contactId={contactId} contactName={contactName} gifts={received} />}
        {tab === "gustos" && <TastesForm key={contactId} contactId={contactId} tastes={tastes} />}
      </div>
    </section>
  );
}

const fields: { key: keyof Tastes; label: string; placeholder: string }[] = [
  { key: "likes", label: "👍 Le gusta", placeholder: "Aficiones, colores, tallas, marcas, comidas…" },
  { key: "dislikes", label: "👎 No le gusta", placeholder: "Lo que mejor no regalarle" },
  { key: "notes", label: "📝 Notas", placeholder: "Cualquier otra cosa que convenga recordar" },
];

/** Gustos de un contacto: texto libre, personal de cada usuario. */
function TastesForm({ contactId, tastes }: { contactId: string; tastes: Tastes }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [draft, setDraft] = useState(tastes);
  const [saved, setSaved] = useState(tastes);
  const dirty = fields.some((f) => draft[f.key] !== saved[f.key]);
  // Si llega una versión nueva del servidor y no se está escribiendo, se muestra
  useEffect(() => {
    if (!dirty) { setDraft(tastes); setSaved(tastes); }
  }, [tastes.likes, tastes.dislikes, tastes.notes]);
  const save = useMutation({
    mutationFn: (v: Tastes) => api.put(`/contacts/${contactId}/tastes`, v),
    onSuccess: (_r, v) => {
      setSaved(v);
      qc.setQueryData<{ tastes?: Tastes }>(["contact", contactId], (c) => (c ? { ...c, tastes: v } : c));
      qc.invalidateQueries({ queryKey: ["contact", contactId] });
      showToast("Gustos guardados");
    },
    onError: (e) => alert("No se ha podido guardar", (e as Error).message),
  });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(draft); }}>
      {fields.map((f) => (
        <label key={f.key} className="block">
          <span className="label">{f.label}</span>
          <textarea className="input min-h-20" maxLength={5000} value={draft[f.key]} placeholder={f.placeholder} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
        </label>
      ))}
      <div className="flex items-center gap-2">
        <p className="mr-auto text-xs text-slate-500">Solo lo ves tú.</p>
        {dirty && <button type="button" className="btn-ghost" onClick={() => setDraft(saved)}>Deshacer</button>}
        <button className="btn-primary" disabled={!dirty || save.isPending}>{save.isPending ? "Guardando…" : "Guardar"}</button>
      </div>
    </form>
  );
}
