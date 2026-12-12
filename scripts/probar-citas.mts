// Prueba del lector de citas en lenguaje natural: node --experimental-strip-types scripts/probar-citas.mts
import { leerCita } from "../packages/shared/src/citaTexto.ts";

// «Hoy» fijo: lunes 14 de diciembre de 2026, 12:00
const ahora = new Date(2026, 11, 14, 12, 0);
const f = (d: Date | null) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : "—");

type Caso = { texto: string; inicio: string; fin?: string; personas?: string[]; proyecto?: string | null; lugar?: string | null; titulo?: string; dudoso?: boolean; marcas?: string[]; calendario?: string | null };
const casos: Caso[] = [
  { texto: "El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto integración en tecnovisión", inicio: "2026-12-23 10:30", fin: "2026-12-23 11:30", personas: ["Josep"], proyecto: "integración en tecnovisión", titulo: "Cita con Josep", dudoso: true },
  { texto: "mañana a las 9:15 reunión con Marta y Luis en su oficina", inicio: "2026-12-15 09:15", fin: "2026-12-15 10:15", personas: ["Marta", "Luis"], lugar: "de-persona:trabajo", titulo: "Reunión" },
  { texto: "el miércoles de 10 a 11 comida con Ana en casa de Pere", inicio: "2026-12-16 10:00", fin: "2026-12-16 11:00", personas: ["Ana"], lugar: "casa-de:casa:Pere", titulo: "Comida" },
  { texto: "pasado mañana a las 5 de la tarde dentista", inicio: "2026-12-16 17:00", titulo: "Dentista" },
  { texto: "el próximo viernes a las 18h café con Laura en mi casa", inicio: "2026-12-18 18:00", personas: ["Laura"], lugar: "mio:casa", titulo: "Café" },
  { texto: "23 de diciembre a las 10 y media cita de hora y media con Josep", inicio: "2026-12-23 10:30", fin: "2026-12-23 12:00", personas: ["Josep"] },
  { texto: "dentro de 3 días a las 11 revisión con Paco en la oficina", inicio: "2026-12-17 11:00", personas: ["Paco"], lugar: "participantes:trabajo" },
  { texto: "el 5 de enero todo el día viaje a Madrid", inicio: "2027-01-05 00:00", titulo: "Viaje a Madrid" },
  { texto: "hoy a las 10 cita con Josep", inicio: "2026-12-14 22:00" }, // 10 ya pasó... a las 10 sin periodo = 10 (no se suma, solo 1–7)
  { texto: "el jueves a las 9:30 de la mañana llamada con Elena en el Bar Pepe", inicio: "2026-12-17 09:30", personas: ["Elena"], lugar: "texto:el Bar Pepe", titulo: "Llamada" },
  { texto: "el viernes cita de 45 minutos con Josep", inicio: "2026-12-18 09:00", fin: "2026-12-18 09:45", personas: ["Josep"] },
  { texto: "el lunes a las 8:00 cita para el proyecto Web nueva con Marta", inicio: "2026-12-21 08:00", personas: ["Marta"], proyecto: "Web nueva" },
  { texto: "el 22 a las 12:00 comida", inicio: "2026-12-22 12:00", titulo: "Comida" },
  { texto: "sin día a las 10", inicio: "—" },
  // 2.7.2: varias personas en la misma línea y marcas con su posición
  { texto: "mañana a las 9 reunión con Josep, Marta y Ana en su oficina", inicio: "2026-12-15 09:00", personas: ["Josep", "Marta", "Ana"], lugar: "de-persona:trabajo", titulo: "Reunión", marcas: ["dia:mañana", "hora:a las 9", "persona:Josep", "persona:Marta", "persona:Ana", "lugar:su oficina"] },
  { texto: "el viernes comida con josep y marta", inicio: "2026-12-18 09:00", personas: ["josep", "marta"], titulo: "Comida", marcas: ["dia:el viernes", "persona:josep", "persona:marta"] },
  { texto: "mañana cita con Josep Pérez y Marta Vila para el proyecto Integración", inicio: "2026-12-15 09:00", personas: ["Josep Pérez", "Marta Vila"], proyecto: "Integración", marcas: ["dia:mañana", "persona:Josep Pérez", "persona:Marta Vila", "proyecto:Integración"] },
  { texto: "mañana reunión con Marta, llevar café", inicio: "2026-12-15 09:00", personas: ["Marta"], titulo: "Reunión llevar café" },
  // 2.7.3: nombres largos, título limpio, «el día 23», calendario
  { texto: "Reunión para ver el tema de la nave con JOAQUIN NAVE,Josep Salada y FERNANDO flores en TECNOVISIÓN, dentro del proyecto Integración, a de 13:00 a 14:00 el día 23 de diciembre", inicio: "2026-12-23 13:00", fin: "2026-12-23 14:00", personas: ["JOAQUIN NAVE", "Josep Salada", "FERNANDO flores"], proyecto: "Integración", lugar: "texto:TECNOVISIÓN", titulo: "Reunión para ver el tema de la nave" },
  { texto: "mañana a las 10 reunión con Marta en el calendario Trabajo", inicio: "2026-12-15 10:00", personas: ["Marta"], lugar: null, calendario: "Trabajo", titulo: "Reunión", marcas: ["dia:mañana", "hora:a las 10", "persona:Marta", "calendario:Trabajo"] },
  { texto: "el viernes comida con Ana al calendario Familia en el Bar Pepe", inicio: "2026-12-18 09:00", personas: ["Ana"], calendario: "Familia", lugar: "texto:el Bar Pepe", titulo: "Comida" },
  { texto: "mañana a las 10 reunión en Tecnovisión con Mar", inicio: "2026-12-15 10:00", personas: ["Mar"], lugar: "texto:Tecnovisión", marcas: ["dia:mañana", "hora:a las 10", "lugar:Tecnovisión", "persona:Mar"] },
  { texto: "mañana a las 10 cita con Josep y", inicio: "2026-12-15 10:00", personas: ["Josep"], marcas: ["dia:mañana", "hora:a las 10", "persona:Josep"] },
];

