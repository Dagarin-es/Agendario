/** Sustituye a apps/server/src/lib/share: la ficha en PDF llega más adelante; el .vcf sí funciona. */
import { HTTPException } from "hono/http-exception";
import type { ContactDetail } from "@agendario/shared";

export const shareFileName = (c: ContactDetail, ext: string) => `${c.displayName.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() || "contacto"}.${ext}`;
export async function sharePdf(..._a: unknown[]): Promise<Buffer> { throw new HTTPException(400, { message: "El PDF aún no está en Lite" }); }
export function shareVcf(..._a: unknown[]): string { throw new HTTPException(400, { message: "Compartir aún no está en Lite" }); }
