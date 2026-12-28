import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { messagingAppLabels, type ContactDetail, type ContactSummary, type InteractionInput } from "@agendario/shared";
import { api } from "../lib/api";
import { messageLink, shareLink } from "../lib/links";
import { nativeApi } from "../lib/native";
import { isApp } from "../lib/platform";
import { showToast } from "../lib/toast";
import { Modal, useAlert } from "./Dialogs";
import { resolveDefaults, useUserPrefs } from "./QuickActions";

/**
 * Escribir a toda una etiqueta: el mensaje se escribe una vez y se abre el chat de cada persona con el texto
 * puesto, de una en una. Enviar lo pulsa siempre quien usa la app: no hay envíos automáticos ni listas de difusión.
 */
export function TagMessageDialog({ tagId, tagName, onClose }: { tagId: string; tagName: string; onClose: () => void }) {
  const { data: user } = useUserPrefs();
  const showAlert = useAlert();
  const { data: contacts } = useQuery({ queryKey: ["contacts", "", tagId], queryFn: () => api.get<ContactSummary[]>(`/contacts?tag=${tagId}`) });
  const [text, setText] = useState("");
  const [listo, setListo] = useState(false);
  const [abiertos, setAbiertos] = useState<Record<string, "abierto" | "guardado">>({});
  const app = user?.messagingApp ?? "whatsapp";
  const conTelefono = (contacts ?? []).filter((c) => c.phone);
  const sinTelefono = (contacts ?? []).length - conTelefono.length;
  const hechos = conTelefono.filter((c) => abiertos[c.id]).length;

  const mensajeDe = (nombre: string) => text.trim().replaceAll("{nombre}", nombre.trim().split(/\s+/)[0] ?? "");

  const abrir = async (c: ContactSummary) => {
    try {
      const d = await api.get<ContactDetail>(`/contacts/${c.id}`);
      const def = resolveDefaults(d, d.prefs, user);
      const tel = def.messagePhone?.value ?? c.phone!;
      const cc = user?.countryCode ?? "34";
      const msg = mensajeDe(d.givenName || d.displayName);
      let link = shareLink(def.app, msg, tel, cc);
      if (!link) {
        // Signal no admite texto por enlace: se copia y se abre el chat
        try { await navigator.clipboard.writeText(msg); } catch { await nativeApi.copyText?.(msg).catch(() => undefined); }
        showToast("Mensaje copiado: pégalo en el chat");
        link = messageLink(def.app, tel, cc);
      }
      if (isApp) window.location.href = link;
      else window.open(link, "_blank", "noreferrer");
      setAbiertos((a) => ({ ...a, [c.id]: a[c.id] ?? "abierto" }));
    } catch (e) {
      void showAlert("No se ha podido abrir", (e as Error).message);
    }
  };

  const guardar = async (c: ContactSummary) => {
    const body: Partial<InteractionInput> = { kind: "message", occurredAt: new Date().toISOString(), durationMin: null, channel: messagingAppLabels[app], notes: mensajeDe(c.displayName) };
    try {
      await api.post(`/contacts/${c.id}/interactions`, body);
      setAbiertos((a) => ({ ...a, [c.id]: "guardado" }));
    } catch (e) {
      void showAlert("No se ha podido guardar", (e as Error).message);
    }
  };

  return (
    <Modal title={`Escribir a «${tagName}»`} size="md" onClose={onClose}
      footer={listo ? (
        <div className="flex w-full items-center justify-between gap-2">
          <button type="button" className="glass glass-btn gb" onClick={() => setListo(false)}>Cambiar el texto</button>
          <button type="button" className="glass glass-btn gb gb-primary" onClick={onClose}>Terminar</button>
        </div>
      ) : (
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button type="button" className="glass glass-btn gb gb-primary" disabled={!text.trim() || !conTelefono.length} onClick={() => setListo(true)}>Continuar ({conTelefono.length})</button>
        </div>
      )}>
      <div className="space-y-3 p-4">
        {!listo ? (
          <>
            <textarea className="input min-h-40" placeholder="Escribe el mensaje…" autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label="Mensaje" />
            <button type="button" className="glass glass-btn gb" onClick={() => setText((t) => `${t}{nombre}`)}>＋ Poner el nombre de cada uno</button>
            <p className="text-xs text-slate-500">Donde ponga {"{nombre}"} irá el nombre de cada persona. Se abrirá su chat con el texto ya escrito y tú pulsas Enviar, una a una.</p>
            {contacts && !conTelefono.length && <p className="text-sm text-amber-800">Nadie de esta etiqueta tiene teléfono.</p>}
          </>
        ) : (
          <>
            <p className="text-sm font-semibold" role="status">{hechos} de {conTelefono.length} abiertos</p>
            <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{text.trim()}</p>
            <ul className="divide-y divide-slate-100">
              {conTelefono.map((c) => (
                <li key={c.id} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{c.displayName}</span>
                    <span className="block truncate text-xs text-slate-500">{abiertos[c.id] === "guardado" ? "✓ Guardado en su ficha" : abiertos[c.id] ? "✓ Abierto" : c.phone}</span>
                  </span>
                  {abiertos[c.id] === "abierto" && <button type="button" className="glass glass-btn gb shrink-0" onClick={() => void guardar(c)}>Guardar en ficha</button>}
                  <button type="button" className={`glass glass-btn gb shrink-0 ${abiertos[c.id] ? "" : "gb-primary"}`} onClick={() => void abrir(c)}>{abiertos[c.id] ? "Otra vez" : "Abrir"}</button>
                </li>
              ))}
            </ul>
          </>
        )}
        {sinTelefono > 0 && <p className="text-xs text-slate-500">{sinTelefono} sin teléfono: no salen en la lista.</p>}
      </div>
    </Modal>
  );
}
