/** Cliente mínimo de la API. En la web usa la cookie de sesión; en la app de Android, un token. */
import { apiBase, apiUrl, getToken, isApp, isLite } from "./platform";
import { enqueue, flushQueue, getOfflineState, offlineGet, queueLabel, saveSnapshot, saveTagsCache, setOffline, snapshotAge, upsertDetail, type QueuedChange } from "./offline";

function headers(json: boolean): Record<string, string> {
  const h: Record<string, string> = {};
  if (json) h["Content-Type"] = "application/json";
  if (isApp) {
    h["X-Agendario-Client"] = "app";
    const t = getToken();
    if (t) h.Authorization = `Bearer ${t}`;
  }
  return h;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Sin conexión (o el servidor no responde): no es un error del servidor. */
export class OfflineError extends Error {}

/** Lite: las peticiones no salen a la red, las atiende el motor que va dentro de la app. */
let localBackend: ((url: string, init: RequestInit) => Promise<Response>) | null = null;
export const setLocalBackend = (f: typeof localBackend) => { localBackend = f; };
const http = (url: string, init: RequestInit) => (localBackend ?? fetch)(url, init);

async function send(method: string, path: string, body?: unknown) {
  const isForm = body instanceof FormData;
  try {
    const res = await http(`${apiBase()}${path}`, {
      method,
      credentials: isApp ? "omit" : "same-origin",
      headers: headers(!!body && !isForm),
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      // Las subidas de archivos (adjuntos de hasta 25 MB) pueden tardar con datos móviles
      signal: localBackend ? undefined : AbortSignal.timeout(isForm ? 300_000 : method === "GET" && path.includes("offline-snapshot") ? 120_000 : 20_000),
    });
    // Un proxy delante (Nginx Proxy Manager) responde 502/503/504 si Agendario no está: es como no tener conexión
    if (res.status >= 502 && res.status <= 504) throw new OfflineError("El servidor no responde");
    setOffline(false);
    return res;
  } catch (e) {
    if (e instanceof OfflineError || e instanceof TypeError || (e as Error).name === "TimeoutError" || (e as Error).name === "AbortError") {
      setOffline(true);
      throw new OfflineError("Sin conexión con el servidor");
    }
    throw e;
  }
}


/** Saca un texto legible del error del servidor (puede ser un texto o un objeto de zod). */
function errorText(data: unknown, status: number): string {
  const d = data as { error?: unknown; issues?: { message?: string; path?: unknown[] }[] } | undefined;
  if (typeof d?.error === "string") return d.error;
  let issues = d?.issues;
  if (!issues && d?.error && typeof d.error === "object") {
    const e = d.error as { issues?: typeof issues; message?: unknown };
    issues = e.issues;
    if (!issues && typeof e.message === "string") {
      try { const parsed = JSON.parse(e.message); if (Array.isArray(parsed)) issues = parsed; } catch { /* no era JSON */ }
    }
  }
  const first = issues?.[0];
  if (first) {
    const campo = String(first.path?.[0] ?? "");
    const nombres: Record<string, string> = { title: "el título", url: "el enlace", notes: "las notas", priceCents: "el precio", name: "el nombre" };
    const donde = nombres[campo] ? ` (${nombres[campo]})` : "";
    return `Revisa los datos${donde}: ${first.message ?? "hay un valor no válido"}`;
  }
  return `Error ${status}`;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await send(method, path, body);
  } catch (e) {
    if (!(e instanceof OfflineError)) throw e;
    if (method === "GET") {
      const saved = await offlineGet(path);
      if (saved !== undefined) return saved as T;
      throw new OfflineError("Sin conexión: esto no está guardado en el dispositivo");
    }
    const label = !(body instanceof FormData) ? queueLabel(method, path) : null;
    if (label) {
      return (await enqueue(method, path, body, label)) as T;
    }
    throw new OfflineError("Sin conexión: esto necesita conexión con el servidor");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, errorText(data, res.status));
  }
  // Tus etiquetas se guardan para poder elegirlas sin conexión
  if (method === "GET" && path === "/tags") void saveTagsCache(data);
  if (method === "GET" && /^\/contacts\/[0-9a-f-]{36}$/.test(path)) void upsertDetail(data as import("@agendario/shared").ContactDetail);
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>("GET", p),
  post: <T>(p: string, b?: unknown) => request<T>("POST", p, b ?? {}),
  put: <T>(p: string, b?: unknown) => request<T>("PUT", p, b ?? {}),
  patch: <T>(p: string, b?: unknown) => request<T>("PATCH", p, b ?? {}),
  del: <T = void>(p: string) => request<T>("DELETE", p),
};

