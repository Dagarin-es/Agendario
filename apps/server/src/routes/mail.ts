/** Correo de avisos y asistente de configuración inicial (cada usuario los suyos). */
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "../db/index.js";
import { requireAuth, type AppEnv } from "../lib/auth.js";
import { forgetMail, loadMail, saveMail, sendMail, statusOfMail } from "../lib/mailer.js";
import { getSetting, setSetting } from "../lib/settings.js";
import { loadTodoist } from "../lib/todoist.js";

const body = z.object({
  service: z.enum(["fastmail", "gmail", "smtp"]),
  username: z.string().trim().min(1).max(200),
  /** Vacía = se conserva la que había */
  password: z.string().max(300).optional(),
  host: z.string().trim().max(200).optional(),
  port: z.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  from: z.string().trim().max(200).optional(),
  alertPrivate: z.boolean().optional(),
});

export const mailRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/", async (ctx) => ctx.json(await statusOfMail(ctx.get("user").id)))
  .put("/", zValidator("json", body), async (ctx) => {
    const uid = ctx.get("user").id;
    const b = ctx.req.valid("json");
    const prev = await loadMail(uid);
    const password = b.password?.trim() || prev?.password;
    if (!password) throw new HTTPException(400, { message: "Falta la contraseña" });
    if (b.service === "smtp" && !b.host) throw new HTTPException(400, { message: "Falta el servidor SMTP" });
    await saveMail(uid, {
      service: b.service, username: b.username, password,
      host: b.service === "smtp" ? b.host : undefined,
      port: b.service === "smtp" ? b.port ?? 587 : undefined,
      secure: b.service === "smtp" ? !!b.secure : undefined,
      from: b.from || undefined,
      alertPrivate: b.alertPrivate ?? prev?.alertPrivate ?? true,
      lastError: null, lastSentAt: prev?.lastSentAt ?? null,
    });
    return ctx.json(await statusOfMail(uid));
  })
  /** Manda un correo de prueba a la dirección de la cuenta. */
  .post("/test", async (ctx) => {
    const uid = ctx.get("user").id;
    try {
      await sendMail(uid, "Agendario: prueba del correo de avisos", "Si lees esto, el correo de avisos de Agendario funciona.");
    } catch (e) {
      throw new HTTPException(400, { message: e instanceof Error ? e.message : "No se ha podido enviar el correo" });
    }
    return ctx.json(await statusOfMail(uid));
  })
  .delete("/", async (ctx) => { await forgetMail(ctx.get("user").id); return ctx.json({ ok: true }); });

const wkey = (id: string) => `wizard.${id}`;

export const wizardRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  /**
   * `pending`: el asistente sale solo la primera vez en una cuenta nueva (sin contactos y sin haberlo cerrado).
   * El resto indica qué está ya configurado.
   */
  .get("/", async (ctx) => {
    const uid = ctx.get("user").id;
    const done = (await getSetting<{ done?: boolean } | null>(wkey(uid), null))?.done === true;
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.contacts).where(and(eq(schema.contacts.ownerId, uid), isNull(schema.contacts.deletedAt)));
    const [pk] = await db.select({ u: schema.privateKeys.userId }).from(schema.privateKeys).where(eq(schema.privateKeys.userId, uid));
    const [{ s }] = await db.select({ s: sql<number>`count(*)::int` }).from(schema.syncAccounts).where(eq(schema.syncAccounts.userId, uid));
    const gm = await getSetting<unknown[] | Record<string, unknown> | null>(`gmail.accounts.${uid}`, null);
    return ctx.json({
      pending: !done && n === 0,
      privateSpace: !!pk,
      mail: !!(await loadMail(uid)),
      todoist: !!(await loadTodoist(uid)),
      gmail: Array.isArray(gm) ? gm.length > 0 : !!gm && Object.keys(gm).length > 0,
      sync: s > 0,
    });
  })
  .post("/done", async (ctx) => { await setSetting(wkey(ctx.get("user").id), { done: true }); return ctx.json({ ok: true }); });
