/** Lo justo de tar (formato ustar) y gzip para que la copia de Lite tenga la misma forma que la de Agendario. */
export type Fichero = { nombre: string; datos: Uint8Array };

const texto = new TextEncoder();
const leer = new TextDecoder();

function cabecera(nombre: string, largo: number, fecha: number) {
  const b = new Uint8Array(512);
  const poner = (s: string, en: number) => b.set(texto.encode(s), en);
  const octal = (n: number, ancho: number) => n.toString(8).padStart(ancho - 1, "0");
  if (texto.encode(nombre).length > 100) throw new Error(`Nombre demasiado largo para la copia: ${nombre}`);
  poner(nombre, 0);
  poner("0000644", 100);
  poner("0000000", 108);
  poner("0000000", 116);
  poner(octal(largo, 12), 124);
  poner(octal(fecha, 12), 136);
  poner("        ", 148);
  poner("0", 156);
  poner("ustar", 257);
  poner("00", 263);
  const suma = b.reduce((a, x) => a + x, 0);
  poner(`${suma.toString(8).padStart(6, "0")}\0 `, 148);
  return b;
}

export function empaquetar(ficheros: Fichero[]): Blob {
  const fecha = Math.floor(Date.now() / 1000);
  const partes: Uint8Array[] = [];
  for (const f of ficheros) {
    partes.push(cabecera(f.nombre, f.datos.length, fecha), f.datos);
    if (f.datos.length % 512) partes.push(new Uint8Array(512 - (f.datos.length % 512)));
  }
  partes.push(new Uint8Array(1024));
  return new Blob(partes as BlobPart[]);
}

export function desempaquetar(tar: Uint8Array): Map<string, Uint8Array> {
  const campo = (en: number, largo: number) => leer.decode(tar.subarray(en, en + largo)).split("\0")[0]!;
  const salida = new Map<string, Uint8Array>();
  for (let p = 0; p + 512 <= tar.length && tar[p] !== 0; ) {
    const nombre = campo(p, 100);
    const largo = parseInt(campo(p + 124, 12).trim() || "0", 8);
    const tipo = tar[p + 156];
    if (tipo === 0 || tipo === 48) salida.set(nombre, tar.subarray(p + 512, p + 512 + largo));
    p += 512 + Math.ceil(largo / 512) * 512;
  }
  return salida;
}

const pasar = async (origen: Blob, filtro: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(origen.stream().pipeThrough(filtro)).arrayBuffer());

export const comprimir = (b: Blob) => pasar(b, new CompressionStream("gzip"));
export const descomprimir = (b: Uint8Array) => pasar(new Blob([b as BlobPart]), new DecompressionStream("gzip"));
