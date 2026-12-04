import { lazy, type ComponentType } from "react";

const KEY = "agendario-recargado";

/** ¿Se puede recargar para traer los ficheros nuevos? Como mucho una vez por minuto (nunca en bucle). */
export function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 60_000 || navigator.onLine === false) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Como `lazy`, pero si el trozo no carga (corte de red, o la web se actualizó y el fichero viejo ya
 * no está) lo reintenta y, si sigue fallando, recarga la página una sola vez.
 */
export function lazyRetry<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await load();
    } catch {
      await new Promise((r) => setTimeout(r, 800));
      try {
        return await load();
      } catch (e) {
        if (reloadOnce()) return new Promise<{ default: T }>(() => undefined);
        throw e;
      }
    }
  });
}
