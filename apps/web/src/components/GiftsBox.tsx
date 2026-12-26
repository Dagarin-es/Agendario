import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Emo, Icon } from "./Icon";
import { useEffect, useState } from "react";
import { tasteSizeSuggestions, type GiftIdea, type GiftReceived, type TasteSize, type Tastes } from "@agendario/shared";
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
  const open = ideas.filter((i) => i.status !== "given").length;
  const given = ideas.length - ideas.filter((i) => i.status !== "given").length;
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

const fields: { key: "likes" | "dislikes" | "notes"; label: string; placeholder: string }[] = [
  { key: "likes", label: "👍 Le gusta", placeholder: "Aficiones, marcas, comidas…" },
  { key: "dislikes", label: "👎 No le gusta", placeholder: "Lo que mejor no regalarle" },
  { key: "notes", label: "📝 Notas", placeholder: "Cualquier otra cosa que convenga recordar" },
];

/** Gustos de un contacto: texto libre, personal de cada usuario. */
function TastesForm({ contactId, tastes }: { contactId: string; tastes: Tastes }) {
  const qc = useQueryClient();
  const alert = useAlert();
  const [draft, setDraft] = useState(tastes);
  const [saved, setSaved] = useState(tastes);
  const dirty = fields.some((f) => draft[f.key] !== saved[f.key]) || (draft.color ?? "") !== (saved.color ?? "") || JSON.stringify(draft.sizes ?? []) !== JSON.stringify(saved.sizes ?? []);
  const sizes = draft.sizes ?? [];
  const setSize = (i: number, patch: Partial<TasteSize>) => setDraft({ ...draft, sizes: sizes.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  // Si llega una versión nueva del servidor y no se está escribiendo, se muestra
  useEffect(() => {
    if (!dirty) { setDraft(tastes); setSaved(tastes); }
  }, [tastes.likes, tastes.dislikes, tastes.notes, tastes.color, JSON.stringify(tastes.sizes)]);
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
      <label className="block">
        <span className="label"><Emo e="🎨" /> Color favorito</span>
        <input className="input" maxLength={100} value={draft.color ?? ""} placeholder="Azul marino, verde…" onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
      </label>
      <div>
        <span className="label"><Emo e="📏" /> Tallas</span>
        <datalist id="tallas-de">{tasteSizeSuggestions.map((w) => <option key={w} value={w} />)}</datalist>
        <div className="space-y-2">
          {sizes.map((x, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className="input min-w-0 flex-[3]" list="tallas-de" maxLength={60} value={x.what} placeholder="De qué" aria-label="De qué es la talla" onChange={(e) => setSize(i, { what: e.target.value })} />
              <input className="input min-w-0 flex-[2]" maxLength={30} value={x.size} placeholder="Talla" aria-label={`Talla de ${x.what || "la prenda"}`} onChange={(e) => setSize(i, { size: e.target.value })} />
              <button type="button" className="glass glass-btn !h-9 !w-9 !min-w-0 shrink-0 !rounded-full !p-0" title="Quitar talla" aria-label="Quitar talla" onClick={() => setDraft({ ...draft, sizes: sizes.filter((_, j) => j !== i) })}><Icon name="trash" size={14} /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-1.5">
            {tasteSizeSuggestions.filter((w) => !sizes.some((x) => x.what.trim().toLowerCase() === w.toLowerCase())).map((w) => (
              <button key={w} type="button" className="glass glass-btn add-btn" disabled={sizes.length >= 30} onClick={() => setDraft({ ...draft, sizes: [...sizes, { what: w, size: "" }] })}><Icon name="plus" size={14} /> {w}</button>
            ))}
            <button type="button" className="glass glass-btn add-btn" disabled={sizes.length >= 30} onClick={() => setDraft({ ...draft, sizes: [...sizes, { what: "", size: "" }] })}><Icon name="plus" size={14} /> Otra talla</button>
          </div>
        </div>
      </div>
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
