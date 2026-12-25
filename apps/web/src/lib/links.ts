import type { EmailApp, LabeledValue, MessagingApp } from "@agendario/shared";
import { isIOS } from "./platform";

const isAndroid = () => /Android/i.test(navigator.userAgent);

const whatsappIntent = (pkg: string, query: string) => `intent://send/?${query}#Intent;scheme=whatsapp;package=${pkg};end`;

/** Número en formato internacional sin «+» (p. ej. 34600111222). */
export function intlDigits(raw: string, countryCode: string) {
  const t = raw.trim().replace(/[^\d+]/g, "");
  if (t.startsWith("+")) return t.slice(1);
  if (t.startsWith("00")) return t.slice(2);
  return countryCode + t.replace(/^0+/, "");
}

export const telLink = (raw: string) => `tel:${raw.replace(/[^\d+*#]/g, "")}`;

export function messageLink(app: MessagingApp, raw: string, countryCode: string) {
  const d = intlDigits(raw, countryCode);
  switch (app) {
    // En Android se abre la app elegida y no la que decida el sistema (si están WhatsApp y WhatsApp Business)
    case "whatsapp":
      return isAndroid() ? whatsappIntent("com.whatsapp", `phone=${d}`) : `https://wa.me/${d}`;
    case "whatsapp_business":
      return isAndroid() ? whatsappIntent("com.whatsapp.w4b", `phone=${d}`) : `https://wa.me/${d}`;
    case "telegram":
      return isAndroid() ? `tg://resolve?phone=${d}` : `https://t.me/+${d}`;
    case "signal":
      return `https://signal.me/#p/+${d}`;
    case "sms":
      return `sms:+${d}`;
  }
}

/** ¿Parece un móvil? (por la etiqueta o, en España, por empezar por 6 o 7) */
export function isMobileLike(p: LabeledValue) {
  if (/m[oó]vil|mobile|cell|celular|whats/i.test(p.label)) return true;
  const d = p.value.replace(/\D/g, "").replace(/^(0034|34)(?=\d{9}$)/, "");
  return /^[67]\d{8}$/.test(d);
}

export const isWebLink = (href: string) => href.startsWith("http");

/** Enlace para escribir un correo con la app elegida en Ajustes. */
export function emailLink(app: EmailApp | undefined, to: string) {
  const e = encodeURIComponent(to);
  switch (app) {
    case "gmail":
      return `https://mail.google.com/mail/?view=cm&fs=1&to=${e}`;
    case "outlook":
      return `https://outlook.live.com/mail/0/deeplink/compose?to=${e}`;
    case "fastmail":
      return `https://app.fastmail.com/mail/compose?to=${e}`;
    case "proton":
      return `https://mail.proton.me/u/0/inbox#compose?to=${e}`;
    default:
      return `mailto:${to}`;
  }
}

/**
 * Enlace para mandar un texto ya escrito por una app de mensajería.
 * `destino` es un teléfono (opcional): sin él, la app deja elegir el contacto.
 * Signal no admite texto por enlace: devuelve null (se copia el mensaje y se abre la app).
 */
export function shareLink(app: MessagingApp, text: string, destino: string | undefined, countryCode: string): string | null {
  const t = encodeURIComponent(text);
  const d = destino ? intlDigits(destino, countryCode) : "";
  switch (app) {
    case "whatsapp":
    case "whatsapp_business": {
      const query = `${d ? `phone=${d}&` : ""}text=${t}`;
      return isAndroid() ? whatsappIntent(app === "whatsapp" ? "com.whatsapp" : "com.whatsapp.w4b", query) : `https://wa.me/${d}?text=${t}`;
    }
    case "telegram": {
      // Con teléfono: el chat de esa persona con el mensaje escrito. Sin él, Telegram deja elegir el chat
      if (isAndroid() && d) return `tg://resolve?phone=${d}&text=${t}`;
      if (!isAndroid() && d) return `https://t.me/+${d}?text=${t}`;
      const link = text.match(/https?:\/\/\S+/)?.[0] ?? "";
      const q = `url=${encodeURIComponent(link || " ")}&text=${encodeURIComponent(text.replace(link, "").trim())}`;
      return isAndroid() ? `tg://msg_url?${q}` : `https://t.me/share/url?${q}`;
    }
    case "sms":
      return `sms:${d ? "+" + d : ""}${isIOS ? "?&" : "?"}body=${t}`;
    case "signal":
      return null;
  }
}

/** Correo con asunto y cuerpo (sistema o la app elegida). */
export function emailShareLink(app: EmailApp | undefined, to: string, subject: string, body: string) {
  const e = encodeURIComponent(to), s = encodeURIComponent(subject), b = encodeURIComponent(body);
  switch (app) {
    case "gmail": return `https://mail.google.com/mail/?view=cm&fs=1&to=${e}&su=${s}&body=${b}`;
    case "outlook": return `https://outlook.live.com/mail/0/deeplink/compose?to=${e}&subject=${s}&body=${b}`;
    case "fastmail": return `https://app.fastmail.com/mail/compose?to=${e}&subject=${s}&body=${b}`;
    case "proton": return `https://mail.proton.me/u/0/inbox#compose?to=${e}&subject=${s}&body=${b}`;
    default: return `mailto:${to}?subject=${s}&body=${b}`;
  }
}
