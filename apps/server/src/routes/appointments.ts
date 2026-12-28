import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { appointmentInputSchema, appointmentThumbs, appointmentPatchSchema, calendarAccountInputSchema, calendarAccountPatchSchema, type CalendarInfo } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { requireAuth, type AppEnv } from "../lib/auth.js";
import {
  alarmsOf, createAppointment, setThumb, setCancelled, deleteAppointment, driverOf, getAppointment, listAppointments, syncAllCalendars, syncAppointment, syncCalendarAccount, toAccount, updateAppointment,
} from "../lib/appointments.js";
import { calendarCapable, checkAccount, GmailError } from "../lib/gmail.js";
import { DavError } from "../lib/carddav.js";
import { previewImport, runImport } from "../lib/calendarImport.js";
import { storeAttachment } from "../lib/attachments.js";
import { bustViewCache } from "../lib/viewCache.js";
import { saveViewPrefs, viewCalendars, viewEvents } from "../lib/calendarView.js";

const ca = schema.calendarAccounts;
/** Cuentas de Sincronización que son de Fastmail: las creadas como «Fastmail» y las de CardDAV genérico que apuntan a sus servidores. */
const isFastmailSync = or(eq(schema.syncAccounts.provider, "fastmail"), ilike(schema.syncAccounts.serverUrl, "%fastmail.com%"));
const idParam = zValidator("param", z.object({ id: z.string().uuid() }));

async function mine(userId: string, id: string) {
  const [row] = await db.select().from(ca).where(and(eq(ca.id, id), eq(ca.userId, userId)));
  if (!row) throw new HTTPException(404, { message: "Cuenta de calendario no encontrada" });
  return row;
}

/** Comprueba que el servidor responde y devuelve sus calendarios. */
async function calendarsOf(row: typeof ca.$inferSelect): Promise<CalendarInfo[]> {
  try {
    return await (await driverOf(row)).discover();
  } catch (e) {
    if (e instanceof GmailError) throw new HTTPException(424, { message: e.message });
    if (e instanceof DavError) throw new HTTPException(424, { message: e.message });
    throw e;
  }
}

const importRangeSchema = z.object({ calendar: z.string().min(1).max(2000), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/** Los fallos del servidor del calendario salen como avisos claros. */
async function davGuard<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (e instanceof GmailError) throw new HTTPException(424, { message: e.message });
    if (e instanceof DavError) throw new HTTPException(424, { message: e.message });
    throw e;
  }
}

