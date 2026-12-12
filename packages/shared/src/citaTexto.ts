/**
 * 2.7.0 · Lector de citas escritas en lenguaje natural («El martes 23 a las 10:30 cita de 1 hora con Josep
 * para el proyecto Integración en Tecnovisión»). Es un lector local de reglas, sin IA ni red.
 *
 * Solo separa el texto en trozos: cuándo, cuánto dura, con quién, de qué proyecto y dónde. Buscar a las personas,
 * el proyecto y el lugar entre lo que hay en Agendario lo hace la pantalla con estos trozos.
 * Principio: lo que no se entiende se deja en blanco o se avisa en `avisos`; nunca se inventa.
 */

export type LugarClase =
  /** «en su casa / su trabajo / su oficina»: dirección de la persona de la cita */
  | "de-persona"
  /** «en casa de Josep»: dirección de esa persona */
  | "casa-de"
  /** «en mi casa / mi oficina»: dirección del propio usuario */
  | "mio"
  /** «en el trabajo / la oficina / casa»: de alguno de los participantes */
  | "participantes"
  /** cualquier otro: se busca entre los contactos y, si no, queda como texto */
  | "texto";

export interface LugarTexto {
  /** Lo que se escribió tras «en» */
  raw: string;
  clase: LugarClase;
  /** casa · trabajo (oficina y despacho cuentan como trabajo) */
  tipo?: "casa" | "trabajo";
  /** «casa de Josep» → «Josep» */
  persona?: string;
}

/** Trozo del texto que el lector ha entendido (posiciones en el texto original), para marcarlo en la línea. */
export interface Marca {
  tipo: "dia" | "hora" | "duracion" | "persona" | "proyecto" | "lugar" | "calendario";
  ini: number;
  fin: number;
  /** Solo personas: posición del nombre en `personas` */
  idx?: number;
}

export interface CitaTexto {
  title: string;
  /** Fecha y hora de inicio (hora local); null si no se entendió ningún día */
  start: Date | null;
  end: Date | null;
  allDay: boolean;
  /** Se pusieron las 9:00 porque no se dijo la hora */
  horaSupuesta: boolean;
  /** Duración que se usó (minutos) y si se dijo o es la de por defecto */
  duracionMin: number;
  duracionDicha: boolean;
  /** Nombres (o trozos de nombre) tras «con» */
  personas: string[];
  /** Todo lo que sigue a «proyecto» (puede incluir el lugar: «integración en tecnovisión») */
  proyecto: string | null;
  lugar: LugarTexto | null;
  /** Nombre del calendario donde anotarla: «en el calendario Trabajo» */
  calendario: string | null;
  /** «martes 23» no cuadra: opciones para preguntar */
  diaDudoso: { dia: string; numero: number; porDiaSemana: Date; porNumero: Date } | null;
  /** La fecha queda en el pasado */
  enPasado: boolean;
  avisos: string[];
  /** Lo entendido, con su posición en el texto (ordenado); no se solapan */
  marcas: Marca[];
}

const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const NUM: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30 };

/** Minúsculas y sin tildes, con la misma longitud que el original (para recortar por posición). */
const plano = (s: string) => Array.from(s, (c) => c.normalize("NFD")[0]!.toLowerCase()).join("");
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUM[s] ?? NaN);

