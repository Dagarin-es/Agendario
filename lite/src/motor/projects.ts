/** Sustituye a apps/server/src/lib/projects: Proyectos solo está en Agendario completo. */
import { HTTPException } from "hono/http-exception";

export async function checkProject(_userId: string, projectId: string | null | undefined) {
  if (projectId) throw new HTTPException(400, { message: "Los proyectos son de Agendario completo" });
}
