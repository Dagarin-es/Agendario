import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type { LinkPreview } from "@agendario/shared";
import { ContactPicker } from "../components/ContactPicker";
import { Avatar } from "../components/Avatar";
import { QuickIdeaForm } from "../components/Gifts";
import { api } from "../lib/api";
import { parseListLink } from "../components/Wishes";
import { useAlert } from "../components/Dialogs";

/** Primer enlace de un texto compartido («Mira esto https://…»). */
export function firstUrl(s: string | null | undefined) {
  return s?.match(/https?:\/\/[^\s<>"']+/i)?.[0] ?? null;
}

type Recent = { id: string; displayName: string; hasPhoto?: boolean };
const RECENT_KEY = "agendario-compartir-recientes";
const loadRecent = (): Recent[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as Recent[]; } catch { return []; } };
const pushRecent = (c: Recent) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify([c, ...loadRecent().filter((x) => x.id !== c.id)].slice(0, 6))); } catch { /* sin almacenamiento */ } };

/** «Compartir» desde Android → Añadir idea de regalo: enlace ya puesto, eliges para quién (los últimos, a mano) y guardas. */
export function ShareGiftPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const url = params.get("url") || firstUrl(params.get("text")) || firstUrl(params.get("title")) || "";
  const sharedTitle = (params.get("title") || params.get("text") || "").replace(url, "").trim();
  const [contact, setContact] = useState<{ id: string; displayName: string } | null>(null);
  // Enlace de una lista de deseos de Agendario → se abre como «lista de otra persona»
  const listLink = parseListLink([params.get("url"), params.get("text"), params.get("title")].filter(Boolean).join(" "));
  useEffect(() => { if (listLink) nav(`/gifts/remote?u=${encodeURIComponent(listLink.url)}`, { replace: true }); }, [listLink?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  const [recent] = useState(loadRecent);
  // Con contactos recientes, se enseñan primero; si no, se abre directamente el buscador
  const [picking, setPicking] = useState(!listLink && !recent.length);
  const choose = (c: Recent) => { pushRecent({ id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto }); setContact(c); setPicking(false); };
  const showAlert = useAlert();
  const [savingWish, setSavingWish] = useState(false);
  const toWishes = async () => {
    setSavingWish(true);
    try {
      await api.post("/wishes", { title: (preview?.title || sharedTitle || url || "Deseo").slice(0, 200), url: url || null, priceCents: preview?.priceCents ?? null });
      nav("/gifts?vista=deseos", { replace: true });
    } catch (e) {
      setSavingWish(false);
      void showAlert("No se ha podido guardar", (e as Error).message);
    }
  };
  const { data: preview, isLoading } = useQuery({
    queryKey: ["link-preview", url],
    enabled: !!url,
    queryFn: () => api.get<LinkPreview>(`/link-preview?url=${encodeURIComponent(url)}`),
    staleTime: Infinity,
  });
  const title = preview?.title || sharedTitle;
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-xl font-semibold">🎁 Añadir idea de regalo</h1>
      <div className="card flex items-center gap-3">
        {preview?.image ? <img src={preview.image} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl" aria-hidden="true">🎁</span>}
        <div className="min-w-0">
          <p className="truncate font-medium">{isLoading ? "Leyendo la página…" : title || "Sin título"}</p>
          <p className="truncate text-xs text-slate-500">{url || "No había ningún enlace en lo compartido"}</p>
          {preview?.priceCents != null && <p className="text-sm font-semibold text-slate-700">{(preview.priceCents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" })}</p>}
        </div>
      </div>
      {contact ? (
        <div className="card space-y-3">
          <p className="text-sm">Para <strong>{contact.displayName}</strong> · <button className="text-indigo-700 hover:underline" onClick={() => setPicking(true)}>cambiar</button></p>
          {!isLoading && (
            <QuickIdeaForm key={contact.id} share contactId={contact.id} initial={{ title, url, priceCents: preview?.priceCents ?? null }} onCancel={() => nav("/gifts")} onDone={() => nav(`/contacts/${contact.id}`)} />
          )}
        </div>
      ) : (
        <div className="grid gap-2">
          {recent.length > 0 && (
            <div className="card space-y-2">
              <p className="text-sm font-semibold text-slate-700">Últimos elegidos</p>
              <div className="flex flex-wrap gap-2">
                {recent.map((c) => (
                  <button key={c.id} type="button" className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 text-sm font-medium" onClick={() => choose(c)}>
                    <Avatar id={c.id} name={c.displayName} hasPhoto={!!c.hasPhoto} size={28} />{c.displayName}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="btn-primary w-full" onClick={() => setPicking(true)}>{recent.length ? "Buscar a otra persona" : "¿Para quién es?"}</button>
          <button className="btn-ghost w-full border border-slate-200" disabled={savingWish || isLoading} onClick={toWishes}>🧞 Es para mí: a Mis deseos</button>
        </div>
      )}
      {picking && <ContactPicker title="¿Para quién es la idea? (o ciérralo si es para ti)" onClose={() => setPicking(false)} onPick={(c) => choose(c)} />}
    </div>
  );
}
