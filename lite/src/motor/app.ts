/**
 * El «servidor» de Lite: las mismas rutas de apps/server, atendidas dentro de la app.
 * Nada sale del móvil: la interfaz llama aquí en lugar de a la red.
 */
import { reminderRoutes } from "../../../apps/server/src/routes/reminders";
import { Hono } from "hono";
import { citasRoutes } from "./citas";
import { copiaRoutes } from "./copias";
import { personalEventRoutes } from "../../../apps/server/src/routes/calendar";
import { noteRoutes } from "../../../apps/server/src/routes/notes";
import { sweepOrphanAttachments } from "../../../apps/server/src/lib/attachments";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import { contactRoutes } from "../../../apps/server/src/routes/contacts";
import { tagRoutes } from "../../../apps/server/src/routes/tags";
import { duplicateRoutes } from "../../../apps/server/src/routes/duplicates";
import { historyRoutes } from "../../../apps/server/src/routes/history";
import { importRoutes } from "../../../apps/server/src/routes/import";
import { personalRoutes } from "../../../apps/server/src/routes/personal";
import { geoRoutes } from "../../../apps/server/src/routes/geo";
import { exportRoutes, upcomingRoutes } from "../../../apps/server/src/routes/misc";
import { giftRoutes } from "../../../apps/server/src/routes/gifts";
import { wishRoutes } from "../../../apps/server/src/routes/wishes";
import { refreshLinkedAddresses } from "../../../apps/server/src/lib/linkedAddresses";
import { purgeOld } from "../../../apps/server/src/lib/history";
import { USUARIO } from "./auth";
import { enBloque } from "./db";
import { cargarLetras } from "./pdfkit";

const api = new Hono()
  .use("/import/*", (_c, next) => enBloque(next))
  .use("/contacts/:id/share/pdf", async (_c, next) => {
    await cargarLetras();
    await next();
  })
  // Direcciones enlazadas a la empresa: al día después de cualquier cambio (como en el servidor)
  .use(async (c, next) => {
    await next();
    if (c.req.method !== "GET" && c.res.status < 400 && /^\/api\/(contacts|import|duplicates|trash)/.test(c.req.path))
      await refreshLinkedAddresses().catch((e) => console.warn("Direcciones enlazadas:", e));
  })
  .get("/auth/me", (c) => c.json({ ...USUARIO, avatar: null, avatarOwn: false, meContactId: null }))
  // Lo que la interfaz consulta y Lite todavía no tiene
  .route("/", reminderRoutes)
  .route("/", citasRoutes)
  .route("/", copiaRoutes)
  .route("/personal-events", personalEventRoutes)
  .route("/", noteRoutes)
  .route("/contacts", contactRoutes)
  .route("/tags", tagRoutes)
  .route("/geo", geoRoutes)
  .route("/duplicates", duplicateRoutes)
  .route("/import", importRoutes)
  .route("/export", exportRoutes)
  .route("/", historyRoutes)
  .route("/", personalRoutes)
  .route("/upcoming", upcomingRoutes)
  // Sin servidor no se pueden invitar personas: solo «Mis deseos» y las listas de otros
  .use("/wish-lists", (c) => c.json({ error: "Las listas para invitados son de Agendario completo" }, 400))
  .route("/", giftRoutes)
  .route("/", wishRoutes);

export const motor = new Hono();
motor.route("/api", api);
motor.notFound((c) => {
  console.warn("Lite: ruta no disponible", c.req.method, c.req.path);
  return c.json({ error: "Esto todavía no está en Agendario Lite" }, 404);
});
motor.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  if (err instanceof ZodError) return c.json({ error: "Datos no válidos", issues: err.issues }, 400);
  console.error(err);
  return c.json({ error: "Error interno" }, 500);
});

// Papelera e historial de más de 60 días: se limpian al abrir la app
void purgeOld().then(sweepOrphanAttachments).catch((e) => console.warn("Limpieza:", e));
