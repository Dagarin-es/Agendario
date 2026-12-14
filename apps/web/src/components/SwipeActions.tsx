import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { messagingAppLabels, messagingApps, type ContactDetail, type ContactSummary, type LabeledValue, type MessagingApp } from "@agendario/shared";
import { api } from "../lib/api";
import { useInstalledFilter } from "../lib/installed";
import { emailLink, isMobileLike, messageLink, telLink } from "../lib/links";
import { isApp } from "../lib/platform";
import { Modal } from "./Dialogs";
import { Icon } from "./Icon";
import { resolveDefaults, useUserPrefs } from "./QuickActions";
import { openMailNative } from "../lib/installed";

type Mode = "call" | "write";
type Pending = { mode: Mode; name: string; contact: ContactDetail };

/** Apps que abren un chat (no una llamada): se avisa de que la llamada la pulsa la persona. */
const chatOnly: MessagingApp[] = ["whatsapp", "whatsapp_business", "telegram", "signal"];

const open = (href: string) => { window.location.href = href; };

/**
 * Deslizar en la lista: izquierda = llamar, derecha = escribir.
 * Con un solo teléfono (o correo) actúa directamente; con varias opciones enseña una hoja con todo a mano.
 */
export function useContactSwipe() {
  const qc = useQueryClient();
  const { data: user } = useUserPrefs();
  const cc = user?.countryCode ?? "34";
  const [sheet, setSheet] = useState<Pending | null>(null);
  const [undo, setUndo] = useState<{ text: string; cancel: () => void } | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const load = useCallback(
    (id: string) => qc.fetchQuery({ queryKey: ["contact", id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`), staleTime: 60_000 }),
    [qc],
  );
  /** Al empezar a deslizar: se va leyendo el contacto para que, al soltar, ya esté */
  const prefetch = useCallback((id: string) => { void load(id).catch(() => undefined); }, [load]);

  // «Llamando a…» con «Deshacer» un par de segundos antes de marcar
  const later = (text: string, go: () => void) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setUndo(null); go(); }, 2000);
    setUndo({ text, cancel: () => { window.clearTimeout(timer.current); setUndo(null); } });
  };

  const run = useCallback(async (c: ContactSummary, mode: Mode) => {
    let d: ContactDetail;
    try { d = await load(c.id); } catch { return; }
    const def = resolveDefaults(d, d.prefs, user);
    const phones = d.phones, emails = d.emails;
    if (mode === "call") {
      if (phones.length === 1) return later(`Llamando a ${c.displayName}…`, () => open(telLink(phones[0]!.value)));
      return setSheet({ mode, name: c.displayName, contact: d });
    }
    // Escribir: con un solo teléfono, directo con la app general; sin teléfonos, por correo
    if (phones.length === 1 && !emails.length) return open(messageLink(def.app, phones[0]!.value, cc));
    if (!phones.length && emails.length === 1) return void (isApp ? openMailNative(emails[0]!.value, user?.emailApp) : open(emailLink(user?.emailApp, emails[0]!.value)));
    if (phones.length === 1 && emails.length === 0) return;
    return setSheet({ mode, name: c.displayName, contact: d });
  }, [load, user, cc]); // eslint-disable-line react-hooks/exhaustive-deps

  const node = (
    <>
      {sheet && <SwipeSheet p={sheet} onClose={() => setSheet(null)} />}
      {undo && (
        <div className="fixed inset-x-0 bottom-[calc(96px+var(--sab,0px))] z-40 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-full bg-slate-900/90 py-2 pl-4 pr-2 text-sm text-white shadow-lg" role="status">
            <span>{undo.text}</span>
            <button className="rounded-full px-3 py-1 font-semibold text-indigo-200" onClick={undo.cancel}>Deshacer</button>
          </div>
        </div>
      )}
    </>
  );
  return { prefetch, call: (c: ContactSummary) => void run(c, "call"), write: (c: ContactSummary) => void run(c, "write"), node };
}

function SwipeSheet({ p, onClose }: { p: Pending; onClose: () => void }) {
  const { data: user } = useUserPrefs();
  const cc = user?.countryCode ?? "34";
  const onlyInstalled = useInstalledFilter();
  const c = p.contact;
  const def = resolveDefaults(c, c.prefs, user);
  const defPhone = p.mode === "call" ? def.callPhone : def.messagePhone;
  // El predeterminado primero; después los móviles
  const phones = [...c.phones].sort((a, b) => Number(b === defPhone) - Number(a === defPhone) || Number(isMobileLike(b)) - Number(isMobileLike(a)));
  const apps = onlyInstalled(messagingApps, def.app);
  const ordered = [def.app, ...apps.filter((a) => a !== def.app)] as MessagingApp[];
  const go = (href: string) => () => { onClose(); open(href); };
  const btn = "flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-slate-200 px-3 py-2 text-[15px] font-medium active:bg-indigo-50";
  const primary = "flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-indigo-700 px-3 py-2 text-[15px] font-semibold text-white active:bg-indigo-800";
  const phoneBlock = (ph: LabeledValue) => (
    <section key={ph.id ?? ph.value} className="space-y-2 rounded-2xl border border-slate-200 p-3">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-lg font-semibold tabular-nums">{ph.value}</span>
        {ph.label && <span className="text-sm text-slate-500">{ph.label}</span>}
        {ph === defPhone && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">★ por defecto</span>}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {p.mode === "call" ? (
          <>
            <button className={`${primary} col-span-2`} onClick={go(telLink(ph.value))}><Icon name="phone" size={20} /> Llamar</button>
            {ordered.filter((a) => chatOnly.includes(a)).map((a) => (
              <button key={a} className={btn} onClick={go(messageLink(a, ph.value, cc))}><Icon name="chat" size={18} /> {messagingAppLabels[a]}</button>
            ))}
          </>
        ) : (
          ordered.map((a, i) => (
            <button key={a} className={i === 0 ? `${primary}` : btn} onClick={go(messageLink(a, ph.value, cc))}><Icon name="chat" size={18} /> {messagingAppLabels[a]}</button>
          ))
        )}
      </div>
    </section>
  );
  return (
    <Modal title={p.mode === "call" ? `📞 Llamar a ${p.name}` : `💬 Escribir a ${p.name}`} onClose={onClose}>
      <div className="max-h-[75dvh] space-y-3 overflow-y-auto p-4">
        {!c.phones.length && (p.mode === "call" || !c.emails.length) && (
          <div className="space-y-3 text-center">
            <p className="text-slate-600">Sin teléfono</p>
            <Link to={`/contacts/${c.id}/edit`} onClick={onClose} className="btn-primary inline-flex">Añadir un teléfono</Link>
          </div>
        )}
        {phones.map(phoneBlock)}
        {p.mode === "call" && phones.length > 0 && (
          <p className="text-xs text-slate-500">WhatsApp, Telegram y Signal solo abren el chat con ese número: la llamada la pulsas tú dentro de la app.</p>
        )}
        {p.mode === "write" && c.emails.length > 0 && (
          <section className="space-y-2">
            <p className="text-sm font-semibold text-slate-600">Por correo</p>
            {c.emails.map((e) => (
              <button key={e.id ?? e.value} className={`${btn} w-full justify-start`} onClick={() => { onClose(); if (isApp) void openMailNative(e.value, user?.emailApp); else open(emailLink(user?.emailApp, e.value)); }}>
                <Icon name="mail" size={18} /> <span className="min-w-0 truncate">{e.value}</span>{e.label && <span className="text-sm text-slate-500">{e.label}</span>}
              </button>
            ))}
          </section>
        )}
      </div>
    </Modal>
  );
}
