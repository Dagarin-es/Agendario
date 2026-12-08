/** Sustituye a apps/server/src/lib/attachments: sin adjuntos en esta primera prueba. */
import { HTTPException } from "hono/http-exception";
import type { InteractionAttachment } from "@agendario/shared";

const vacio = async (_ids: string[]) => new Map<string, InteractionAttachment[]>();
export const attachmentsFor = vacio;
export const attachmentsForUnknown = vacio;
export const attachmentsForAppointments = vacio;
export async function storeAttachment(..._a: unknown[]): Promise<never> { throw new HTTPException(400, { message: "Los adjuntos aún no están en Lite" }); }
export async function deleteAttachmentFiles(_key: string) {}
export async function deleteAttachmentRow(_id: string) {}
