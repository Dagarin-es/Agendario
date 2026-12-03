import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { isAmazonUrl, parsePrice, type LinkPreview } from "@agendario/shared";
import { ContactPicker } from "../components/ContactPicker";
import { Avatar } from "../components/Avatar";
import { QuickIdeaForm } from "../components/Gifts";
import { api, apiUrl } from "../lib/api";
import { parseListLink, useWishes } from "../components/Wishes";
import { useAlert } from "../components/Dialogs";
import { leaveShare } from "../lib/leaveShare";
import { nativeApi } from "../lib/native";
import { isApp } from "../lib/platform";

type Preview = LinkPreview & { fromPhone?: boolean };

/** Vista previa del enlace. En la app, Amazon se lee además desde el móvil (al servidor suele bloquearlo). */
async function readLink(url: string): Promise<Preview> {
  const phone = isApp && isAmazonUrl(url) ? nativeApi.readProduct?.(url).catch(() => null) : null;
  const server = api.get<LinkPreview>(`/link-preview?url=${encodeURIComponent(url)}`).catch((e) => { if (!phone) throw e; return null; });
  const [s, p] = await Promise.all([server, phone]);
  const out: Preview = s ?? { url, title: null, image: null };
  if (!p) return out;
  const price = parsePrice(p.price);
  return { ...out, title: p.title || out.title, image: p.image || out.image, priceCents: price ?? out.priceCents, fromPhone: !!p.image };
}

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
  const [picking, setPicking] = useState(false);
  const choose = (c: Recent) => { pushRecent({ id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto }); setContact(c); setPicking(false); };
  const showAlert = useAlert();
  const [savingWish, setSavingWish] = useState(false);
  const [unassigned, setUnassigned] = useState(false);
  const [listIds, setListIds] = useState<string[]>([]);
  const myLists = (useWishes().data?.lists ?? []).filter((l) => l.status === "active" && !l.includeAll);
  const toWishes = async () => {
    setSavingWish(true);
    try {
      const wish = await api.post<{ id: string }>("/wishes", { title: (preview?.title || sharedTitle || url || "Deseo").slice(0, 200), url: url || null, priceCents: preview?.priceCents ?? null, listIds });
      if (preview?.fromPhone && preview.image) await api.put(`/wishes/${wish.id}/image`, { url: preview.image }).catch(() => undefined);
      leaveShare(nav, "/gifts?vista=deseos", "Guardado en Mis deseos");
    } catch (e) {
      setSavingWish(false);
      void showAlert("No se ha podido guardar", (e as Error).message);
    }
  };
  const { data: preview, isLoading } = useQuery({
    queryKey: ["link-preview", url],
    enabled: !!url,
    queryFn: () => readLink(url),
    staleTime: Infinity,
  });
  const title = (preview?.title || sharedTitle).slice(0, 200);
  // La foto se pide a nuestro servidor (la política de seguridad no deja cargarla directamente de la tienda)
  const [imgFailed, setImgFailed] = useState(false);
  const imgSrc = preview?.image ? apiUrl(`/link-preview/image?url=${encodeURIComponent(preview.image)}`) : null;
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-xl font-semibold">🎁 Añadir idea de regalo</h1>
      <div className="card flex items-center gap-3">
        {imgSrc && !imgFailed ? <img src={imgSrc} alt="" onError={() => setImgFailed(true)} className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl" aria-hidden="true">🎁</span>}
        <div className="min-w-0">
          <p className="truncate font-medium">{isLoading ? "Leyendo la página…" : title || "Sin título"}</p>
          <p className="truncate text-xs text-slate-500">{url || "No había ningún enlace en lo compartido"}</p>
          {preview?.priceCents != null && <p className="text-sm font-semibold text-slate-700">{(preview.priceCents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" })}</p>}
        </div>
      </div>
      {!!url && !isLoading && (!preview?.image || imgFailed) && <p className="text-xs text-amber-700">No se ha podido leer la foto de esa página: puedes elegirla a mano al guardar.</p>}
      {unassigned && !contact ? (
        <div className="card space-y-3">
          <p className="text-sm">Idea <strong>sin asignar</strong> · <button className="text-indigo-700 hover:underline" onClick={() => setUnassigned(false)}>cambiar</button></p>
          {!isLoading && <QuickIdeaForm share contactId={null} initial={{ title, url, priceCents: preview?.priceCents ?? null, imageUrl: preview?.fromPhone ? preview.image : null }} onCancel={() => leaveShare(nav, "/gifts")} onDone={() => leaveShare(nav, "/gifts?vista=ideas", "Idea guardada")} />}
        </div>
      ) : contact ? (
        <div className="card space-y-3">
          <p className="text-sm">Para <strong>{contact.displayName}</strong> · <button className="text-indigo-700 hover:underline" onClick={() => setPicking(true)}>cambiar</button></p>
          {!isLoading && (
            <QuickIdeaForm key={contact.id} share contactId={contact.id} initial={{ title, url, priceCents: preview?.priceCents ?? null, imageUrl: preview?.fromPhone ? preview.image : null }} onCancel={() => leaveShare(nav, "/gifts")} onDone={() => leaveShare(nav, `/contacts/${contact.id}`, "Guardado")} />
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
          <button className="btn-ghost w-full border border-slate-200" onClick={() => setUnassigned(true)}>💡 Sin asignar: la apunto como idea</button>
        </div>
      )}
      <div className="card space-y-2">
        <p className="text-sm font-semibold text-slate-700">🧞 Es para mí</p>
        {myLists.length > 0 && (
          <>
            <p className="text-xs text-slate-500">Se guarda en Mis deseos. Si quieres, ponlo también en alguna de tus listas:</p>
            <div className="flex flex-wrap gap-2">
              {myLists.map((l) => {
                const on = listIds.includes(l.id);
                return (
                  <button key={l.id} type="button" aria-pressed={on} onClick={() => setListIds(on ? listIds.filter((x) => x !== l.id) : [...listIds, l.id])}
                    className={`rounded-full border px-3 py-1 text-sm font-medium ${on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200"}`}>{on ? "✓ " : ""}{l.emoji} {l.title}</button>
                );
              })}
            </div>
          </>
        )}
        <button className="btn-ghost w-full border border-slate-200" disabled={savingWish || isLoading} onClick={toWishes}>
          {listIds.length ? `Guardar en Mis deseos y en ${listIds.length === 1 ? "la lista" : `${listIds.length} listas`}` : "Guardar en Mis deseos"}
        </button>
      </div>
      {picking && <ContactPicker title="¿Para quién es la idea? (o ciérralo si es para ti)" onClose={() => setPicking(false)} onPick={(c) => choose(c)} />}
    </div>
  );
}
