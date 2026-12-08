/** Sustituye a apps/server/src/lib/photos. En esta primera prueba Lite aún no guarda fotos. */
import { HTTPException } from "hono/http-exception";

export type PhotoSize = "full" | "thumb";
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const photoType = (key: string) => (key.endsWith("-png") ? "image/png" : "image/jpeg");
export const vcardPhotoType = (data: Uint8Array) => (data[0] === 0x89 && data[1] === 0x50 ? "PNG" : "JPEG");

const pendiente = () => new HTTPException(400, { message: "Las fotos llegan en la próxima prueba de Lite" });
export async function savePhoto(_input: Uint8Array): Promise<string> { throw pendiente(); }
export async function saveCover(_input: Uint8Array): Promise<string> { throw pendiente(); }
export async function storeUpload(): Promise<string> { throw pendiente(); }
export async function readPhoto(): Promise<Buffer> { throw new HTTPException(404, { message: "Sin foto" }); }
export async function deletePhoto(_key: string) {}
