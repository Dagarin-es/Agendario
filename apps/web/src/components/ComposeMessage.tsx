import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { messagingAppLabels, type ContactDetail, type Interaction, type InteractionInput } from "@agendario/shared";
import { api } from "../lib/api";
import { emailShareLink, messageLink, shareLink } from "../lib/links";
import { openMailNative } from "../lib/installed";
import { nativeApi } from "../lib/native";
import { isApp } from "../lib/platform";
import { showToast } from "../lib/toast";
import { Modal, useAlert } from "./Dialogs";
import { Icon } from "./Icon";
import { Select } from "./Select";
import { resolveDefaults, useUserPrefs } from "./QuickActions";

type Channel = "chat" | "email";

/**
 * Escribir un mensaje desde Agendario (3.2.0): se escribe el texto aquí y se abre WhatsApp (o la app de mensajería elegida
 * para el contacto) o la app de correo con el texto ya puesto. Ninguna de las dos deja enviar sola: tú pulsas Enviar allí y,
 * al volver, Agendario pregunta «¿Lo has enviado?» y, si sí, lo guarda en la línea de tiempo del contacto con el texto.
 */
export function ComposeMessageDialog({ c, onClose, onSaved }: { c: ContactDetail; onClose: () => void; onSaved?: () => void }) {
  const { data: user } = useUserPrefs();
  const showAlert = useAlert();
  const qc = useQueryClient();
  const d = resolveDefaults(c, c.prefs, user);
  const cc = user?.countryCode ?? "34";
  const hasChat = c.phones.length > 0;
  const hasMail = c.emails.length > 0;
  const [channel, setChannel] = useState<Channel>(hasChat ? "chat" : "email");
  const [phoneId, setPhoneId] = useState<string>(d.messagePhone?.id ?? d.messagePhone?.value ?? "");
  const [mailId, setMailId] = useState<string>(d.email?.id ?? d.email?.value ?? "");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  // Tras abrir la otra app se pregunta si se envió
  const [asked, setAsked] = useState(false);

  const phone = useMemo(() => c.phones.find((p) => (p.id ?? p.value) === phoneId) ?? d.messagePhone, [c.phones, phoneId, d.messagePhone]);
  const mail = useMemo(() => c.emails.find((p) => (p.id ?? p.value) === mailId) ?? d.email, [c.emails, mailId, d.email]);
  const appName = messagingAppLabels[d.app];
  const canSend = text.trim().length > 0 && (channel === "chat" ? !!phone : !!mail);

  const openOther = async () => {
    if (!canSend) return;
    if (channel === "chat" && phone) {
      const link = shareLink(d.app, text, phone.value, cc);
      if (link) {
        if (isApp) window.location.href = link; // WhatsApp y Telegram: el propio Agendario Android los abre con su paquete
        else window.open(link, "_blank", "noreferrer");
      } else {
        // Signal no admite texto por enlace: se copia y se abre el chat
        try { await navigator.clipboard.writeText(text); } catch { await nativeApi.copyText?.(text).catch(() => undefined); }
        showToast("Mensaje copiado: pégalo en el chat");
        const open = messageLink(d.app, phone.value, cc);
        if (isApp) window.location.href = open; else window.open(open, "_blank", "noreferrer");
      }
    } else if (channel === "email" && mail) {
      if (isApp) await openMailNative(mail.value, user?.emailApp, { subject, body: text });
      else window.open(emailShareLink(user?.emailApp, mail.value, subject, text), "_blank", "noreferrer");
    }
    setAsked(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const body: Partial<InteractionInput> = {
        kind: "message",
        occurredAt: new Date().toISOString(),
        durationMin: null,
        channel: channel === "chat" ? appName : "Correo",
        notes: channel === "email" && subject.trim() ? `Asunto: ${subject.trim()}\n\n${text.trim()}` : text.trim(),
      };
      return api.post<Interaction>(`/contacts/${c.id}/interactions`, body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["contact", c.id] });
      showToast("Guardado en la ficha");
      onSaved?.();
      onClose();
    },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });

  const tab = (v: Channel, label: string, icon: "chat" | "mail", ok: boolean) => (
    <button type="button" disabled={!ok} aria-pressed={channel === v} onClick={() => { setChannel(v); setAsked(false); }}
      className={`glass glass-btn gb flex-1 justify-center ${channel === v ? "gb-primary" : ""} ${ok ? "" : "opacity-40"}`}><Icon name={icon} size={16} /> {label}</button>
  );

  return (
    <Modal title={`Escribir a ${c.displayName}`} size="md" onClose={onClose}
      footer={asked ? undefined : (
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button type="button" className="glass glass-btn gb gb-primary" disabled={!canSend} onClick={() => void openOther()}>
            {channel === "chat" ? `Abrir ${appName}` : "Abrir el correo"}
          </button>
        </div>
      )}>
      <div className="space-y-3 p-4">
        {asked ? (
          <div className="space-y-3">
            <p className="text-[15px] font-semibold">¿Lo has enviado?</p>
            <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{channel === "email" && subject.trim() ? `Asunto: ${subject.trim()}\n\n` : ""}{text.trim()}</p>
            <p className="text-sm text-slate-500">Si lo enviaste, se guarda en la línea de tiempo de {c.displayName} con este texto.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="glass glass-btn gb" onClick={() => setAsked(false)}>No, volver</button>
              <button type="button" className="glass glass-btn gb" onClick={onClose}>No guardar</button>
              <button type="button" className="glass glass-btn gb gb-primary" disabled={save.isPending} onClick={() => save.mutate()}>Sí, guardarlo</button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex gap-2">{tab("chat", appName, "chat", hasChat)}{tab("email", "Correo", "mail", hasMail)}</div>
            {channel === "chat" && c.phones.length > 1 && (
              <Select className="input" value={phone ? (phone.id ?? phone.value) : ""} onChange={(e) => setPhoneId(e.target.value)} aria-label="Teléfono">
                {c.phones.map((p) => <option key={p.id ?? p.value} value={p.id ?? p.value}>{p.value}{p.label ? ` · ${p.label}` : ""}</option>)}
              </Select>
            )}
            {channel === "email" && (
              <>
                {c.emails.length > 1 && (
                  <Select className="input" value={mail ? (mail.id ?? mail.value) : ""} onChange={(e) => setMailId(e.target.value)} aria-label="Correo">
                    {c.emails.map((p) => <option key={p.id ?? p.value} value={p.id ?? p.value}>{p.value}{p.label ? ` · ${p.label}` : ""}</option>)}
                  </Select>
                )}
                <input className="input" placeholder="Asunto" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Asunto" />
              </>
            )}
            <textarea className="input min-h-40" placeholder="Escribe el mensaje…" autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label="Mensaje" />
            <p className="text-xs text-slate-500">{channel === "chat" ? `Se abrirá ${appName} con el texto ya escrito; pulsa Enviar allí.` : "Se abrirá tu app de correo con el texto ya escrito; pulsa Enviar allí."} Después, Agendario te preguntará si lo enviaste para guardarlo.</p>
          </>
        )}
      </div>
    </Modal>
  );
}
