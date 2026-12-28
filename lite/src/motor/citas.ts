/** Las citas de Lite: las mismas funciones del servidor, sin calendarios externos. */
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { appointmentInputSchema, appointmentPatchSchema, appointmentThumbs } from "@agendario/shared";
import { alarmsOf, createAppointment, deleteAppointment, getAppointment, listAppointments, setCancelled, setThumb, updateAppointment } from "../../../apps/server/src/lib/appointments";
import { storeAttachment } from "../../../apps/server/src/lib/attachments";
import { requireAuth, type AppEnv } from "../../../apps/server/src/lib/auth";

const idParam = zValidator("param", z.object({ id: z.string().uuid() }));

export const citasRoutes = new Hono<AppEnv>()
  .use(requireAuth)
  .get("/appointments", zValidator("query", z.object({ contactId: z.string().uuid().optional(), scope: z.enum(["upcoming", "past", "all"]).default("upcoming") })), async (c) => {
    const q = c.req.valid("query");
    return c.json(await listAppointments(c.get("user").id, q));
  })
  .get("/appointments/alarms", async (c) => c.json(await alarmsOf(c.get("user").id)))
  .post("/appointments", zValidator("json", appointmentInputSchema), async (c) => c.json(await createAppointment(c.get("user").id, c.req.valid("json")), 201))
  .get("/appointments/:id", idParam, async (c) => c.json(await getAppointment(c.get("user").id, c.req.valid("param").id)))
  .patch("/appointments/:id", idParam, zValidator("json", appointmentPatchSchema), async (c) => c.json(await updateAppointment(c.get("user").id, c.req.valid("param").id, c.req.valid("json"))))
  .put("/appointments/:id/thumb", idParam, zValidator("json", z.object({ thumb: z.enum(appointmentThumbs).nullable() })), async (c) => c.json(await setThumb(c.get("user").id, c.req.valid("param").id, c.req.valid("json").thumb)))
  .put("/appointments/:id/cancel", idParam, zValidator("json", z.object({ cancelled: z.boolean(), reason: z.string().trim().max(500).default("") })), async (c) => {
    const b = c.req.valid("json");
    return c.json(await setCancelled(c.get("user").id, c.req.valid("param").id, b.cancelled, b.reason));
  })
  .post("/appointments/:id/attachments", idParam, async (c) => {
    const user = c.get("user");
    const { id } = c.req.valid("param");
    await getAppointment(user.id, id); // 404 si no existe
    return c.json(await storeAttachment(c, { userId: user.id, appointmentId: id }), 201);
  })
  .delete("/appointments/:id", idParam, async (c) => {
    await deleteAppointment(c.get("user").id, c.req.valid("param").id);
    return c.body(null, 204);
  })
  .get("/calendar-accounts", (c) => c.json([]));
