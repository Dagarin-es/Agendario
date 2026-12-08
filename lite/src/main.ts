/** Arranque de Agendario Lite: primero la base de datos del móvil, después la misma interfaz de Agendario. */
import { Buffer } from "buffer";

globalThis.Buffer ??= Buffer; // el lector de .vcf del servidor lo usa

const raiz = document.getElementById("root")!;
raiz.innerHTML = '<p style="padding:3rem 1rem;text-align:center;opacity:.6">Abriendo tu agenda…</p>';

try {
  const { motor } = await import("./motor/app");
  const { setLocalBackend } = await import("../../apps/web/src/lib/api");
  setLocalBackend(async (url, init) => motor.request(url, init));
  const { servirImagenes } = await import("./imagenes");
  servirImagenes(async (url) => motor.request(url));
  void navigator.storage?.persist?.(); // que Android no borre la agenda si le falta sitio
  await import("../../apps/web/src/main");
} catch (e) {
  console.error(e);
  raiz.textContent = `No se ha podido abrir la agenda: ${(e as Error).message}`;
}
