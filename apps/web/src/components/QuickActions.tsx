import { capLabel } from "../lib/text";
import { keepInView } from "../lib/keepInView";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  messagingAppLabels,
  messagingApps,
  type ContactDetail,
  type ContactPrefs,
  type LabeledValue,
  type UserPrefs,
} from "@agendario/shared";
import { api } from "../lib/api";
import { openMailNative, useInstalledFilter, useMailApps } from "../lib/installed";
import { isApp } from "../lib/platform";
import { isMobileLike, isWebLink, messageLink, telLink, emailLink } from "../lib/links";
import { followLink, openMenu, type MenuBlock } from "../lib/nativeDialogs";
import { Icon } from "./Icon";

/** Lo único que se usa del toque: anular el enlace (también se llama desde los menús de Apple, donde no hay toque). */
type Tap = Pick<React.MouseEvent, "preventDefault">;

/** Usa un enlace elegido en un menú igual que si se tocara: `onUse` puede anularlo. */
function use(href: string, onUse?: (e: Tap) => void) {
  let stop = false;
  onUse?.({ preventDefault: () => { stop = true; } });
  if (!stop) followLink(href);
}

/** Menú de Apple: usar un dato y, si hay varios, cuál queda por defecto (la ☆ de la web). */
const dataMenu = (title: string, list: LabeledValue[], current: LabeledValue, href: (v: string) => string, onDefault: (id: string | null) => void, onUse?: (v: string) => (e: Tap) => void): MenuBlock[] => [
  { title, items: list.map((x) => ({ title: x.value, ...(x.label ? { subtitle: capLabel(x.label) } : {}), onSelect: () => use(href(x.value), onUse?.(x.value)) })) },
  ...(list.length > 1 ? [{ items: [{ title: "Usar siempre", symbol: "star", items: list.map((x) => ({ title: x.value, checked: x === current, onSelect: () => onDefault(x.id ?? null) })) }] }] : []),
];

/** Enlace para escribir a una dirección con la app de correo elegida en Ajustes. */
export function useEmailHref() {
  const { data } = useUserPrefs();
  // En la app, mailto: abre la app de correo del teléfono (no la web en el navegador)
  return (to: string) => (isApp ? `mailto:${to}` : emailLink(data?.emailApp, to));
}

export function useUserPrefs() {
  return useQuery({ queryKey: ["prefs"], queryFn: () => api.get<UserPrefs>("/prefs"), staleTime: 5 * 60_000 });
}

const byId = (list: LabeledValue[], id: string | null) => (id ? list.find((x) => x.id === id) : undefined);

/** Qué teléfono, email y app se usan por defecto con este contacto. */
export function resolveDefaults(c: ContactDetail, prefs: ContactPrefs, user?: UserPrefs) {
  return {
    callPhone: byId(c.phones, prefs.callPhoneId) ?? c.phones[0],
    messagePhone: byId(c.phones, prefs.messagePhoneId) ?? c.phones.find(isMobileLike) ?? c.phones[0],
    email: byId(c.emails, prefs.emailId) ?? c.emails[0],
    app: prefs.messagingApp ?? user?.messagingApp ?? "whatsapp",
    appIsCustom: !!prefs.messagingApp,
  };
}

