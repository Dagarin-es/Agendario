/** Lite: el coral es su color. Se pone una sola vez (también al actualizar una beta); después manda lo que elijas. */
import { clear, createStore } from "idb-keyval";

const HECHO = "agendario-lite-coral";

export async function ponerCoral(pedir: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  if (localStorage.getItem(HECHO)) return;
  const prefs = (await (await pedir("/api/prefs")).json()) as Record<string, unknown>;
  const res = await pedir("/api/prefs", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...prefs, colorTheme: "coral" }) });
  if (!res.ok) return;
  localStorage.setItem("agendario-color", "coral");
  // Lo que la pantalla tenía guardado aún dice el color de antes
  await clear(createStore("agendario-cache", "queries"));
  localStorage.setItem(HECHO, "1");
}
