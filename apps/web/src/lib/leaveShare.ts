import type { NavigateFunction } from "react-router";
import { nativeApi } from "./native";
import { isApp } from "./platform";

/**
 * Fin de «Compartir → Agendario». En la app: aviso breve (si se ha guardado), Agendario queda en la pantalla
 * principal y se vuelve a la app o la web desde la que se compartió. En el navegador, se va a `destino`.
 */
export function leaveShare(nav: NavigateFunction, destino: string, aviso?: string) {
  if (!isApp || !nativeApi.leaveApp) return void nav(destino, { replace: true });
  nav("/", { replace: true });
  void nativeApi.leaveApp(aviso).catch(() => nav(destino, { replace: true }));
}
