import { config } from "../config.js";
import { getSetting, setSetting } from "./settings.js";

const KEY = "system.testMode";

/** Al arrancar: si el administrador lo ha cambiado en Ajustes, manda ese valor; si no, la variable MODO_PRUEBA. */
export async function loadTestMode() {
  const saved = await getSetting<boolean | null>(KEY, null);
  config.testMode = typeof saved === "boolean" ? saved : config.testModeEnv;
}

/** Se cambia en caliente: los programadores lo miran en cada vuelta, sin reiniciar. */
export async function setTestMode(on: boolean) {
  await setSetting(KEY, on);
  config.testMode = on;
  return on;
}
