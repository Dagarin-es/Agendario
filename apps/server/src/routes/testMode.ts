import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { config } from "../config.js";
import { requireAdmin, requireAuth, type AppEnv } from "../lib/auth.js";
import { setTestMode } from "../lib/testMode.js";

/** Modo prueba del servidor (solo administrador): sin sincronizaciones externas ni tareas con cuentas de fuera. */
export const testModeRoutes = new Hono<AppEnv>()
  .use(requireAuth, requireAdmin)
  .get("/", (ctx) => ctx.json({ testMode: config.testMode, fromEnv: config.testModeEnv }))
  .put("/", zValidator("json", z.object({ testMode: z.boolean() })), async (ctx) => ctx.json({ testMode: await setTestMode(ctx.req.valid("json").testMode), fromEnv: config.testModeEnv }));
