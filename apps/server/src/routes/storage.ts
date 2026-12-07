import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { requireAdmin, requireAuth, type AppEnv } from "../lib/auth.js";
import { getStorageStatus, setAlertPct } from "../lib/storage.js";

/** Espacio en disco del servidor (solo administrador). */
export const storageRoutes = new Hono<AppEnv>()
  .use(requireAuth, requireAdmin)
  .get("/", async (ctx) => ctx.json(await getStorageStatus()))
  .put("/settings", zValidator("json", z.object({ alertPct: z.number().int().min(1).max(99) })), async (ctx) => ctx.json(await setAlertPct(ctx.req.valid("json").alertPct)));