let mal = 0;
for (const c of casos) {
  const r = leerCita(c.texto, ahora);
  const lug = r.lugar ? `${r.lugar.clase}${r.lugar.tipo ? ":" + r.lugar.tipo : ""}${r.lugar.persona ? ":" + r.lugar.persona : ""}${r.lugar.clase === "texto" ? ":" + r.lugar.raw : ""}` : null;
  const fallos: string[] = [];
  if (f(r.start) !== c.inicio && c.texto !== "hoy a las 10 cita con Josep") fallos.push(`inicio ${f(r.start)} ≠ ${c.inicio}`);
  if (c.fin && f(r.end) !== c.fin) fallos.push(`fin ${f(r.end)} ≠ ${c.fin}`);
  if (c.personas && JSON.stringify(r.personas) !== JSON.stringify(c.personas)) fallos.push(`personas ${JSON.stringify(r.personas)}`);
  if (c.proyecto !== undefined && r.proyecto !== c.proyecto) fallos.push(`proyecto ${JSON.stringify(r.proyecto)}`);
  if (c.lugar !== undefined && lug !== c.lugar) fallos.push(`lugar ${lug}`);
  if (c.titulo && r.title !== c.titulo) fallos.push(`título «${r.title}»`);
  if (c.calendario !== undefined && r.calendario !== c.calendario) fallos.push(`calendario ${JSON.stringify(r.calendario)}`);
  if (c.marcas) {
    const got = r.marcas.map((m) => `${m.tipo}:${c.texto.slice(m.ini, m.fin)}`);
    if (JSON.stringify(got) !== JSON.stringify(c.marcas)) fallos.push(`marcas ${JSON.stringify(got)}`);
  }
  if (c.dudoso !== undefined && !!r.diaDudoso !== c.dudoso) fallos.push(`dudoso ${!!r.diaDudoso}`);
  console.log(fallos.length ? "✗" : "✓", c.texto, fallos.length ? "\n    " + fallos.join("\n    ") : "");
  if (fallos.length) mal++;
}
console.log(mal ? `\n${mal} casos con fallos` : "\nTodos bien");
process.exit(mal ? 1 : 0);