/** Texto de trabajo: el original y su versión plana, de igual longitud. Lo reconocido se tapa con espacios. */
class Trabajo {
  o: string;
  n: string;
  readonly orig: string;
  marcas: Marca[] = [];
  constructor(o: string, n: string) {
    this.o = o;
    this.n = n;
    this.orig = o;
  }
  /** Apunta una marca recortando los espacios de los bordes. */
  marcar(tipo: Marca["tipo"], ini: number, fin: number, idx?: number) {
    while (ini < fin && /\s/.test(this.o[ini]!)) ini++;
    while (fin > ini && /\s/.test(this.o[fin - 1]!)) fin--;
    if (fin > ini) this.marcas.push(idx === undefined ? { tipo, ini, fin } : { tipo, ini, fin, idx });
  }
  /** Tapa con espacios lo reconocido (misma longitud). */
  tapar(ini: number, fin: number) {
    const blank = " ".repeat(fin - ini);
    this.o = this.o.slice(0, ini) + blank + this.o.slice(fin);
    this.n = this.n.slice(0, ini) + blank + this.n.slice(fin);
  }
  /** Busca `re` en la versión plana; si está, lo tapa (y lo marca, si se dice de qué tipo) y devuelve el resultado. */
  quitar(re: RegExp, tipo?: Marca["tipo"]): RegExpExecArray | null {
    const m = re.exec(this.n);
    if (!m) return null;
    if (tipo) this.marcar(tipo, m.index, m.index + m[0].length);
    this.tapar(m.index, m.index + m[0].length);
    return m;
  }
  /** Igual que `quitar`, pero devuelve el trozo ORIGINAL (con mayúsculas y tildes) de un grupo. */
  quitarGrupo(re: RegExp, g: number, tipo?: Marca["tipo"]): string | null {
    const m = re.exec(this.n);
    if (!m) return null;
    const ini = m.index + m[0].indexOf(m[g]!, 0);
    const txt = this.o.slice(ini, ini + m[g]!.length).trim();
    if (tipo) this.marcar(tipo, ini, ini + m[g]!.length);
    this.tapar(m.index, m.index + m[0].length);
    return txt;
  }
}

/** Hora suelta: «10:30», «10.30», «10», «10h», «10 y media», «10 y cuarto», «10 menos cuarto». */
function leerHora(s: string, periodo: "m" | "t" | "n" | null): { h: number; m: number; supuesta: boolean } | null {
  const t = s.trim().replace(/\s*h(oras?)?$/, "");
  let h: number, m = 0;
  let mm = /^(\d{1,2})[:.](\d{2})$/.exec(t);
  if (mm) { h = Number(mm[1]); m = Number(mm[2]); }
  else if ((mm = /^(\d{1,2}|[a-z]+)\s+y\s+(media|cuarto)$/.exec(t))) { h = num(mm[1]!); m = mm[2] === "media" ? 30 : 15; }
  else if ((mm = /^(\d{1,2}|[a-z]+)\s+menos\s+(cuarto|veinte|diez|cinco)$/.exec(t))) { h = num(mm[1]!) - 1; m = mm[2] === "cuarto" ? 45 : 60 - num(mm[2]!); }
  else if ((mm = /^(\d{1,2}|[a-z]+)$/.exec(t))) { h = num(mm[1]!); }
  else return null;
  if (!Number.isFinite(h) || h < 0 || h > 24 || m > 59) return null;
  let supuesta = false;
  if (periodo === "t" || periodo === "n") { if (h < 12) h += 12; }
  else if (periodo === "m") { if (h === 12) h = 0; }
  else if (h >= 1 && h <= 7) { h += 12; supuesta = true; } // «a las 5» = las cinco de la tarde (se avisa)
  if (h === 24) h = 0;
  return { h, m, supuesta };
}

const PERIODO = "(?:\\s+(?:de|por)\\s+la\\s+(manana|tarde|noche)|\\s+(?:de la\\s+)?(am|pm))?";
const HORA = "(\\d{1,2}[:.]\\d{2}(?:\\s*h(?:oras?)?)?|\\d{1,2}\\s*h(?:oras?)?\\b|(?:\\d{1,2}|[a-z]+)\\s+y\\s+(?:media|cuarto)|(?:\\d{1,2}|[a-z]+)\\s+menos\\s+(?:cuarto|veinte|diez|cinco)|\\d{1,2}(?![\\d:.]))";

function periodoDe(a?: string, b?: string): "m" | "t" | "n" | null {
  const p = a ?? b;
  if (!p) return null;
  return p === "manana" || p === "am" ? "m" : p === "tarde" || p === "pm" ? "t" : "n";
}

// Un nombre es una o más palabras hasta que empieza otra cosa («para», «del», «en», «a las», «el», «este», «esta», «que»)
const PARADA = "(?:para\\b|del\\s|en\\s|a\\s+las?\\s|el\\s|este\\s|esta\\s|que\\s)";
const PALABRA = `(?!${PARADA})[^\\s,;.]+`;
const RE_CON = new RegExp(`\\bcon\\s+(${PALABRA}(?:\\s+${PALABRA})*)`);
const RE_COMA = new RegExp(`^\\s*,\\s*(${PALABRA}(?:\\s+${PALABRA}){0,7})`);

