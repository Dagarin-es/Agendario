/** «fetch» con la red de Android (sin las restricciones de la web), con lo justo que usan lib/linkpreview y routes/geo (buscador de direcciones). */
import { CapacitorHttp } from "@capacitor/core";

// Al guardar se vuelve a leer la página que ya se leyó para la vista previa: se recuerda un par de minutos
const recientes = new Map<string, { hora: number; respuesta: ReturnType<typeof pedir> }>();

export function fetch(url: URL | string, init: { headers?: Record<string, string> } = {}) {
  const clave = String(url);
  const ya = recientes.get(clave);
  if (ya && Date.now() - ya.hora < 120_000) return ya.respuesta;
  const respuesta = pedir(url, init);
  recientes.set(clave, { hora: Date.now(), respuesta });
  if (recientes.size > 6) recientes.delete(recientes.keys().next().value!);
  respuesta.then((r) => r.status >= 400 && recientes.delete(clave), () => recientes.delete(clave));
  return respuesta;
}

async function pedir(url: URL | string, init: { headers?: Record<string, string> }) {
  const r = await CapacitorHttp.request({
    url: String(url),
    method: "GET",
    headers: init.headers,
    responseType: "arraybuffer",
    disableRedirects: true, // lib/linkpreview las sigue una a una, comprobando cada dirección
    connectTimeout: 8000,
    readTimeout: 12000,
  });
  const headers = new Headers();
  for (const [k, v] of Object.entries(r.headers ?? {})) {
    try { headers.set(k, v); } catch { /* cabecera rara */ }
  }
  const texto = typeof r.data === "string" ? r.data : JSON.stringify(r.data ?? "");
  let datos: Uint8Array;
  try {
    datos = Uint8Array.from(atob(texto.replace(/\s/g, "")), (c) => c.charCodeAt(0));
  } catch {
    datos = new TextEncoder().encode(texto);
  }
  // Lo justo de una respuesta de fetch: lo que usan lib/linkpreview (body) y routes/geo (json, cancel)
  const body = { async *[Symbol.asyncIterator]() { yield datos; }, cancel: async () => undefined };
  return { status: r.status, ok: r.status >= 200 && r.status < 300, headers, body, json: async () => JSON.parse(new TextDecoder().decode(datos)) as unknown };
}
