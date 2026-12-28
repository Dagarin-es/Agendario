/**
 * Correo de avisos (cada usuario el suyo). Se envía por SMTP: Fastmail y Gmail con su servidor de siempre y una
 * contraseña de aplicación, u «otro» servidor con los datos que ponga el usuario. El aviso llega al correo de su cuenta.
 */
import nodemailer from "nodemailer";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/index.js";
import { deleteSetting, getSetting, setSetting } from "./settings.js";

export type MailService = "fastmail" | "gmail" | "smtp";
export type MailConfig = {
  service: MailService;
  /** Usuario SMTP (en Fastmail y Gmail, el correo completo) */
  username: string;
  password: string;
  /** Solo con «smtp» */
  host?: string;
  port?: number;
  /** true = SSL directo (puerto 465); false = STARTTLS (587) */
  secure?: boolean;
  /** Dirección que aparece como remitente (por defecto, el usuario) */
  from?: string;
  /** Aviso tras fallos de clave del espacio privado */
  alertPrivate: boolean;
  lastError?: string | null;
  lastSentAt?: string | null;
};
export type MailStatus = Omit<MailConfig, "password"> & { configured: boolean; hasPassword: boolean; to: string };

const key = (userId: string) => `mail.${userId}`;
export const loadMail = (userId: string) => getSetting<MailConfig | null>(key(userId), null);
export const saveMail = (userId: string, cfg: MailConfig) => setSetting(key(userId), cfg);
export const forgetMail = (userId: string) => deleteSetting(key(userId));

export async function emailOf(userId: string): Promise<string | null> {
  const [u] = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, userId));
  return u?.email ?? null;
}

export async function statusOfMail(userId: string): Promise<MailStatus> {
  const c = await loadMail(userId);
  const to = (await emailOf(userId)) ?? "";
  if (!c) return { service: "fastmail", username: "", from: "", alertPrivate: true, configured: false, hasPassword: false, to };
  const { password, ...rest } = c;
  return { ...rest, configured: true, hasPassword: !!password, to };
}

function transportOf(c: MailConfig) {
  const base = c.service === "fastmail" ? { host: "smtp.fastmail.com", port: 465, secure: true }
    : c.service === "gmail" ? { host: "smtp.gmail.com", port: 465, secure: true }
    : { host: c.host ?? "", port: c.port ?? 587, secure: !!c.secure };
  return nodemailer.createTransport({
    ...base,
    auth: { user: c.username, pass: c.password },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
}

/** Mensaje de error entendible (sin datos del servidor de correo en bruto). */
export function mailErrorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/Invalid login|authentication|535|534|Username and Password/i.test(m)) return "El servicio de correo no ha aceptado el usuario o la contraseña. Usa una contraseña de aplicación.";
  if (/ENOTFOUND|EAI_AGAIN/i.test(m)) return "No se encuentra el servidor de correo. Revisa la dirección.";
  if (/ECONNREFUSED|ETIMEDOUT|timeout|ECONNRESET/i.test(m)) return "No se ha podido conectar con el servidor de correo (puerto o seguridad incorrectos, o bloqueado).";
  return "No se ha podido enviar el correo.";
}

export async function sendMail(userId: string, subject: string, text: string): Promise<void> {
  const c = await loadMail(userId);
  const to = await emailOf(userId);
  if (!c || !to) throw new Error("Correo de avisos sin configurar");
  try {
    await transportOf(c).sendMail({ from: c.from?.trim() || c.username, to, subject, text });
    await saveMail(userId, { ...c, lastError: null, lastSentAt: new Date().toISOString() });
  } catch (e) {
    await saveMail(userId, { ...c, lastError: mailErrorText(e) });
    throw new Error(mailErrorText(e));
  }
}

/** Aviso de intentos fallidos con la clave del espacio privado. No lleva claves ni datos privados. */
export async function alertPrivateFailures(userId: string, n: number): Promise<void> {
  const c = await loadMail(userId);
  if (!c || !c.alertPrivate) return;
  const hora = new Date().toLocaleString("es-ES", { timeZone: process.env.TZ || "Europe/Madrid", dateStyle: "full", timeStyle: "short" });
  await sendMail(
    userId,
    "Agendario: intentos fallidos con la clave del espacio privado",
    `Se han producido ${n} intentos seguidos con una clave incorrecta del espacio privado de tu cuenta (${hora}).\n\n` +
      `Si has sido tú, no hace falta que hagas nada. Si no, alguien con acceso a tu sesión está probando claves: cierra las sesiones y cambia las claves desde Ajustes.\n\n` +
      `Agendario ha bloqueado los intentos durante un rato.`,
  ).catch(() => {});
}

const lastKey2Alert = new Map<string, number>();
/** Aviso de que alguien ha intentado cambiar la clave adicional del espacio privado (como mucho uno cada 10 minutos). */
export async function alertKey2Attempt(userId: string): Promise<void> {
  const c = await loadMail(userId);
  if (!c || !c.alertPrivate) return;
  if (Date.now() - (lastKey2Alert.get(userId) ?? 0) < 10 * 60_000) return;
  lastKey2Alert.set(userId, Date.now());
  const hora = new Date().toLocaleString("es-ES", { timeZone: process.env.TZ || "Europe/Madrid", dateStyle: "full", timeStyle: "short" });
  await sendMail(
    userId,
    "Agendario: intento de cambiar la clave adicional del espacio privado",
    `Alguien con acceso a tu sesión ha intentado cambiar la clave adicional del espacio privado de tu cuenta (${hora}). No se ha cambiado nada.\n\n` +
      `Si has sido tú, recuerda que para cambiarla hace falta la propia clave adicional. Si no, cierra las sesiones y cambia las claves desde Ajustes.`,
  ).catch(() => {});
}