export function leerCita(texto: string, ahora: Date = new Date()): CitaTexto {
  const w = new Trabajo(texto, plano(texto));
  const avisos: string[] = [];
  const hoy = dayStart(ahora);

  // ---- Todo el día
  const todoDia = !!w.quitar(/\b(?:todo el dia|dia completo)\b/, "dia");

  // ---- Hora (rango «de 10:30 a 11:30» o «a las 10:30»)
  let ini: { h: number; m: number; supuesta: boolean } | null = null;
  let fin: { h: number; m: number; supuesta: boolean } | null = null;
  const rango = w.quitar(new RegExp(`\\bde\\s+(?:las\\s+)?${HORA}${PERIODO}\\s+a\\s+(?:las\\s+)?${HORA}${PERIODO}\\b`), "hora");
  if (rango) {
    const p2 = periodoDe(rango[5], rango[6]);
    const p1 = periodoDe(rango[2], rango[3]) ?? p2;
    ini = leerHora(rango[1]!, p1);
    fin = leerHora(rango[4]!, p2);
    if (ini && fin && ini.supuesta && !fin.supuesta && fin.h < ini.h) ini = { ...ini, h: ini.h - 12, supuesta: false }; // «de 10 a 11»: no son las 22:00
    if (!ini || !fin) { ini = null; fin = null; }
  }
  if (!ini) {
    const a = w.quitar(new RegExp(`\\b(?:a|sobre|hacia)\\s+las?\\s+${HORA}${PERIODO}`), "hora");
    if (a) ini = leerHora(a[1]!, periodoDe(a[2], a[3]));
    else if (w.quitar(/\b(?:al\s+)?mediodia\b/, "hora")) ini = { h: 12, m: 0, supuesta: false };
    else {
      const b = w.quitar(new RegExp(`\\b(\\d{1,2}[:.]\\d{2})${PERIODO}`), "hora");
      if (b) ini = leerHora(b[1]!, periodoDe(b[2], b[3]));
    }
  }
  // «por la tarde» suelto, sin hora: no cambia nada, solo se tapa
  w.quitar(/\bpor la (?:manana|tarde|noche)\b/, "hora");

  // ---- Duración
  let dur = 0;
  let durDicha = false;
  const d1 = w.quitar(/\b(?:de|durante|con una duracion de)?\s*(\d+|un|una|dos|tres|cuatro|cinco|seis)\s*(?:horas?|h)\s+y\s+(media|cuarto)\b/, "duracion");
  const d2 = d1 ? null : w.quitar(/\b(?:de|durante)?\s*(\d+|un|una|dos|tres|cuatro|cinco|seis)\s*(horas?|h)\b\s*(?:y\s*(\d{1,2})\s*(?:min\w*)?)?/, "duracion");
  const d3 = d1 || d2 ? null : w.quitar(/\b(?:de|durante)?\s*(\d+|quince|veinte|treinta)\s*(?:minutos?|mins?)\b/, "duracion");
  const d4 = d1 || d2 || d3 ? null : w.quitar(/\b(?:de\s+)?(?:una\s+)?hora\s+y\s+(media|cuarto)\b/, "duracion");
  const d5 = d1 || d2 || d3 || d4 ? null : w.quitar(/\b(?:de\s+)?(?:media hora)\b/, "duracion");
  if (d1) { dur = num(d1[1]!) * 60 + (d1[2] === "media" ? 30 : 15); durDicha = true; }
  else if (d2) { dur = num(d2[1]!) * 60 + (d2[3] ? Number(d2[3]) : 0); durDicha = true; }
  else if (d3) { dur = num(d3[1]!); durDicha = true; }
  else if (d4) { dur = 60 + (d4[1] === "media" ? 30 : 15); durDicha = true; }
  else if (d5) { dur = 30; durDicha = true; }

  // ---- Día
  let dia: Date | null = null;
  let diaDudoso: CitaTexto["diaDudoso"] = null;
  const pasadoManana = w.quitar(/\bpasado\s+manana\b/, "dia");
  if (pasadoManana) dia = addDays(hoy, 2);
  else if (w.quitar(/\bhoy\b/, "dia")) dia = hoy;
  else if (w.quitar(/\bmanana\b/, "dia")) dia = addDays(hoy, 1);
  if (!dia) {
    const rel = w.quitar(/\b(?:dentro de|en)\s+(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince)\s+(dias?|semanas?|meses|mes)\b/, "dia");
    if (rel) {
      const n = num(rel[1]!);
      const u = rel[2]!;
      dia = u.startsWith("dia") ? addDays(hoy, n) : u.startsWith("semana") ? addDays(hoy, 7 * n) : new Date(hoy.getFullYear(), hoy.getMonth() + n, hoy.getDate());
    }
  }
  if (!dia) {
    // «23/12», «23/12/2026», «23-12»
    const f = w.quitar(/\b(?:el\s+)?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/, "dia");
    if (f) {
      const y = f[3] ? (Number(f[3]) < 100 ? 2000 + Number(f[3]) : Number(f[3])) : hoy.getFullYear();
      dia = new Date(y, Number(f[2]) - 1, Number(f[1]));
      if (!f[3] && dia < hoy) dia = new Date(y + 1, Number(f[2]) - 1, Number(f[1]));
    }
  }
  if (!dia) {
    // «23 de diciembre (de 2026)»
    const f = w.quitar(new RegExp(`\\b(?:el\\s+)?(?:dia\\s+)?(?:(${DIAS.join("|")})\\s+)?(\\d{1,2})\\s+de\\s+(${MESES.join("|")})(?:\\s+de\\s+(\\d{4}))?\\b`), "dia");
    if (f) {
      const mes = MESES.indexOf(f[3]!);
      let y = f[4] ? Number(f[4]) : hoy.getFullYear();
      dia = new Date(y, mes, Number(f[2]));
      if (!f[4] && dia < hoy) { y += 1; dia = new Date(y, mes, Number(f[2])); }
      if (f[1] && DIAS[dia.getDay()] !== f[1]) {
        diaDudoso = { dia: f[1], numero: Number(f[2]), porDiaSemana: proximo(hoy, DIAS.indexOf(f[1]), true), porNumero: dia };
      }
    }
  }
  if (!dia) {
    // «el (próximo) martes (23)»
    const f = w.quitar(new RegExp(`\\b(?:el\\s+)?(?:(proximo|que viene)\\s+)?(${DIAS.join("|")})(?:\\s+(?:dia\\s+)?(\\d{1,2}))?(?:\\s+(que viene|proximo))?\\b`), "dia");
    if (f) {
      const sem = DIAS.indexOf(f[2]!);
      if (f[3]) {
        // martes 23: se busca el próximo día 23 y se comprueba que sea martes
        const n = Number(f[3]);
        let d = new Date(hoy.getFullYear(), hoy.getMonth(), n);
        if (d < hoy) d = new Date(hoy.getFullYear(), hoy.getMonth() + 1, n);
        if (d.getDay() === sem) dia = d;
        else {
          dia = d;
          diaDudoso = { dia: f[2]!, numero: n, porDiaSemana: proximo(hoy, sem, true), porNumero: d };
        }
      } else dia = proximo(hoy, sem, true);
    }
  }
  if (!dia) {
    // «el 23» (el día 23 del mes)
    const f = w.quitar(/\b(?:el\s+)?dia\s+(\d{1,2})\b|\bel\s+(\d{1,2})\b(?!\s*(?:[:.]|h\b))/, "dia");
    if (f) {
      const n = Number(f[1] ?? f[2]);
      if (n >= 1 && n <= 31) {
        dia = new Date(hoy.getFullYear(), hoy.getMonth(), n);
        if (dia < hoy) dia = new Date(hoy.getFullYear(), hoy.getMonth() + 1, n);
      }
    }
  }

  // ---- Calendario: «en el calendario Trabajo», «al calendario Familia», «calendario Trabajo»
  const calendario = w.quitarGrupo(/\b(?:(?:en|al|a|para)\s+)?(?:el\s+)?calendario\s+(?:de\s+)?(.+?)(?=\s+(?:con|para|a las?|el|que|en|proyecto|del)\s|[,;]|$)/, 1, "calendario");

  // ---- Proyecto: «para el proyecto X», «del proyecto X», «proyecto X» (hasta «con …» o el final)
  const proy = w.quitarGrupo(/\b(?:para\s+(?:el\s+)?|del\s+|de\s+(?:el\s+)?|en\s+(?:el\s+)?)?proyecto\s+(?:de\s+)?(.+?)(?=\s+con\s+|[,;]|$)/, 1, "proyecto");

  // ---- Personas: «con Josep», «con Ana y Luis», «con Josep, Marta y Ana» (cada nombre queda marcado en el texto)
  const personas: string[] = [];
  for (let k = 0; k < 3; k++) {
    const m = RE_CON.exec(w.n);
    if (!m) break;
    let fin = m.index + m[0].length;
    const trozos: [number, number][] = [[fin - m[1]!.length, fin]];
    // Tras una coma puede seguir otro nombre (corto, y con mayúscula o de una sola palabra: si no, es otra cosa del título)
    for (;;) {
      const c = RE_COMA.exec(w.n.slice(fin));
      if (!c) break;
      const ini2 = fin + c[0].length - c[1]!.length;
      const fin2 = fin + c[0].length;
      const txt = w.orig.slice(ini2, fin2);
      if (!(/^\p{Lu}/u.test(txt) || !/\s/.test(txt) || /^\S+(?:\s+[ye]\s+\S+)+$/i.test(txt))) break;
      trozos.push([ini2, fin2]);
      fin = fin2;
    }
    for (const [ti, tf] of trozos) {
      // «con Josep y» (a medio escribir): la «y» final no es un nombre
      const tfin = ti + w.n.slice(ti, tf).replace(/\s+[ye]$/, "").length;
      const sep = /\s*,\s*|\s+y\s+|\s+e\s+/g;
      let desde = ti;
      const corta = (hasta: number) => {
        const nombre = w.orig.slice(desde, hasta).trim();
        if (nombre && !/^(?:el|la|los|las|mi|su)$/i.test(nombre)) {
          w.marcar("persona", desde, hasta, personas.length);
          personas.push(nombre);
        }
      };
      const sub = w.n.slice(ti, tfin);
      let r: RegExpExecArray | null;
      while ((r = sep.exec(sub))) {
        corta(ti + r.index);
        desde = ti + r.index + r[0].length;
      }
      corta(tfin);
    }
    w.tapar(m.index, fin);
  }

  // ---- Lugar: «en …»
  let lugar: LugarTexto | null = null;
  const raw = w.quitarGrupo(/\ben\s+(.+?)(?=\s+(?:con|para|a las?|el|que)\s|\s{2,}|[,;]|$)/, 1, "lugar");
  if (raw) lugar = clasificarLugar(raw);

  // ---- Título: lo que queda sin las palabras vacías
  let resto = limpiarTitulo(w.o);
  const genericas = /^(?:(?:una|la|mi)\s+)?(?:cita|quedada|quedar)(?:\s+(?:de|el|a|para|con|en))*$/i;
  resto = resto.replace(/^(?:tengo|hay|apunta|apuntame|anota|crea|crear|pon|agenda|programa)\s+(?:una\s+|la\s+)?/i, "").replace(/\s+(?:de|el|a|para|con|en|del)$/i, "").trim();
  let title = resto && !genericas.test(plano(resto)) ? resto.charAt(0).toUpperCase() + resto.slice(1) : "";
  if (!title) title = personas.length ? `Cita con ${personas.join(", ")}` : "Cita";

  // ---- Montar fechas
  let start: Date | null = null;
  let end: Date | null = null;
  let horaSupuesta = false;
  let duracionMin = dur || 60;
  if (dia) {
    if (todoDia) {
      start = dayStart(dia);
      end = addDays(start, 1);
    } else {
      const hh = ini ?? { h: 9, m: 0, supuesta: false };
      horaSupuesta = !ini;
      if (ini?.supuesta) avisos.push(`He entendido las ${hh.h}:${String(hh.m).padStart(2, "0")} (por la tarde); cámbialo si era por la mañana.`);
      if (horaSupuesta) avisos.push("No has dicho la hora: he puesto las 9:00. Cámbiala si hace falta.");
      start = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hh.h, hh.m);
      if (fin) {
        end = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), fin.h, fin.m);
        if (end <= start) end = addDays(end, 1);
        duracionMin = Math.round((end.getTime() - start.getTime()) / 60000);
        durDicha = true;
      } else end = new Date(start.getTime() + duracionMin * 60000);
    }
  } else {
    avisos.push("No he entendido qué día es: elígelo abajo.");
  }
  if (!durDicha && dia && !todoDia) avisos.push("No has dicho cuánto dura: he puesto 1 hora.");
  const enPasado = !!start && !todoDia && start.getTime() < ahora.getTime();
  if (todoDia && start && start < hoy) avisos.push("Ese día ya ha pasado.");
  else if (enPasado) avisos.push("Esa fecha y hora ya han pasado.");
  if (diaDudoso) avisos.push(`El ${diaDudoso.dia} no es día ${diaDudoso.numero}: elige cuál querías.`);

  return { title, start, end, allDay: todoDia && !!dia, horaSupuesta, duracionMin, duracionDicha: durDicha, personas, proyecto: proy, lugar, calendario, diaDudoso, enPasado, avisos, marcas: w.marcas.sort((x, y) => x.ini - y.ini) };
}

