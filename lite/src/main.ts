/** Arranque de Agendario Lite: primero la base de datos del móvil, después la misma interfaz de Agendario. */
import { Buffer } from "buffer";

globalThis.Buffer ??= Buffer; // el lector de .vcf del servidor lo usa

const raiz = document.getElementById("root")!;
raiz.innerHTML = '<p style="padding:3rem 1rem;text-align:center;opacity:.6">Abriendo tu agenda…</p>';

try {
  const { motor } = await import("./motor/app");
  const { setLocalBackend } = await import("../../apps/web/src/lib/api");
  const { programarAvisos } = await import("../../apps/web/src/lib/liteAvisos");
  const { huboCambios } = await import("../../apps/web/src/lib/liteDrive");
  // Solo al preparar las capturas de la web y el manual (VITE_CAPTURAS): permite cargar datos inventados
  if (import.meta.env.VITE_CAPTURAS) Object.assign(window, { __motor: motor });
  setLocalBackend(async (url, init) => {
    const res = await motor.request(url, init);
    // Cualquier cambio (un cumpleaños, un regalo, un aviso) vuelve a programar las notificaciones
    if (init?.method && init.method !== "GET" && res.ok) {
      programarAvisos();
      if (!url.includes("/lite/")) huboCambios(); // la copia automática solo se hace si hay algo nuevo
    }
    return res;
  });
  const { servirImagenes } = await import("./imagenes");
  servirImagenes(async (url) => motor.request(url));
  const { ponerCoral } = await import("../../apps/web/src/lib/liteColor");
  await ponerCoral((url, init) => motor.request(url, init));
  void navigator.storage?.persist?.(); // que Android no borre la agenda si le falta sitio
  await import("../../apps/web/src/main");
  programarAvisos(3000);
} catch (e) {
  console.error(e);
  raiz.textContent = `No se ha podido abrir la agenda: ${(e as Error).message}`;
}
