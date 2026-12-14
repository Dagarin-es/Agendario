/**
 * Espacio privado (3.0): marcar y ocultar. Claves, apertura y marcas (ver lib/privacy.ts).
 * Dos claves: la 1 abre el nivel «privado»; la 2 (opcional) abre también «más privado». Desde fuera no se nota si hay segunda.
 */
import { zValidator } from "@hono/zod-validator";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { Hono } from "hono";
import { getSetting, setSetting } from "../lib/settings.js";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { db, schema as s } from "../db/index.js";
import { hashPassword, requireAuth, verifyPassword, type AppEnv } from "../lib/auth.js";
import { checkAttempts, clearAttempts, failAttempt, makeToken, privateLevel } from "../lib/privacy.js";

const pass = z.string().min(4).max(200);
const keysOf = async (userId: string) => (await db.select().from(s.privateKeys).where(eq(s.privateKeys.userId, userId)))[0] ?? null;

/** Comprueba una clave contra las dos huellas (siempre las dos, para no delatar si hay segunda). 0 = no vale. */
const key2Flag = (userId: string) => `privado.key2.${userId}`;
async function levelOf(userId: string, p: string): Promise<0 | 1 | 2> {
  const k = await keysOf(userId);
  if (!k) return 0;
  const [a, b] = await Promise.all([verifyPassword(k.hash1, p), verifyPassword(k.hash2, p)]);
  return b ? 2 : a ? 1 : 0;
}
function throttle(userId: string) {
  try { checkAttempts(userId); } catch (e) { throw new HTTPException(429, { message: (e as Error).message }); }
}

const kinds = ["contact", "date", "idea", "note", "appointment"] as const;

