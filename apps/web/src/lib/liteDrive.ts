/** Lite: copias en la carpeta oculta de la app en Google Drive. */
import { registerPlugin } from "@capacitor/core";
import { api, postFile } from "./api";

const nativo = registerPlugin<{
  token(o: { preguntar: boolean }): Promise<{ token: string }>;
  olvidar(o: { token: string }): Promise<void>;
}>("Drive");

export type Cada = "dia" | "semana" | "mes" | "no";
/** Se queda en este móvil: no viaja en las copias (lleva la contraseña). */
export type Ajustes = { cuenta: string; clave?: string; cada: Cada; guardar: number; ultima?: string };
export type Copia = { id: string; name: string; size?: string; createdTime: string };

const AJUSTES = "agendario-lite-drive";
const CAMBIOS = "agendario-lite-cambios";

export const leerAjustes = (): Ajustes | null => {
  try {
    return JSON.parse(localStorage.getItem(AJUSTES) ?? "null") as Ajustes | null;
  } catch {
    return null;
  }
};
export function guardarAjustes(a: Ajustes | null) {
  if (a) localStorage.setItem(AJUSTES, JSON.stringify(a));
  else localStorage.removeItem(AJUSTES);
  window.dispatchEvent(new Event("agendario-copia"));
}
export const huboCambios = () => localStorage.setItem(CAMBIOS, new Date().toISOString());

const DIAS: Record<Cada, number> = { dia: 1, semana: 7, mes: 30, no: Infinity };

/** ¿Toca copia automática? Solo si ha pasado el plazo y ha cambiado algo desde la última. */
export async function tocaCopia(): Promise<Ajustes | null> {
  const a = leerAjustes();
  if (!a?.clave || a.cada === "no") return null;
  if (a.ultima) {
    if (Date.now() - new Date(a.ultima).getTime() < DIAS[a.cada] * 86_400_000) return null;
    if ((localStorage.getItem(CAMBIOS) ?? "") <= a.ultima) return null;
  }
  // Una agenda vacía (móvil nuevo sin recuperar todavía) no debe ocupar el sitio de las copias buenas
  const { contactos } = await api.get<{ contactos: number }>("/lite/copia/estado");
  return contactos ? a : null;
}

async function pedir(url: string, init: RequestInit = {}, preguntar = false, repetir = true): Promise<Response> {
  const { token } = await nativo.token({ preguntar });
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } }).catch(() => {
    throw new Error("No hay conexión a internet");
  });
  if (res.status === 401 && repetir) {
    await nativo.olvidar({ token });
    return pedir(url, init, preguntar, false);
  }
  if (!res.ok) {
    const d = (await res.json().catch(() => ({}))) as { error?: { message?: string; errors?: { reason?: string }[] } };
    if (d.error?.errors?.[0]?.reason === "storageQuotaExceeded") throw new Error("Tu Google Drive está lleno");
    throw new Error(`Google Drive ha respondido con un error (${res.status}${d.error?.message ? `: ${d.error.message}` : ""})`);
  }
  return res;
}

const DRIVE = "https://www.googleapis.com/drive/v3";

/** Muestra la ventana de Google y devuelve el correo de la cuenta elegida. */
export async function conectar(): Promise<string> {
  const res = await pedir(`${DRIVE}/about?fields=user(emailAddress)`, {}, true);
  return ((await res.json()) as { user?: { emailAddress?: string } }).user?.emailAddress ?? "tu cuenta de Google";
}

export async function desconectar() {
  try {
    const { token } = await nativo.token({ preguntar: false });
    await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token }) });
    await nativo.olvidar({ token });
  } catch {
    // sin conexión o ya sin permiso: basta con olvidarlo aquí
  }
  guardarAjustes(null);
}

export async function listaCopias(): Promise<Copia[]> {
  const res = await pedir(`${DRIVE}/files?spaces=appDataFolder&pageSize=100&orderBy=createdTime%20desc&fields=files(id,name,size,createdTime)`);
  return ((await res.json()) as { files: Copia[] }).files.filter((f) => f.name.startsWith("agendario-lite-"));
}

export const borrarCopia = (id: string) => pedir(`${DRIVE}/files/${id}`, { method: "DELETE" }).then(() => undefined);

export async function bajarCopia(c: Copia): Promise<File> {
  const res = await pedir(`${DRIVE}/files/${c.id}?alt=media`);
  return new File([await res.blob()], c.name);
}

function enviar(url: string, blob: Blob, avance: (p: number) => void, parar: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.upload.onprogress = (e) => e.lengthComputable && avance(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(`Google Drive no ha aceptado la copia (${x.status})`)));
    x.onerror = () => reject(new Error("Se ha cortado la conexión mientras subía"));
    x.onabort = () => reject(new DOMException("Cancelada", "AbortError"));
    parar.addEventListener("abort", () => x.abort());
    x.send(blob);
  });
}

/** Crea la copia, la sube y borra las que sobren. `avance` va de 0 a 1. */
export async function copiarEnDrive(avance: (p: number) => void, parar: AbortSignal) {
  const a = leerAjustes();
  if (!a?.clave) throw new Error("Falta la contraseña de las copias");
  const seguir = () => {
    if (parar.aborted) throw new DOMException("Cancelada", "AbortError");
  };
  const empezada = new Date().toISOString();
  await pedir(`${DRIVE}/about?fields=user`); // si falta permiso o conexión, se sabe antes de preparar nada
  seguir();
  const paso = (e: Event) => avance((e as CustomEvent<number>).detail * 0.6);
  window.addEventListener("agendario-copia-paso", paso);
  let copia: { blob: Blob; name: string };
  try {
    copia = await postFile("/lite/copia", { password: a.clave }, "agendario-lite.tar.gz.age");
  } finally {
    window.removeEventListener("agendario-copia-paso", paso);
  }
  seguir();
  const inicio = await pedir("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/octet-stream", "X-Upload-Content-Length": String(copia.blob.size) },
    body: JSON.stringify({ name: copia.name, parents: ["appDataFolder"] }),
  });
  const destino = inicio.headers.get("Location");
  if (!destino) throw new Error("Google Drive no ha dicho dónde subir la copia");
  seguir();
  await enviar(destino, copia.blob, (p) => avance(0.6 + p * 0.4), parar);
  guardarAjustes({ ...leerAjustes()!, ultima: empezada });
  localStorage.setItem("agendario-lite-ultima-copia", empezada);
  // Las que sobran, de la más antigua en adelante. Si falla, la copia ya está hecha
  try {
    for (const vieja of (await listaCopias()).slice(Math.max(1, a.guardar))) await borrarCopia(vieja.id);
  } catch (e) {
    console.warn("Copias antiguas:", e);
  }
  avance(1);
}
