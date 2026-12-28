/**
 * Sustituye a apps/server/src/lib/photos: mismos tamaños y mismas claves, pero la imagen se reduce con el lienzo
 * del navegador y se guarda en un almacén aparte del móvil (fuera de la base de datos, que se carga entera en memoria).
 */
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { createStore, delMany, entries, get, setMany } from "idb-keyval";
import { canvasBlob } from "../../../apps/web/src/lib/canvasBlob";

export type PhotoSize = "full" | "thumb" | "original";
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const photoType = (key: string) => (key.endsWith("-png") ? "image/png" : "image/jpeg");
export const vcardPhotoType = (data: Uint8Array) => (data[0] === 0x89 && data[1] === 0x50 ? "PNG" : "JPEG");

const almacen = createStore("agendario-lite-fotos", "fotos");
const clave = (key: string, size: PhotoSize) => `${key}/${size}`;

// Para la copia de seguridad: todas las fotos, con su clave «<foto>/<full|thumb>»
export const todasLasFotos = () => entries<string, Blob>(almacen);
export const guardarFotos = (fotos: [string, Blob][]) => setMany(fotos, almacen);
export const borrarFotos = (claves: string[]) => delMany(claves, almacen);
const nuevaClave = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

const lienzo = (w: number, h: number) => {
  const c = document.createElement("canvas"); // no OffscreenCanvas: ver canvasBlob
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  return { c, g };
};
const abrir = (input: Uint8Array) => createImageBitmap(new Blob([input as BlobPart]), { imageOrientation: "from-image" });

function transparente(img: ImageBitmap) {
  const k = Math.min(1, 256 / Math.max(img.width, img.height));
  const { c, g } = lienzo(img.width * k, img.height * k);
  g.drawImage(img, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < px.length; i += 4) if (px[i]! < 250) return true;
  return false;
}

/** Reduce hasta que quepa en `max` × `max` (sin ampliar) y la devuelve en JPEG sobre blanco. */
function dentro(img: ImageBitmap, max: number, calidad: number) {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const { c, g } = lienzo(img.width * k, img.height * k);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return canvasBlob(c, "image/jpeg", calidad);
}

/** Sin recortar ni fondo (para los originales con transparencia). */
function canvasEntero(img: ImageBitmap, max: number, tipo: "image/png") {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const { c, g } = lienzo(img.width * k, img.height * k);
  g.drawImage(img, 0, 0, c.width, c.height);
  return canvasBlob(c, tipo);
}

/** Cuadrada y recortada por el centro (miniatura de las listas). */
function cuadrada(img: ImageBitmap, lado: number, calidad: number) {
  const s = Math.min(img.width, img.height);
  const { c, g } = lienzo(lado, lado);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, lado, lado);
  g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, lado, lado);
  return canvasBlob(c, "image/jpeg", calidad);
}

/** Logotipo con transparencia: centrado en un cuadrado con margen, en PNG. */
function logo(img: ImageBitmap, lado: number) {
  const k = (lado * 0.8) / Math.max(img.width, img.height);
  const { c, g } = lienzo(lado, lado);
  g.drawImage(img, (lado - img.width * k) / 2, (lado - img.height * k) / 2, img.width * k, img.height * k);
  return canvasBlob(c, "image/png");
}

export async function savePhoto(input: Uint8Array): Promise<string> {
  const img = await abrir(input);
  try {
    const png = transparente(img);
    const key = nuevaClave() + (png ? "-png" : "");
    const full = await (png ? logo(img, 512) : dentro(img, 1024, 0.85));
    const thumb = await (png ? logo(img, 256) : cuadrada(img, 256, 0.8));
    // Original (hasta 4096 px) solo para «Descargar foto» y para reutilizarla en otro contacto
    const original = await (png ? canvasEntero(img, 4096, "image/png") : dentro(img, 4096, 0.92));
    await setMany([[clave(key, "full"), full], [clave(key, "thumb"), thumb], [clave(key, "original"), original]], almacen);
    return key;
  } finally {
    img.close();
  }
}

export async function saveCover(input: Uint8Array): Promise<string> {
  const img = await abrir(input);
  try {
    const key = "cv" + nuevaClave();
    await setMany([[clave(key, "full"), await dentro(img, 1600, 0.82)], [clave(key, "thumb"), await dentro(img, 800, 0.78)]], almacen);
    return key;
  } finally {
    img.close();
  }
}

export async function storeUpload(ctx: Context, save: (b: Buffer) => Promise<string> = savePhoto): Promise<string> {
  const file = (await ctx.req.parseBody())["photo"];
  if (!(file instanceof File)) throw new HTTPException(400, { message: "Falta el campo 'photo'" });
  if (file.size > MAX_UPLOAD_BYTES) throw new HTTPException(413, { message: "La imagen es demasiado grande" });
  try {
    return await save(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    console.error(e);
    throw new HTTPException(400, { message: "No es una imagen válida" });
  }
}

export async function readPhoto(key: string, size: PhotoSize): Promise<Buffer> {
  // Las fotos guardadas antes de la 2.0 no tienen original: se sirve la grande
  const blob = (await get<Blob>(clave(key, size), almacen)) ?? (size === "original" ? await get<Blob>(clave(key, "full"), almacen) : undefined);
  if (!blob) throw new HTTPException(404, { message: "Sin foto" });
  return Buffer.from(await blob.arrayBuffer());
}

export async function deletePhoto(key: string) {
  await delMany([clave(key, "full"), clave(key, "thumb"), clave(key, "original")], almacen);
}

/** Copia independiente de una foto o portada (otra clave): para reutilizarla en otro contacto. */
export async function copyPhoto(key: string): Promise<string> {
  const next = (key.startsWith("cv") ? "cv" : "") + nuevaClave() + (key.endsWith("-png") ? "-png" : "");
  const sizes = ["full", "thumb", "original"] as const;
  const blobs = await Promise.all(sizes.map((s) => get<Blob>(clave(key, s), almacen)));
  if (!blobs[0]) throw new Error("Sin foto");
  await setMany(sizes.flatMap((s, i) => (blobs[i] ? [[clave(next, s), blobs[i]] as [string, Blob]] : [])), almacen);
  return next;
}

/** JPEG de hasta `max` px (vista previa de un enlace, sin guardarlo). */
export async function reducir(input: Uint8Array, max: number): Promise<Buffer> {
  const img = await abrir(input);
  try {
    return Buffer.from(await (await dentro(img, max, 0.8)).arrayBuffer());
  } finally {
    img.close();
  }
}
