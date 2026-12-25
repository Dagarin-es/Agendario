import { iosNotices } from "./iosSystem";
import { getCallLog } from "./native";
import { isIOS } from "./platform";

/** Notificaciones de regalos en este móvil (Ajustes › Avisos). */
export interface GiftAlerts {
  regalos: boolean;
  plazos: number[]; // días antes: 30, 15 y 7
  semana: boolean; // cada día de la semana del cumpleaños, si falta el regalo
  felicitar: boolean; // el mismo día, a las 9:00, con botones para felicitar
}

const KEY = "agendario-avisos-regalos";

export function giftAlerts(): GiftAlerts {
  const base: GiftAlerts = { regalos: true, plazos: [30, 15, 7], semana: true, felicitar: true };
  try {
    return { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<GiftAlerts>) };
  } catch {
    return base;
  }
}

export function saveGiftAlerts(c: GiftAlerts) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* sin almacenamiento */
  }
  if (isIOS) {
    void iosNotices.set({ regalos: JSON.stringify(c) }).then(() => window.dispatchEvent(new Event("agendario-notificaciones"))).catch(() => undefined);
    return;
  }
  void getCallLog()?.setGiftAlerts?.({ config: JSON.stringify(c) }).catch(() => undefined);
}