export const photoUrl = (id: string, size: "thumb" | "full" = "thumb", v?: string) =>
  apiUrl(`/contacts/${id}/photo?size=${size}${v ? `&v=${encodeURIComponent(v)}` : ""}`);

export { apiUrl };

/** Pide con POST un fichero generado por el servidor. */
export async function postFile(path: string, body: unknown, fallbackName: string): Promise<{ blob: Blob; name: string }> {
  const res = await http(`${apiBase()}${path}`, {
    method: "POST",
    credentials: isApp ? "omit" : "same-origin",
    headers: headers(true),
    body: JSON.stringify(body),
  }).catch(() => {
    throw new OfflineError("Sin conexión: esto necesita conexión con el servidor");
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorText(data, res.status));
  }
  const cd = res.headers.get("Content-Disposition") ?? "";
  const utf = cd.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const name = (utf && decodeURIComponent(utf)) || cd.match(/filename="([^"]+)"/)?.[1] || fallbackName;
  return { blob: await res.blob(), name };
}

/** Guarda un fichero en las descargas del navegador. */
let saver: ((blob: Blob, name: string) => void) | null = null;
/** Lite: dentro de la app no hay «descargas»; quien se registre aquí pregunta qué hacer con el fichero. */
export const setSaver = (f: typeof saver) => { saver = f; };

export function saveBlob(blob: Blob, name: string) {
  if (saver) return saver(blob, name);
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Pide con GET un fichero (en Lite, los enlaces de exportar). */
export async function getFile(path: string, fallbackName: string) {
  const res = await http(`${apiBase()}${path}`, {});
  if (!res.ok) throw new Error("No se ha podido preparar el fichero");
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  return { blob: await res.blob(), name };
}

/** Descarga un fichero generado por una petición POST (p. ej. exportar una selección). */
export async function downloadPost(path: string, body: unknown, fallbackName: string) {
  const f = await postFile(path, body, fallbackName);
  saveBlob(f.blob, f.name);
}

// ---------- Modo sin conexión ----------

/** Descarga la copia de todas las fichas si tiene más de 6 horas (o si se pide). */
export async function refreshOfflineSnapshot(force = false) {
  if (isLite) return; // ya está todo en el móvil
  if (!force && (await snapshotAge()) < 6 * 3600_000) return;
  const snap = await request<{ at: string; details: import("@agendario/shared").ContactDetail[] }>("GET", "/contacts/offline-snapshot");
  if (snap?.details) await saveSnapshot(snap);
  await request("GET", "/tags").catch(() => undefined);
}

/** Envía los cambios hechos sin conexión. Devuelve cuántos se han enviado. */
export async function flushOfflineQueue() {
  return flushQueue(async (c: QueuedChange) => {
    try {
      const res = await send(c.method, c.path, c.body);
      if (res.ok || res.status === 404) return "ok";
      // 404: lo que se cambió ya no existe (se da por hecho). Otros códigos: se guarda con su motivo
      const data = await res.json().catch(() => ({}));
      const why = res.status === 409 ? "alguien lo cambió mientras tanto" : res.status === 403 ? "ya no tienes permiso para ese cambio" : res.status === 400 || res.status === 422 ? "los datos ya no eran válidos" : `el servidor lo rechazó (código ${res.status})`;
      const extra = errorText(data, res.status);
      return { rejected: extra && extra !== why ? `${why}: ${extra}` : why };
    } catch (e) {
      return e instanceof OfflineError ? "network" : { rejected: "error inesperado al enviarlo" };
    }
  });
}

export const isOfflineNow = () => getOfflineState().offline;