/** Palabras de enlace que, solas junto a algo ya reconocido, no son parte del título («dentro», «a», «el día»…). */
const ENLACE = new Set(["a", "al", "de", "del", "el", "la", "los", "las", "en", "para", "con", "dentro", "por", "y", "e", "que", "dia", "este", "esta", "hacia", "sobre", "entre", "desde", "hasta"]);

/** Lo que queda del texto (con lo reconocido tapado con espacios) como título, sin palabras de enlace sueltas junto a lo tapado. */
function limpiarTitulo(o: string): string {
  const trozos = o.split(/(\s{2,})/);
  const partes: string[] = [];
  trozos.forEach((t, i) => {
    if (i % 2 === 1) return;
    let pal = t.replace(/[,;.]+/g, " ").split(/\s+/).filter(Boolean);
    const conAntes = i > 0;
    const conDespues = i < trozos.length - 1 || true;
    const es = (x: string) => ENLACE.has(plano(x));
    if (conAntes) while (pal.length && es(pal[0]!)) pal.shift();
    if (conDespues) while (pal.length && es(pal[pal.length - 1]!)) pal.pop();
    if (pal.length) partes.push(pal.join(" "));
  });
  return partes.join(" ").trim();
}

/** Próxima vez que cae ese día de la semana (siempre después de hoy). */
function proximo(hoy: Date, sem: number, despues: boolean): Date {
  let n = (sem - hoy.getDay() + 7) % 7;
  if (n === 0 && despues) n = 7;
  return addDays(hoy, n);
}

