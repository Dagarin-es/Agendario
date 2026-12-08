/**
 * Lo que los adjuntos usan de node:fs: cada «fichero» es una entrada en un almacén aparte del móvil
 * (fuera de la base de datos, que se carga entera en memoria). La futura copia de seguridad debe incluirlo.
 */
import { createStore, del, get, keys, set } from "idb-keyval";

const almacen = createStore("agendario-lite-adjuntos", "ficheros");

export async function mkdir(_ruta: string, _o?: unknown) {}
export async function writeFile(ruta: string, datos: Uint8Array) {
  await set(ruta, new Blob([datos as BlobPart]), almacen);
}
export async function readFile(ruta: string): Promise<Buffer> {
  const b = await get<Blob>(ruta, almacen);
  if (!b) throw new Error("No existe");
  return Buffer.from(await b.arrayBuffer());
}
export async function rm(ruta: string, _o?: unknown) {
  await del(ruta, almacen);
}
export async function readdir(carpeta: string): Promise<string[]> {
  const base = `${carpeta}/`;
  return (await keys(almacen)).map(String).filter((k) => k.startsWith(base)).map((k) => k.slice(base.length));
}
