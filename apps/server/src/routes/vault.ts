/**
 * Espacio privado cifrado (beta 3.0).
 * El servidor solo guarda texto cifrado en el cliente: no conoce claves, niveles ni contenido.
 * Los datos de cada usuario son suyos (nadie más los ve, tampoco el administrador en claro).
 */
import { zValidator } from "@hono/zod-validator";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { db, schema } from "../db/index.js";
import { requireAuth, type AppEnv } from "../lib/auth.js";

const v = schema.vaults;
const it = schema.vaultItems;
const bl = schema.vaultBlobs;
const idParam = zValidator("param", z.object({ id: z.string().uuid() }));
// Texto en base64 (sin más): el baúl mide unos cientos de bytes; cada elemento, hasta 64 KB
const b64 = (max: number) => z.string().min(1).max(max).regex(/^[A-Za-z0-9+/=_-]+$/);
const MAX_ITEM = 90_000;

export const vaultRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  /** Baúl de claves (null si el usuario no ha activado el espacio privado). */
  .get("/", async (ctx) => {
    const user = ctx.get("user");
    const [row] = await db.select({ blob: v.blob, version: v.version }).from(v).where(eq(v.userId, user.id));
    return ctx.json({ vault: row ?? null });
  })
  /** Crea el baúl (solo si no existe: nunca pisa uno ya creado). */
  .post("/", zValidator("json", z.object({ blob: b64(4096) })), async (ctx) => {
    const user = ctx.get("user");
    const { blob } = ctx.req.valid("json");
    const rows = await db.insert(v).values({ userId: user.id, blob }).onConflictDoNothing().returning({ version: v.version });
    if (!rows.length) throw new HTTPException(409, { message: "Ya hay un espacio privado en esta cuenta" });
    return ctx.json({ version: rows[0]!.version }, 201);
  })
  /** Cambia el baúl (cambio de claves). Debe indicarse la versión que se leyó. */
  .put("/", zValidator("json", z.object({ blob: b64(4096), version: z.number().int().min(1) })), async (ctx) => {
    const user = ctx.get("user");
    const { blob, version } = ctx.req.valid("json");
    const rows = await db
      .update(v)
      .set({ blob, version: version + 1, updatedAt: sql`now()` })
      .where(and(eq(v.userId, user.id), eq(v.version, version)))
      .returning({ version: v.version });
    if (!rows.length) throw new HTTPException(409, { message: "El espacio privado ha cambiado en otro dispositivo; vuelve a entrar" });
    return ctx.json({ version: rows[0]!.version });
  })

  // ---------- Elementos (solo texto cifrado) ----------
  .get("/items", async (ctx) => {
    const user = ctx.get("user");
    const rows = await db.select({ id: it.id, blob: it.blob, updatedAt: it.updatedAt }).from(it).where(eq(it.userId, user.id));
    return ctx.json({ items: rows });
  })
  .post("/items", zValidator("json", z.object({ blob: b64(MAX_ITEM) })), async (ctx) => {
    const user = ctx.get("user");
    const { blob } = ctx.req.valid("json");
    const [row] = await db.insert(it).values({ userId: user.id, blob }).returning({ id: it.id });
    return ctx.json({ id: row!.id }, 201);
  })
  .put("/items/:id", idParam, zValidator("json", z.object({ blob: b64(MAX_ITEM) })), async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    const { blob } = ctx.req.valid("json");
    const rows = await db.update(it).set({ blob, updatedAt: sql`now()` }).where(and(eq(it.id, id), eq(it.userId, user.id))).returning({ id: it.id });
    if (!rows.length) throw new HTTPException(404, { message: "No encontrado" });
    return ctx.json({ id });
  })
  .delete("/items/:id", idParam, async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    await db.delete(it).where(and(eq(it.id, id), eq(it.userId, user.id)));
    return ctx.body(null, 204);
  })

  // ---------- Datos grandes (ficha completa de un contacto): texto base64 cifrado en el cliente ----------
  .post("/blobs", zValidator("json", z.object({ data: b64(140_000_000) })), async (ctx) => {
    const user = ctx.get("user");
    const { data } = ctx.req.valid("json");
    const [row] = await db.insert(bl).values({ userId: user.id, data, size: data.length }).returning({ id: bl.id });
    return ctx.json({ id: row!.id }, 201);
  })
  .get("/blobs/:id", idParam, async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    const [row] = await db.select({ data: bl.data }).from(bl).where(and(eq(bl.id, id), eq(bl.userId, user.id)));
    if (!row) throw new HTTPException(404, { message: "No encontrado" });
    return ctx.json({ data: row.data });
  })
  .put("/blobs/:id", idParam, zValidator("json", z.object({ data: b64(140_000_000) })), async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    const { data } = ctx.req.valid("json");
    const rows = await db.update(bl).set({ data, size: data.length }).where(and(eq(bl.id, id), eq(bl.userId, user.id))).returning({ id: bl.id });
    if (!rows.length) throw new HTTPException(404, { message: "No encontrado" });
    return ctx.json({ id });
  })
  .delete("/blobs/:id", idParam, async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    await db.delete(bl).where(and(eq(bl.id, id), eq(bl.userId, user.id)));
    return ctx.body(null, 204);
  });
