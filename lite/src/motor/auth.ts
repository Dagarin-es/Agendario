/** Sustituye a apps/server/src/lib/auth: en Lite no hay cuentas ni sesión, solo el dueño del móvil. */
import type { MiddlewareHandler } from "hono";
import type { User } from "@agendario/shared";

export type AppEnv = { Variables: { user: User; sessionId: string } };

export const USUARIO: User = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "lite@agendario.local",
  name: "Mi agenda",
  isAdmin: false,
  mustChangePassword: false,
};

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set("user", USUARIO);
  c.set("sessionId", "lite");
  await next();
};
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c) => c.json({ error: "No disponible en Lite" }, 403);