export const privadoRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  /** ¿Está activado el espacio privado en esta cuenta? (no dice nada de niveles) */
  .get("/", async (ctx) => ctx.json({ enabled: !!(await keysOf(ctx.get("user").id)) }))

  /** Activa el espacio privado con la clave 1 (solo si no existe). Devuelve el token de abierto. */
  .post("/setup", zValidator("json", z.object({ pass })), async (ctx) => {
    const user = ctx.get("user");
    if (await keysOf(user.id)) throw new HTTPException(409, { message: "Ya hay un espacio privado en esta cuenta" });
    const { pass: p } = ctx.req.valid("json");
    await db.insert(s.privateKeys).values({ userId: user.id, hash1: await hashPassword(p), hash2: await hashPassword(randomBytes(24).toString("base64url")) });
    return ctx.json({ level: 1, token: await makeToken(ctx.get("sessionId"), 1) }, 201);
  })

  /** Abre con una clave. Responde lo mismo de un error sea cual sea. */
  .post("/unlock", zValidator("json", z.object({ pass: z.string().min(1).max(200) })), async (ctx) => {
    const user = ctx.get("user");
    throttle(user.id);
    const level = await levelOf(user.id, ctx.req.valid("json").pass);
    if (!level) {
      failAttempt(user.id);
      throw new HTTPException(401, { message: "Clave incorrecta" });
    }
    clearAttempts(user.id);
    return ctx.json({ level, token: await makeToken(ctx.get("sessionId"), level) });
  })

  /** Cambia la clave 1 (hace falta la actual). */
  .put("/pass1", zValidator("json", z.object({ current: z.string().min(1).max(200), next: pass })), async (ctx) => {
    const user = ctx.get("user");
    throttle(user.id);
    const { current, next } = ctx.req.valid("json");
    const k = await keysOf(user.id);
    if (!k || !(await verifyPassword(k.hash1, current))) { failAttempt(user.id); throw new HTTPException(401, { message: "Clave incorrecta" }); }
    if (await verifyPassword(k.hash2, next)) throw new HTTPException(400, { message: "Elige una clave distinta de la adicional" });
    await db.update(s.privateKeys).set({ hash1: await hashPassword(next), updatedAt: sql`now()` }).where(eq(s.privateKeys.userId, user.id));
    return ctx.json({ ok: true });
  })

  /**
   * Pone o cambia la clave adicional (la del nivel «más privado»). `auth` es la clave 1 (para ponerla o sustituirla)
   * o la propia clave adicional (para cambiarla). Debe ser distinta de la 1.
   */
  .put("/pass2", zValidator("json", z.object({ auth: z.string().min(1).max(200), next: pass })), async (ctx) => {
    const user = ctx.get("user");
    throttle(user.id);
    const { auth, next } = ctx.req.valid("json");
    const lv = await levelOf(user.id, auth);
    if (!lv) { failAttempt(user.id); throw new HTTPException(401, { message: "Clave incorrecta" }); }
    // Si ya hay una clave adicional, cambiarla exige la propia clave adicional. Quien lo intente con la principal ve un
    // «error de servidor» cualquiera (que no delate que hay otra clave) y al dueño le llega un correo.
    if (lv !== 2 && (await getSetting<boolean>(key2Flag(user.id), false))) {
      void import("../lib/mailer.js").then((m) => m.alertKey2Attempt(user.id)).catch(() => {});
      throw new HTTPException(500, { message: "Error del servidor. Inténtalo de nuevo más tarde." });
    }
    const k = (await keysOf(user.id))!;
    if (await verifyPassword(k.hash1, next)) throw new HTTPException(400, { message: "Elige una clave distinta de la principal" });
    await db.update(s.privateKeys).set({ hash2: await hashPassword(next), updatedAt: sql`now()` }).where(eq(s.privateKeys.userId, user.id));
    await setSetting(key2Flag(user.id), true);
    return ctx.json({ ok: true });
  })

  /**
   * Marca (o desmarca) algo como normal (0), privado (1) o más privado (2). Hace falta tener el espacio abierto con un
   * nivel que alcance tanto al que tiene como al que se le pone. Al marcar un contacto, lo suyo (fechas, ideas, apuntes y
   * citas) pasa al mismo nivel; al desmarcarlo, vuelve lo que estaba a su nivel.
   */
  .post("/mark", zValidator("json", z.object({ kind: z.enum(kinds), id: z.string().uuid(), level: z.number().int().min(0).max(2) })), async (ctx) => {
    const user = ctx.get("user");
    const cur = privateLevel();
    const { kind, id, level } = ctx.req.valid("json");
    if (!cur) throw new HTTPException(403, { message: "Abre el espacio privado primero" });
    if (level > cur) throw new HTTPException(403, { message: "Con esta clave no se puede poner ese nivel" });
    const uid = user.id;

    const apply = async (table: typeof s.contacts | typeof s.importantDates | typeof s.giftIdeas | typeof s.interactions | typeof s.appointments, where: ReturnType<typeof and>) => {
      const [row] = await db.select({ id: table.id, lv: table.privateLevel }).from(table as never).where(where) as { id: string; lv: number }[];
      if (!row) throw new HTTPException(404, { message: "No encontrado" });
      if (row.lv > cur) throw new HTTPException(404, { message: "No encontrado" });
      return row.lv;
    };

    if (kind === "contact") {
      const old = await apply(s.contacts, and(eq(s.contacts.id, id), eq(s.contacts.ownerId, uid)));
      await db.update(s.contacts).set({ privateLevel: level, updatedAt: new Date() }).where(eq(s.contacts.id, id));
      const move = (t: { contactId: any; privateLevel: any }) => and(eq(t.contactId, id), or(eq(t.privateLevel, old), sql`${t.privateLevel} < ${level}`));
      await db.update(s.importantDates).set({ privateLevel: level }).where(move(s.importantDates));
      await db.update(s.giftIdeas).set({ privateLevel: level }).where(move(s.giftIdeas));
      await db.update(s.interactions).set({ privateLevel: level }).where(move(s.interactions));
      // Citas solo suyas
      const mine = await db.select({ id: s.appointmentContacts.appointmentId }).from(s.appointmentContacts).where(eq(s.appointmentContacts.contactId, id));
      const ids = mine.map((m) => m.id);
      if (ids.length) {
        const shared = new Set((await db.select({ id: s.appointmentContacts.appointmentId }).from(s.appointmentContacts).where(and(inArray(s.appointmentContacts.appointmentId, ids), sql`${s.appointmentContacts.contactId} <> ${id}`))).map((x) => x.id));
        const sole = ids.filter((x) => !shared.has(x));
        if (sole.length) await db.update(s.appointments).set({ privateLevel: level }).where(and(inArray(s.appointments.id, sole), or(eq(s.appointments.privateLevel, old), sql`${s.appointments.privateLevel} < ${level}`)));
      }
    } else if (kind === "date") {
      await apply(s.importantDates, and(eq(s.importantDates.id, id), sql`EXISTS (SELECT 1 FROM contacts c WHERE c.id = ${s.importantDates.contactId} AND c.owner_id = ${uid})`));
      await db.update(s.importantDates).set({ privateLevel: level }).where(eq(s.importantDates.id, id));
    } else if (kind === "idea") {
      await apply(s.giftIdeas, and(eq(s.giftIdeas.id, id), eq(s.giftIdeas.userId, uid)));
      await db.update(s.giftIdeas).set({ privateLevel: level }).where(eq(s.giftIdeas.id, id));
    } else if (kind === "note") {
      await apply(s.interactions, and(eq(s.interactions.id, id), eq(s.interactions.userId, uid)));
      await db.update(s.interactions).set({ privateLevel: level }).where(eq(s.interactions.id, id));
    } else {
      await apply(s.appointments, and(eq(s.appointments.id, id), eq(s.appointments.userId, uid)));
      await db.update(s.appointments).set({ privateLevel: level }).where(eq(s.appointments.id, id));
    }
    return ctx.json({ ok: true });
  });