/** Qué quiere decir lo que va tras «en». */
export function clasificarLugar(raw: string): LugarTexto {
  const t = plano(raw).trim().replace(/\s+/g, " ");
  const tipoDe = (s: string): "casa" | "trabajo" | undefined => (/^(?:casa|domicilio|piso|hogar)$/.test(s) ? "casa" : /^(?:trabajo|oficina|despacho|empresa)$/.test(s) ? "trabajo" : undefined);
  let m = /^(?:su|sus)\s+(casa|domicilio|piso|trabajo|oficina|despacho|empresa)$/.exec(t);
  if (m) return { raw, clase: "de-persona", tipo: tipoDe(m[1]!) };
  m = /^(?:mi)\s+(casa|domicilio|piso|trabajo|oficina|despacho|empresa)$/.exec(t);
  if (m) return { raw, clase: "mio", tipo: tipoDe(m[1]!) };
  m = /^(?:la\s+)?(casa|oficina|trabajo|despacho|empresa)\s+de\s+(.+)$/.exec(t);
  if (m) return { raw, clase: "casa-de", tipo: tipoDe(m[1]!), persona: raw.slice(raw.length - m[2]!.length).trim() };
  m = /^(?:el\s+|la\s+)?(casa|trabajo|oficina|despacho)$/.exec(t);
  if (m) return { raw, clase: "participantes", tipo: tipoDe(m[1]!) };
  return { raw, clase: "texto" };
}
