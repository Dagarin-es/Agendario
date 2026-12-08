/** «fetch» con la red de Android (sin las restricciones de la web), con lo justo que usa lib/linkpreview. */
import { CapacitorHttp } from "@capacitor/core";

export async function fetch(url: URL | string, init: { headers?: Record<string, string> } = {}) {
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
  return { status: r.status, ok: r.status >= 200 && r.status < 300, headers, body: [datos] };
}