/** Un recuadro de acción: tocarlo usa el dato por defecto; la flechita de la esquina deja elegir otro. */
function Split({ href, label, icon, children, onMain, disabled, menu }: { menu: () => MenuBlock[]; href: string; label: ReactNode; icon: ReactNode; children: ReactNode; onMain?: (e: React.MouseEvent) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  if (disabled) return null;
  return (
    <span className={`ficha-tile-wrap ${open ? "z-20" : ""}`}>
      <a href={href} {...(isWebLink(href) ? { target: "_blank", rel: "noreferrer" } : {})} onClick={onMain} className="ficha-tile glass glass-btn">
        <span aria-hidden="true" className="ficha-tile-icon">{icon}</span>
        <span className="max-w-full truncate px-1">{label}</span>
      </a>
      <button type="button" className="ficha-tile-more" onClick={(e) => openMenu(e.currentTarget, menu(), () => setOpen(!open))} aria-label={`Más opciones: ${typeof label === "string" ? label : ""}`} aria-expanded={open}>
        <svg viewBox="0 0 20 20" className="h-4.5 w-4.5" fill="currentColor" aria-hidden="true"><path d="M5.2 7.2a.75.75 0 0 1 1.06 0L10 10.94l3.74-3.74a.75.75 0 1 1 1.06 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0L5.2 8.26a.75.75 0 0 1 0-1.06Z" /></svg>
      </button>
      {open && <span className="fixed inset-0 z-10" onClick={() => setOpen(false)} />}
      {open && (
        <span ref={keepInView} className="absolute left-0 top-full z-20 mt-1 block w-72 max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl menu-glass py-1 text-left text-sm text-slate-700" onClick={() => setOpen(false)}>
          {children}
        </span>
      )}
    </span>
  );
}

const menuTitle = "block px-4 pb-1 pt-2 text-[11px] font-semibold uppercase text-slate-400";

/** Fila del menú: el dato (pulsar = usarlo) y una estrella para dejarlo por defecto. */
function ItemRow({ href, item, isDefault, onDefault, onUse }: { href: string; item: LabeledValue; isDefault: boolean; onDefault: () => void; onUse?: (e: React.MouseEvent) => void }) {
  return (
    <span className="flex items-center hover:bg-slate-50">
      <a href={href} {...(isWebLink(href) ? { target: "_blank", rel: "noreferrer" } : {})} onClick={onUse} className="min-w-0 flex-1 px-4 py-2">
        <span className="block truncate">{item.value}</span>
        {item.label && <span className="block text-xs text-slate-400">{capLabel(item.label)}</span>}
      </a>
      <button
        type="button"
        className={`px-3 py-2 text-lg ${isDefault ? "text-amber-500" : "text-slate-300 hover:text-amber-500"}`}
        title={isDefault ? "Es el que se usa por defecto" : "Usar siempre este con este contacto"}
        aria-label={isDefault ? "Por defecto" : "Usar por defecto"}
        onClick={(e) => {
          e.stopPropagation();
          onDefault();
        }}
      >
        {isDefault ? "★" : "☆"}
      </button>
    </span>
  );
}

/** Llamar · Mensaje · Correo (y lo que se añada) con el dato y la app por defecto, cambiables por contacto. */
export function QuickActions({ c, onCall, extra }: { c: ContactDetail; onCall?: (phone: string, e: Tap) => void; extra?: ReactNode }) {
  const qc = useQueryClient();
  const { data: user } = useUserPrefs();
  const cc = user?.countryCode ?? "34";
  const d = resolveDefaults(c, c.prefs, user);
  const onlyInstalled = useInstalledFilter();
  const mailApps = useMailApps();
  // En la app de Android el correo siempre va a una app nativa (nunca a la web de Fastmail/Gmail en el navegador)
  const mailHref = (to: string) => (isApp ? `mailto:${to}` : emailLink(user?.emailApp, to));
  const mailNative = (to: string, app?: string) => (e: Tap) => {
    if (!isApp) return;
    e.preventDefault();
    void openMailNative(to, app ?? user?.emailApp);
  };
  const save = useMutation({
    mutationFn: (patch: Partial<ContactPrefs>) => api.put(`/contacts/${c.id}/prefs`, { ...c.prefs, ...patch }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["contact", c.id] }),
  });
  if (!c.phones.length && !c.emails.length && !extra) return null;

  return (
    <div className="ficha-tiles">
      {d.callPhone && (
        <Split href={telLink(d.callPhone.value)} icon={<Icon name="phone" />} label="Llamar"
          menu={() => dataMenu("Llamar a…", c.phones, d.callPhone!, telLink, (callPhoneId) => save.mutate({ callPhoneId }), (v) => (e) => onCall?.(v, e))}
          onMain={(e) => onCall?.(d.callPhone!.value, e)}>
          <span className={menuTitle}>Llamar a…</span>
          {c.phones.map((p) => (
            <ItemRow key={p.id ?? p.value} href={telLink(p.value)} item={p} isDefault={p === d.callPhone} onDefault={() => save.mutate({ callPhoneId: p.id ?? null })} onUse={(e) => onCall?.(p.value, e)} />
          ))}
        </Split>
      )}
      {d.messagePhone && (
        <Split href={messageLink(d.app, d.messagePhone.value, cc)} icon={<Icon name="chat" />} label={messagingAppLabels[d.app]}
          menu={() => [
            ...dataMenu(`Escribir por ${messagingAppLabels[d.app]} a…`, c.phones, d.messagePhone!, (v) => messageLink(d.app, v, cc), (messagePhoneId) => save.mutate({ messagePhoneId })),
            { title: "App para este contacto", items: onlyInstalled(messagingApps, d.app).map((app) => ({ title: messagingAppLabels[app], ...(app === user?.messagingApp ? { subtitle: "La general" } : {}), checked: d.app === app, onSelect: () => save.mutate({ messagingApp: app === user?.messagingApp ? null : app }) })) },
          ]}>
          <span className={menuTitle}>Escribir por {messagingAppLabels[d.app]} a…</span>
          {c.phones.map((p) => (
            <ItemRow key={p.id ?? p.value} href={messageLink(d.app, p.value, cc)} item={p} isDefault={p === d.messagePhone} onDefault={() => save.mutate({ messagePhoneId: p.id ?? null })} />
          ))}
          <span className={`${menuTitle} border-t border-slate-100`}>App para este contacto</span>
          {onlyInstalled(messagingApps, d.app).map((app) => (
            <button
              key={app}
              type="button"
              className="flex w-full items-center justify-between px-4 py-2 hover:bg-slate-50"
              onClick={() => save.mutate({ messagingApp: app === user?.messagingApp ? null : app })}
            >
              <span>{messagingAppLabels[app]}{app === user?.messagingApp && <span className="text-xs text-slate-400"> · la general</span>}</span>
              {d.app === app && <span className="text-indigo-700">✓</span>}
            </button>
          ))}
        </Split>
      )}
      {d.email && (
        <Split href={mailHref(d.email.value)} icon={<Icon name="mail" />} label="Correo"
          menu={() => dataMenu("Escribir a…", c.emails, d.email!, mailHref, (emailId) => save.mutate({ emailId }), mailNative)}
          onMain={mailNative(d.email.value)}>
          <span className={menuTitle}>Escribir a…</span>
          {c.emails.map((e) => (
            <ItemRow key={e.id ?? e.value} href={mailHref(e.value)} item={e} isDefault={e === d.email} onDefault={() => save.mutate({ emailId: e.id ?? null })} onUse={mailNative(e.value)} />
          ))}
          {isApp && mailApps.length > 0 && (
            <>
              <span className={`${menuTitle} border-t border-slate-100`}>Abrir con…</span>
              {mailApps.map((a) => (
                <a key={a.package} href={`mailto:${d.email!.value}`} onClick={mailNative(d.email!.value, a.package)} className="block px-4 py-2 hover:bg-slate-50">
                  {a.label}
                </a>
              ))}
            </>
          )}
        </Split>
      )}
      {extra}
    </div>
  );
}