export const appointmentRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  // ---------- Citas ----------
  .get("/appointments", zValidator("query", z.object({ contactId: z.string().uuid().optional(), scope: z.enum(["upcoming", "past", "all"]).default("upcoming") })), async (ctx) => {
    const q = ctx.req.valid("query");
    return ctx.json(await listAppointments(ctx.get("user").id, { contactId: q.contactId, scope: q.scope }));
  })
  // Antes de «:id» para que no se confunda
  .get("/appointments/alarms", async (ctx) => ctx.json(await alarmsOf(ctx.get("user").id)))
  .post("/appointments", zValidator("json", appointmentInputSchema), async (ctx) => ctx.json(await createAppointment(ctx.get("user").id, ctx.req.valid("json")), 201))
  .get("/appointments/:id", idParam, async (ctx) => ctx.json(await getAppointment(ctx.get("user").id, ctx.req.valid("param").id)))
  .patch("/appointments/:id", idParam, zValidator("json", appointmentPatchSchema), async (ctx) => ctx.json(await updateAppointment(ctx.get("user").id, ctx.req.valid("param").id, ctx.req.valid("json"))))
  .put("/appointments/:id/thumb", idParam, zValidator("json", z.object({ thumb: z.enum(appointmentThumbs).nullable() })), async (ctx) => ctx.json(await setThumb(ctx.get("user").id, ctx.req.valid("param").id, ctx.req.valid("json").thumb)))
  .put("/appointments/:id/cancel", idParam, zValidator("json", z.object({ cancelled: z.boolean(), reason: z.string().trim().max(500).default("") })), async (ctx) => {
    const b = ctx.req.valid("json");
    return ctx.json(await setCancelled(ctx.get("user").id, ctx.req.valid("param").id, b.cancelled, b.reason));
  })
  .post("/appointments/:id/attachments", idParam, async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    await getAppointment(user.id, id); // 404 si no es suya
    return ctx.json(await storeAttachment(ctx, { userId: user.id, appointmentId: id }), 201);
  })
  // Reintentar el envío al calendario (chip rojo de la cita)
  .post("/appointments/:id/sync", idParam, async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    await getAppointment(user.id, id); // 404 si no es suya
    await syncAppointment(id);
    return ctx.json(await getAppointment(user.id, id));
  })
  .delete("/appointments/:id", idParam, async (ctx) => {
    await deleteAppointment(ctx.get("user").id, ctx.req.valid("param").id);
    return ctx.body(null, 204);
  })

  // ---------- Cuentas de calendario ----------
  .get("/calendar-accounts", async (ctx) => {
    const rows = await db.select().from(ca).where(eq(ca.userId, ctx.get("user").id)).orderBy(desc(ca.createdAt));
    return ctx.json(rows.map(toAccount));
  })
  /** Cuentas de Sincronización que se pueden reutilizar: Fastmail (usuario y contraseña) y Gmail (el permiso de Google). */
  .get("/calendar-accounts/reusable", async (ctx) => {
    const user = ctx.get("user");
    const rows = await db.select({ id: schema.syncAccounts.id, name: schema.syncAccounts.name, username: schema.syncAccounts.username })
      .from(schema.syncAccounts).where(and(eq(schema.syncAccounts.userId, user.id), isFastmailSync));
    const google = await calendarCapable(user.id);
    return ctx.json({
      fastmail: rows,
      google: google.map((g) => ({ id: g.id, email: g.email ?? "Cuenta de Google", needsReconnect: !g.calendar })),
    });
  })
  .post("/calendar-accounts", zValidator("json", calendarAccountInputSchema), async (ctx) => {
    const user = ctx.get("user");
    const b = ctx.req.valid("json");
    if (b.provider === "google") {
      const g = (await calendarCapable(user.id)).find((x) => x.id === b.googleAccountId);
      if (!g) throw new HTTPException(400, { message: "Elige una cuenta de Google conectada en Sincronización" });
      b.syncAccountId = null;
      b.serverUrl = "";
      b.username = g.email ?? "";
      b.password = "";
    } else if (b.syncAccountId) {
      const [s] = await db.select({ id: schema.syncAccounts.id }).from(schema.syncAccounts)
        .where(and(eq(schema.syncAccounts.id, b.syncAccountId), eq(schema.syncAccounts.userId, user.id), isFastmailSync));
      if (!s || b.provider !== "fastmail") throw new HTTPException(400, { message: "Solo se pueden reutilizar cuentas de Fastmail" });
    } else if (!b.username || !b.password) throw new HTTPException(400, { message: "Faltan el usuario y la contraseña" });
    if (b.provider === "caldav" && !b.serverUrl) throw new HTTPException(400, { message: "Falta la dirección del servidor" });
    // Se comprueba antes de guardar
    const draft = { ...b, id: "", importUrls: [] as string[], userId: user.id, enabled: true, lastSyncAt: null, lastStatus: "", lastError: "", createdAt: new Date(), updatedAt: new Date() };
    await calendarsOf(draft);
    const [row] = await db.insert(ca).values({ ...b, userId: user.id, lastStatus: "ok" }).returning();
    return ctx.json(toAccount(row!), 201);
  })
  .patch("/calendar-accounts/:id", idParam, zValidator("json", calendarAccountPatchSchema), async (ctx) => {
    const user = ctx.get("user");
    const cur = await mine(user.id, ctx.req.valid("param").id);
    const b = ctx.req.valid("json");
    const set: Partial<typeof ca.$inferInsert> = { updatedAt: new Date() };
    if (b.name !== undefined) set.name = b.name;
    if (b.serverUrl !== undefined) set.serverUrl = b.serverUrl;
    if (b.username !== undefined) set.username = b.username;
    if (b.password) set.password = b.password; // vacía = se queda la que había
    if (b.enabled !== undefined) set.enabled = b.enabled;
    if (b.hiddenUrls !== undefined) set.hiddenUrls = [...new Set(b.hiddenUrls)];
    // Volver a enlazar con otra cuenta de Google (o la misma, ya reconectada)
    if (cur.provider === "google" && b.googleAccountId) {
      const g = (await calendarCapable(user.id)).find((x) => x.id === b.googleAccountId);
      if (!g) throw new HTTPException(400, { message: "Elige una cuenta de Google conectada en Ajustes › Contactos" });
      if (!g.calendar) throw new HTTPException(400, { message: "Esa cuenta no tiene el permiso del calendario: pulsa «Añadir permiso del calendario» en Ajustes › Contactos › Gmail." });
      set.googleAccountId = g.id;
      set.username = g.email ?? "";
    }
    const [row] = await db.update(ca).set(set).where(eq(ca.id, cur.id)).returning();
    return ctx.json(toAccount(row!));
  })
  .delete("/calendar-accounts/:id", idParam, async (ctx) => {
    const user = ctx.get("user");
    const cur = await mine(user.id, ctx.req.valid("param").id);
    // Las citas se quedan en Agendario y los eventos donde están (ya no se enlazan)
    await db.update(schema.appointments).set({ calendarAccountId: null, calendarUrl: "", calendarName: "", syncStatus: "none", syncError: "" })
      .where(and(eq(schema.appointments.userId, user.id), eq(schema.appointments.calendarAccountId, cur.id)));
    await db.delete(ca).where(eq(ca.id, cur.id));
    return ctx.body(null, 204);
  })
  /** Vista de calendario (3.1): los calendarios conectados con su color y lo que el usuario ha elegido para cada uno. */
  .get("/calendar-view/calendars", async (ctx) => ctx.json(await viewCalendars(ctx.get("user").id)))
  .put("/calendar-view/prefs", zValidator("json", z.record(z.string(), z.object({ show: z.boolean().optional(), busyOnly: z.boolean().optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), name: z.string().trim().max(100).optional() }).nullable())), async (ctx) => {
    await saveViewPrefs(ctx.get("user").id, ctx.req.valid("json"));
    bustViewCache(ctx.get("user").id);
    return ctx.json(await viewCalendars(ctx.get("user").id));
  })
  /** Eventos de todos los calendarios que se ven, entre dos fechas (máximo dos meses). */
  .get("/calendar-view/events", zValidator("query", z.object({ from: z.string().datetime(), to: z.string().datetime(), fresh: z.string().optional() })), async (ctx) => {
    const q = ctx.req.valid("query");
    const user = ctx.get("user");
    if (q.fresh) bustViewCache(user.id);
    return ctx.json(await viewEvents(user.id, new Date(q.from), new Date(q.to)));
  })
  /** Calendarios de la cuenta, para elegir dónde guardar cada cita. */
  .get("/calendar-accounts/:id/calendars", idParam, async (ctx) => {
    const cur = await mine(ctx.get("user").id, ctx.req.valid("param").id);
    const hidden = new Set(cur.hiddenUrls ?? []);
    const all = (await calendarsOf(cur)).map((c) => ({ ...c, hidden: hidden.has(c.url) }));
    // Sin «?all=1» solo salen los que el usuario quiere usar
    return ctx.json(ctx.req.query("all") === "1" ? all : all.filter((c) => !c.hidden));
  })
  /** Reconectar: olvida el acceso guardado, vuelve a pedirlo y deja el estado de la cuenta al día (sin borrarla ni perder las citas enlazadas). */
  .post("/calendar-accounts/:id/check", idParam, async (ctx) => {
    const user = ctx.get("user");
    const cur = await mine(user.id, ctx.req.valid("param").id);
    let ok = true;
    let message = "La conexión con el calendario funciona.";
    try {
      if (cur.provider === "google" && cur.googleAccountId) await checkAccount({ userId: user.id, accId: cur.googleAccountId });
      await calendarsOf(cur);
    } catch (e) {
      ok = false;
      message = e instanceof HTTPException ? e.message : (e as Error).message;
      if (cur.provider === "google") message += " Si acabas de volver a conectar la cuenta de Google, elige esa cuenta en «Ajustes» de este calendario.";
    }
    const [row] = await db.update(ca).set({ lastStatus: ok ? "ok" : "error", lastError: ok ? "" : message, updatedAt: new Date() }).where(eq(ca.id, cur.id)).returning();
    return ctx.json({ ok, message, account: toAccount(row!) });
  })
  .post("/calendar-accounts/:id/sync", idParam, async (ctx) => {
    const cur = await mine(ctx.get("user").id, ctx.req.valid("param").id);
    await syncCalendarAccount(cur.id);
    const [row] = await db.select().from(ca).where(eq(ca.id, cur.id));
    return ctx.json(toAccount(row!));
  })
  // ---------- Traer eventos de un calendario (2.9.0) ----------
  .get("/calendar-accounts/:id/import/preview", idParam, zValidator("query", importRangeSchema), async (ctx) => {
    const cur = await mine(ctx.get("user").id, ctx.req.valid("param").id);
    const q = ctx.req.valid("query");
    return ctx.json(await davGuard(() => previewImport(cur, q.calendar, new Date(`${q.from}T00:00:00Z`), new Date(`${q.to}T23:59:59Z`))));
  })
  .post("/calendar-accounts/:id/import", idParam, zValidator("json", importRangeSchema.extend({ calendarName: z.string().max(200).default(""), items: z.array(z.object({ href: z.string().max(2000), contactIds: z.array(z.string().uuid()).max(50).default([]) })).min(1).max(300) })), async (ctx) => {
    const cur = await mine(ctx.get("user").id, ctx.req.valid("param").id);
    const b = ctx.req.valid("json");
    const added = await davGuard(() => runImport(cur, b.calendar, b.calendarName, new Date(`${b.from}T00:00:00Z`), new Date(`${b.to}T23:59:59Z`), b.items));
    return ctx.json({ added });
  })
  .put("/calendar-accounts/:id/import-auto", idParam, zValidator("json", z.object({ urls: z.array(z.string().max(2000)).max(50) })), async (ctx) => {
    const cur = await mine(ctx.get("user").id, ctx.req.valid("param").id);
    const [row] = await db.update(ca).set({ importUrls: [...new Set(ctx.req.valid("json").urls)], updatedAt: new Date() }).where(eq(ca.id, cur.id)).returning();
    // Para que lo ya existente llegue sin esperar a los cinco minutos
    void syncCalendarAccount(cur.id);
    return ctx.json(toAccount(row!));
  })
  .post("/calendar-sync", async (ctx) => {
    void syncAllCalendars();
    return ctx.body(null, 202);
  });

