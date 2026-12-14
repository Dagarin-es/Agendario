import { zValidator } from "@hono/zod-validator";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { projectInputSchema, projectNoteInputSchema, projectPatchSchema } from "@agendario/shared";
import { db, schema } from "../db/index.js";
import { requireAuth, type AppEnv } from "../lib/auth.js";
import { projectFileName, projectPdf } from "../lib/projectPdf.js";
import { addParticipants, listProjects, projectDetail, projectRow, toNote } from "../lib/projects.js";

const p = schema.projects;
const pc = schema.projectContacts;
const pn = schema.projectNotes;
const idParam = zValidator("param", z.object({ id: z.string().uuid() }));

export const projectRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/projects", async (ctx) => ctx.json(await listProjects(ctx.get("user").id)))
  .post("/projects", zValidator("json", projectInputSchema), async (ctx) => {
    const user = ctx.get("user");
    const { contactIds, ...b } = ctx.req.valid("json");
    const [row] = await db.insert(p).values({ ...b, userId: user.id }).returning();
    await addParticipants(user.id, row!.id, contactIds);
    return ctx.json(await projectDetail(user.id, row!.id), 201);
  })
  .get("/projects/:id", idParam, async (ctx) => ctx.json(await projectDetail(ctx.get("user").id, ctx.req.valid("param").id)))
  .patch("/projects/:id", idParam, zValidator("json", projectPatchSchema), async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    const cur = await projectRow(user.id, id);
    const b = ctx.req.valid("json");
    const set: Partial<typeof p.$inferInsert> = { updatedAt: new Date() };
    if (b.name !== undefined) set.name = b.name;
    if (b.description !== undefined) set.description = b.description;
    if (b.color !== undefined) set.color = b.color;
    if (b.emoji !== undefined) set.emoji = b.emoji || null;
    if (b.closed !== undefined) set.closedAt = b.closed ? (cur.closedAt ?? new Date()) : null;
    await db.update(p).set(set).where(eq(p.id, id));
    return ctx.json(await projectDetail(user.id, id));
  })
  .delete("/projects/:id", idParam, async (ctx) => {
    // Las notas sueltas se borran; citas, llamadas y avisos se quedan, sin proyecto
    await db.delete(p).where(and(eq(p.id, ctx.req.valid("param").id), eq(p.userId, ctx.get("user").id)));
    return ctx.body(null, 204);
  })
  .post("/projects/:id/contacts", idParam, zValidator("json", z.object({ contactIds: z.array(z.string().uuid()).min(1).max(100) })), async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    await projectRow(user.id, id);
    await addParticipants(user.id, id, ctx.req.valid("json").contactIds);
    return ctx.json(await projectDetail(user.id, id));
  })
  .delete("/projects/:id/contacts/:contactId", zValidator("param", z.object({ id: z.string().uuid(), contactId: z.string().uuid() })), async (ctx) => {
    const { id, contactId } = ctx.req.valid("param");
    await projectRow(ctx.get("user").id, id);
    await db.delete(pc).where(and(eq(pc.projectId, id), eq(pc.contactId, contactId)));
    return ctx.body(null, 204);
  })
  .post("/projects/:id/notes", idParam, zValidator("json", projectNoteInputSchema), async (ctx) => {
    const user = ctx.get("user");
    const { id } = ctx.req.valid("param");
    await projectRow(user.id, id);
    const b = ctx.req.valid("json");
    const [row] = await db.insert(pn).values({ userId: user.id, projectId: id, text: b.text, occurredAt: new Date(b.occurredAt) }).returning();
    return ctx.json(toNote(row!), 201);
  })
  .patch("/project-notes/:id", idParam, zValidator("json", projectNoteInputSchema), async (ctx) => {
    const b = ctx.req.valid("json");
    const [row] = await db.update(pn).set({ text: b.text, occurredAt: new Date(b.occurredAt), updatedAt: new Date() })
      .where(and(eq(pn.id, ctx.req.valid("param").id), eq(pn.userId, ctx.get("user").id))).returning();
    if (!row) throw new HTTPException(404, { message: "Nota no encontrada" });
    return ctx.json(toNote(row));
  })
  .delete("/project-notes/:id", idParam, async (ctx) => {
    await db.delete(pn).where(and(eq(pn.id, ctx.req.valid("param").id), eq(pn.userId, ctx.get("user").id)));
    return ctx.body(null, 204);
  })
  .post("/projects/:id/pdf", idParam, async (ctx) => {
    const pr = await projectDetail(ctx.get("user").id, ctx.req.valid("param").id);
    const pdf = await projectPdf(pr);
    return ctx.body(new Uint8Array(pdf), 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${projectFileName(pr.name)}.pdf`)}`,
    });
  });
