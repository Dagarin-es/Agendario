import { isLite } from "../lib/platform";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { leerCita, oneLineAddress, type Address, type CitaTexto, type ContactDetail, type ContactSummary, type GeoSuggestion, type LugarTexto, type Marca } from "@agendario/shared";
import { useMe } from "../lib/auth";
import { api } from "../lib/api";
import { OrigenTag } from "./OrigenTag";
import { rankByName } from "../lib/contactRank";
import { isApp } from "../lib/platform";
import { Avatar } from "./Avatar";
import { Emo } from "./Icon";
import { useProjects } from "./ProjectLinks";

type Person = { id: string; displayName: string; hasPhoto: boolean; updatedAt: string };
type Place = { text: string; lat: number | null; lon: number | null };
type PlaceOption = { label: string; place: Place; group: "contactos" | "direcciones" };

/** Qué campos del formulario vienen de lo escrito (para ponerles el ✓) */
export interface CamposEntendidos {
  title: boolean;
  dia: boolean;
  hora: boolean;
  duracion: boolean;
  people: boolean;
  project: boolean;
  place: boolean;
  calendar: boolean;
}

/** Lo que se pasa a la cita (al formulario) según se va entendiendo el texto. Lo que no se entiende va a null. */
export interface CitaEntendida {
  title: string | null;
  allDay: boolean;
  start: Date | null;
  end: Date | null;
  /** Personas del texto (el formulario las suma a las que ya hubiera) */
  people: Person[];
  projectId: string | null;
  place: Place | null;
  /** Calendario elegido con el texto (`cuenta|url`), si lo hay */
  calendar: string | null;
  campos: CamposEntendidos;
}

const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const asPerson = (c: ContactSummary): Person => ({ id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto, updatedAt: c.updatedAt });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fecha = (d: Date) => cap(d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }));
const hora = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const duracion = (m: number) => (m % 60 === 0 ? `${m / 60} h` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
const tipoDe = (a: Address): "casa" | "trabajo" | null => {
  const l = plano(a.label ?? "");
  if (/casa|hogar|domicilio|particular|home|piso/.test(l)) return "casa";
  if (/trabajo|oficina|work|empresa|despacho/.test(l) || a.from) return "trabajo";
  return null;
};
const placeOf = (name: string | null, a: Address | null): Place => {
  const line = a ? oneLineAddress({ ...a, label: "" }) : "";
  return { text: [name, line].filter(Boolean).join(", "), lat: a && typeof a.lat === "number" ? a.lat : null, lon: a && typeof a.lon === "number" ? a.lon : null };
};

const searchContacts = (q: string) => api.get<ContactSummary[]>(`/contacts?q=${encodeURIComponent(q)}`);
const detailOf = (id: string) => api.get<ContactDetail>(`/contacts/${id}`);

/** Lo que hay que buscar en el servidor para completar lo escrito (personas, proyecto y lugar). */
interface Resolved {
  /** Una por nombre escrito: la elegida sola, o las opciones, o ninguna */
  people: { name: string; picked: Person | null; options: Person[] }[];
  projectId: string | null;
  /** Cuántas letras del texto son el nombre del proyecto (lo que sigue, tras «en», es el lugar) */
  projectLen: number;
  projectNote: string | null;
  /** El lugar tal como se escribió (tras «en», o tras el proyecto) */
  lugar: LugarTexto | null;
  place: Place | null;
  placeOptions: PlaceOption[];
  placeNote: string | null;
}
const vacio: Resolved = { people: [], projectId: null, projectLen: 0, projectNote: null, lugar: null, place: null, placeOptions: [], placeNote: null };


const MARCA_BASE = "text-transparent rounded-[4px]";

/**
 * «Escribe la cita»: texto libre («El martes 23 a las 10:30 cita de 1 hora con Josep y Marta para el proyecto…»).
 * Se lee en local (sin IA) y **todo se va viendo según se escribe**: lo entendido se marca en la propia línea
 * (nombres, día, hora, proyecto, lugar) y el formulario de debajo se rellena solo, con un ✓ en cada campo que sale del texto
 * (sin pisar lo que se haya tocado a mano). Al escribir un nombre, un proyecto o un lugar sale una lista debajo del cursor:
 * en el ordenador, ↑ ↓ para moverse y Tab (o Intro) para elegir; Esc la cierra.
 */
export type CalendarioOpcion = { value: string; name: string; group: string };

export function CitaTextoBox({ people: current, onLive, autoFocus = false, calendars = [], onGuardar }: { people: Person[]; onLive: (c: CitaEntendida) => void; autoFocus?: boolean; calendars?: CalendarioOpcion[]; onGuardar?: () => void }) {
  const { data: me } = useMe();
  const { data: projects = [] } = useProjects();
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const [cerrada, setCerrada] = useState<string | null>(null);
  const [resolved, setResolved] = useState<Resolved>(vacio);
  const [busy, setBusy] = useState(false);
  // Lo que se decide con la lista: a quién se refiere un nombre, dónde es, qué día
  const [picks, setPicks] = useState<Record<string, Person>>({});
  const [lugarElegido, setLugarElegido] = useState<{ raw: string; place: Place } | null>(null);
  const [diaFix, setDiaFix] = useState<{ key: string; date: Date } | null>(null);
  const [calElegido, setCalElegido] = useState<{ raw: string; value: string } | null>(null);
  // Lo ya elegido con Intro, Tab o clic: esa marca queda cerrada y seguir escribiendo no vuelve a abrir la lista ni a buscar
  const [cierre, setCierre] = useState<{ tipo: string; ini: number } | null>(null);
  const currentRef = useRef(current);
  currentRef.current = current;
  const onLiveRef = useRef(onLive);
  onLiveRef.current = onLive;

  // Lo que se entiende al instante (día, hora, duración, título, nombres): sin esperar al servidor
  const parsed: CitaTexto | null = useMemo(() => (text.trim() ? leerCita(text, new Date()) : null), [text]);

  // Lo que hay que buscar (contactos, proyecto, lugar): al dejar de escribir un momento
  useEffect(() => {
    if (!parsed) { setResolved(vacio); setBusy(false); return; }
    let vivo = true;
    setBusy(true);
    const t = setTimeout(() => {
      resolver(parsed, currentRef.current, projects, me?.meContactId ?? null)
        .then((r) => { if (vivo) setResolved(r); })
        .catch(() => { if (vivo) setResolved({ ...vacio, placeNote: "No he podido buscar ahora; inténtalo de nuevo." }); })
        .finally(() => { if (vivo) setBusy(false); });
    }, 350);
    return () => { vivo = false; clearTimeout(t); };
    // parsed cambia con cada letra; projects y meContactId solo al cargar
  }, [parsed, projects, me?.meContactId]);

  // El cuadro crece con lo escrito
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight + 2}px`;
  }, [text]);

  // Día dudoso («martes 23» no cuadra): la elección vale mientras siga siendo la misma duda
  const dd = parsed?.diaDudoso ?? null;
  const ddKey = dd ? `${dd.dia}|${dd.numero}` : "";
  const fix = dd && diaFix?.key === ddKey ? diaFix.date : null;
  let start = parsed?.start ?? null;
  let end = parsed?.end ?? null;
  if (parsed && start && fix) {
    start = new Date(fix.getFullYear(), fix.getMonth(), fix.getDate(), start.getHours(), start.getMinutes());
    end = new Date(start.getTime() + parsed.duracionMin * 60000);
  }

  const personas = resolved.people.map((p, i) => ({ ...p, picked: picks[plano(p.name)] ?? p.picked, i }));
  const lugarRaw = parsed?.lugar?.raw ?? resolved.lugar?.raw ?? null;
  const lugarFinal: Place | null = lugarElegido && lugarRaw && lugarElegido.raw === lugarRaw ? lugarElegido.place : resolved.place;
  const projectId = resolved.projectId;

  // Calendario dicho en el texto («en el calendario Trabajo»): el que se llama así; si hay varios, se elige
  const calRaw = parsed?.calendario ?? null;
  const calCoinciden = calRaw ? calendars.filter((c) => plano(c.name) === plano(calRaw)) : [];
  const calParecidos = calRaw && calCoinciden.length === 0 ? calendars.filter((c) => plano(c.name).includes(plano(calRaw))) : [];
  const calCandidatos = calCoinciden.length ? calCoinciden : calParecidos;
  const calFinal: CalendarioOpcion | null = calRaw
    ? (calElegido && calElegido.raw === calRaw ? calendars.find((c) => c.value === calElegido.value) ?? null : calCandidatos.length === 1 ? calCandidatos[0]! : null)
    : null;

  // Todo lo entendido pasa al formulario (solo cuando cambia)
  const entendida: CitaEntendida | null = parsed
    ? (() => {
        const gente = personas.flatMap((p) => (p.picked ? [p.picked] : []));
        const lugarPasa = lugarFinal ?? (lugarRaw && resolved.placeOptions.length ? { text: lugarRaw, lat: null, lon: null } : null);
        return {
          title: parsed.title || null, allDay: parsed.allDay, start, end, people: gente, projectId, place: lugarPasa, calendar: calFinal?.value ?? null,
          campos: { title: !!parsed.title, dia: !!start, hora: !!start && !parsed.allDay && !parsed.horaSupuesta, duracion: !!start && !parsed.allDay && parsed.duracionDicha, people: gente.length > 0, project: !!projectId, place: !!lugarPasa, calendar: !!calFinal },
        };
      })()
    : null;
  const firma = JSON.stringify(entendida && [entendida.title, entendida.allDay, entendida.start?.getTime(), entendida.end?.getTime(), entendida.people.map((p) => p.id), entendida.projectId, entendida.place, entendida.calendar, entendida.campos]);
  useEffect(() => {
    if (entendida) onLiveRef.current(entendida);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  // ---- Marcas en la línea: lo que se ha entendido (el proyecto se parte en nombre + lugar si el lugar va pegado: «integración en tecnovisión»)
  const marcas: Marca[] = useMemo(() => {
    if (!parsed) return [];
    return parsed.marcas.flatMap((m): Marca[] => {
      if (m.tipo !== "proyecto" || resolved.projectLen <= 0 || resolved.projectLen > m.fin - m.ini) return [m];
      const nombre: Marca = { ...m, fin: m.ini + resolved.projectLen };
      const resto = text.slice(nombre.fin, m.fin).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const en = /^\s+en\s+/.exec(resto);
      return en && nombre.fin + en[0].length < m.fin ? [nombre, { tipo: "lugar", ini: nombre.fin + en[0].length, fin: m.fin }] : [nombre];
    });
  }, [parsed, resolved.projectLen, text]);

  // ---- Lista debajo del cursor: personas, proyecto o lugar
  const cur = focused ? marcas.find((m) => (m.tipo === "persona" || m.tipo === "proyecto" || m.tipo === "lugar" || m.tipo === "calendario") && cursor >= m.ini && cursor <= m.fin) ?? null : null;
  const cerradoAqui = !!cur && !!cierre && cierre.tipo === cur.tipo && cierre.ini === cur.ini;
  useEffect(() => {
    if (cierre && focused && (!cur || cur.tipo !== cierre.tipo || cur.ini !== cierre.ini)) setCierre(null);
  }, [cierre, focused, cur?.tipo, cur?.ini]);
  const trozo = cur ? text.slice(cur.ini, cursor).trim() : "";
  const qPersona = useDeferredValue(cur?.tipo === "persona" && !cerradoAqui && trozo.length >= 2 ? trozo : "");
  const { data: personHits = [] } = useQuery({ queryKey: ["cita-texto-personas", qPersona], queryFn: () => searchContacts(qPersona), enabled: !!qPersona });

  // Elegir un lugar de la lista: en la línea queda escrito su nombre (no lo tecleado a medias) y el campo recibe la dirección
  const elegirLugar = (o: PlaceOption, marca: { ini: number; fin: number }) => {
    if (!lugarRaw) return;
    const libre = parsed?.lugar?.clase === "texto";
    const nombre = (o.group === "contactos" ? o.label.split(": ")[0]! : o.label.split(",")[0]!).trim();
    if (libre && nombre) {
      setLugarElegido({ raw: nombre, place: o.place });
      reemplazar(marca.ini, marca.fin, nombre);
    } else setLugarElegido({ raw: lugarRaw, place: o.place });
  };

  const reemplazar = (ini: number, fin: number, nuevo: string) => {
    const t = text.slice(0, ini) + nuevo + text.slice(fin);
    const pos = ini + nuevo.length;
    setText(t);
    setCursor(pos);
    requestAnimationFrame(() => { const ta = taRef.current; if (ta) { ta.focus(); ta.setSelectionRange(pos, pos); } });
  };

  type Item = { key: string; node: ReactNode; pick: () => void };
  let items: Item[] = [];
  let ctxKey = "";
  if (cur && parsed && !cerradoAqui) {
    if (cur.tipo === "persona" && qPersona) {
      const entero = plano(text.slice(cur.ini, cur.fin));
      const hits = rankByName(personHits, qPersona);
      const yaElegido = cursor === cur.fin && hits.some((h) => plano(h.displayName) === entero);
      if (!yaElegido) {
        items = hits.slice(0, 6).map((c) => ({
          key: c.id,
          node: <><Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={24} version={c.updatedAt} /><span className="min-w-0 flex-1 truncate">{c.displayName}</span></>,
          pick: () => { setPicks((x) => ({ ...x, [plano(c.displayName)]: asPerson(c) })); reemplazar(cur.ini, cur.fin, c.displayName); },
        }));
        ctxKey = `persona|${qPersona}`;
      }
    } else if (cur.tipo === "proyecto" && trozo.length >= 1) {
      const entero = text.slice(cur.ini, cur.fin);
      const corte = plano(entero).search(/\s+en\s+/);
      const nombre = corte >= 0 ? entero.slice(0, corte) : entero;
      const hasta = cur.ini + nombre.length;
      if (cursor <= hasta) {
        const q = plano(text.slice(cur.ini, cursor));
        const hits = projects.filter((p) => plano(p.name).includes(q) && plano(p.name) !== plano(nombre)).slice(0, 6);
        items = hits.map((p) => ({ key: p.id, node: <><span aria-hidden="true">{p.emoji ?? "📁"}</span><span className="min-w-0 flex-1 truncate">{p.name}</span></>, pick: () => reemplazar(cur.ini, hasta, p.name) }));
        ctxKey = `proyecto|${q}`;
      }
    } else if (cur.tipo === "calendario" && calendars.length > 0 && trozo.length >= 1) {
      const q = plano(text.slice(cur.ini, cursor));
      const hits = calendars.filter((c) => plano(c.name).includes(q) && !(calFinal && plano(c.name) === plano(text.slice(cur.ini, cur.fin)) && calCoinciden.length === 1)).slice(0, 8);
      items = hits.map((c) => ({ key: c.value, node: <><span aria-hidden="true">📆</span><span className="min-w-0 flex-1 truncate">{c.name || "Calendario"}</span><span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{c.group}</span></>, pick: () => { setCalElegido({ raw: c.name, value: c.value }); reemplazar(cur.ini, cur.fin, c.name); } }));
      ctxKey = `calendario|${q}`;
    } else if (cur.tipo === "lugar" && resolved.placeOptions.length > 0 && !(lugarElegido && lugarElegido.raw === lugarRaw)) {
      items = resolved.placeOptions.map((o, i) => ({
        key: `${i}`,
        node: <><span aria-hidden="true">📍</span><span className="min-w-0 flex-1">{o.label}</span><OrigenTag origen={o.group === "contactos" ? "contacto" : "buscador"} /></>,
        pick: () => elegirLugar(o, cur),
      }));
      ctxKey = `lugar|${lugarRaw}`;
    }
  }
  const abierta = items.length > 0 && cerrada !== ctxKey;
  useEffect(() => { setActive(0); }, [ctxKey]);
  const activa = Math.min(active, Math.max(0, items.length - 1));

  const cambiar = (v: string) => {
    const limpio = v.replace(/\s*\n+\s*/g, " ");
    setText(limpio);
    if (!limpio.trim()) { setPicks({}); setLugarElegido(null); setDiaFix(null); setCalElegido(null); }
  };
  const sigueCursor = (el: HTMLTextAreaElement) => setCursor(el.selectionStart ?? el.value.length);

  const elegir = (it: Item) => { if (cur) setCierre({ tipo: cur.tipo, ini: cur.ini }); it.pick(); };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl/Cmd + Intro: guarda la cita, y solo desde este cuadro
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); onGuardar?.(); return; }
    if (abierta) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((activa + 1) % items.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((activa - 1 + items.length) % items.length); return; }
      if ((e.key === "Tab" && !e.shiftKey) || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); elegir(items[activa]!); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setCerrada(ctxKey); return; }
    }
    if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); }
  };

  // ---- Lo que se pinta
  const claseMarca = (m: Marca) => {
    if (m.tipo === "persona") {
      const p = m.idx !== undefined ? personas[m.idx] : undefined;
      return p?.picked ? "bg-indigo-200/80" : busy || !p ? "bg-indigo-100" : "bg-amber-300/70";
    }
    if (m.tipo === "proyecto") return "bg-violet-200/70";
    if (m.tipo === "calendario") return calFinal ? "bg-teal-300/90 ring-1 ring-teal-500" : busy ? "bg-teal-200/70" : "bg-amber-200/80";
    if (m.tipo === "lugar") return lugarFinal || busy ? "bg-rose-200/70" : "bg-amber-200/80";
    return "bg-sky-200/70";
  };
  const linea: ReactNode[] = [];
  {
    let pos = 0;
    for (const m of marcas) {
      if (m.ini < pos || m.fin > text.length) continue;
      linea.push(text.slice(pos, m.ini));
      linea.push(<mark key={m.ini} className={`${MARCA_BASE} ${claseMarca(m)}`}>{text.slice(m.ini, m.fin)}</mark>);
      pos = m.fin;
    }
    linea.push(text.slice(pos));
  }

  // Avisos cortos bajo la línea (solo lo que hay que decidir o saber)
  const editando = (i: number) => cur?.tipo === "persona" && cur.idx === i;
  const sinElegir = personas.filter((p) => !p.picked && p.options.length > 0 && !busy && !editando(p.i));
  const noEncontrados = personas.filter((p) => !p.picked && p.options.length === 0 && !busy && !editando(p.i));
  const lugarPendiente = !!lugarRaw && !busy && resolved.placeOptions.length > 0 && !abierta && !(lugarElegido && lugarElegido.raw === lugarRaw) && (!lugarFinal || lugarFinal.lat === null);
  const calAviso = !isLite && calRaw && !calFinal && !(cur?.tipo === "calendario") ? (calendars.length === 0 ? "No tienes ningún calendario conectado (Ajustes › Sincronización › Calendarios)." : calCandidatos.length === 0 ? `No hay ningún calendario llamado «${calRaw}».` : null) : null;
  const calVarios = calRaw && !calFinal && calCandidatos.length > 1 && !(cur?.tipo === "calendario");
  const infos = (parsed?.avisos ?? []).filter((a) => !/^(?:El .* no es día|Esa fecha y hora ya han pasado|Ese día ya ha pasado)/.test(a));
  const botonOpcion = (o: PlaceOption, i: number) => (
    <button key={i} type="button" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left text-sm font-normal hover:bg-indigo-50" onClick={() => lugarRaw && setLugarElegido({ raw: lugarRaw, place: o.place })}><OrigenTag origen={o.group === "contactos" ? "contacto" : "buscador"} /> {o.label}</button>
  );

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
      <label className="mb-1 block text-sm font-medium text-indigo-900" htmlFor="cita-texto"><Emo e="✍️" /> Escribe la cita</label>
      <div className="flex items-start gap-3">
        {/* «Borrar» a la izquierda y apartado: a la derecha se iba el ratón sin querer */}
        {text && <button type="button" className="btn-ghost shrink-0" onClick={() => { cambiar(""); taRef.current?.focus(); }}>Borrar</button>}
        <div className="group relative min-w-0 flex-1">
          <div className="input pointer-events-none absolute inset-0 group-focus-within:border-indigo-600 group-focus-within:ring-2 group-focus-within:ring-indigo-600/20" aria-hidden="true" />
          <div className="cita-line pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-transparent" aria-hidden="true">{linea}</div>
          <textarea
            id="cita-texto" ref={taRef} rows={1} className="cita-line relative block w-full resize-none overflow-hidden bg-transparent outline-none"
            autoFocus={autoFocus} autoComplete="off" value={text} spellCheck={false}
            role="combobox" aria-expanded={abierta} aria-controls="cita-sugerencias" aria-autocomplete="list" aria-activedescendant={abierta ? `cita-sug-${activa}` : undefined}
            onChange={(e) => { cambiar(e.target.value); sigueCursor(e.target); }}
            onSelect={(e) => sigueCursor(e.currentTarget)} onKeyUp={(e) => sigueCursor(e.currentTarget)} onClick={(e) => sigueCursor(e.currentTarget)}
            onFocus={(e) => { setFocused(true); sigueCursor(e.currentTarget); }} onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            placeholder="El martes 23 a las 10:30 cita de 1 hora con Josep y Marta para el proyecto…" />
          {abierta && (
            <ul id="cita-sugerencias" role="listbox" className="menu-glass absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl py-1 shadow-lg">
              {items.map((it, i) => (
                <li key={it.key} id={`cita-sug-${i}`} role="option" aria-selected={i === activa}>
                  <button type="button" tabIndex={-1} className={`flex min-h-[40px] w-full items-center gap-2 px-3 py-1 text-left text-sm ${i === activa ? "bg-indigo-100" : "hover:bg-indigo-50"}`}
                    onMouseDown={(e) => { e.preventDefault(); elegir(it); }} onMouseEnter={() => setActive(i)}>{it.node}</button>
                </li>
              ))}
              {!isApp && <li role="presentation" className="px-3 pb-1 pt-0.5 text-[11px] text-slate-500">↑ ↓ moverse · Tab o Intro elegir · Esc cerrar</li>}
            </ul>
          )}
        </div>
      </div>
      {!isApp && <p className="mt-1.5 text-[11px] text-slate-500">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} + Intro guarda la cita</p>}
      {calFinal && <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-teal-500 bg-teal-100 px-2.5 py-0.5 text-xs font-medium text-teal-900"><span aria-hidden="true">📆</span><span className="min-w-0 truncate">Calendario: {calFinal.group ? `${calFinal.group} · ` : ""}{calFinal.name || "Calendario"} ✓</span></p>}
      {!text && <p className="mt-1.5 text-xs text-slate-500">Prueba: «mañana a las 9 reunión con Marta y Ana en su oficina» o «el viernes de 10 a 11 comida con Ana». Lo que entienda se marca aquí y se rellena debajo. Se lee en el propio aparato, sin enviar nada fuera.</p>}

      {parsed && (dd || calAviso || calVarios || parsed.enPasado || sinElegir.length > 0 || noEncontrados.length > 0 || resolved.projectNote || resolved.placeNote || lugarPendiente || infos.length > 0) && (
        <div className="mt-2 space-y-1.5 text-xs" role="status" aria-live="polite">
          {dd && !fix && (
            <div className="rounded-lg bg-amber-50 p-2 text-amber-900">
              <p className="mb-1">El {dd.dia} no es día {dd.numero}. ¿Cuál querías?</p>
              <div className="flex flex-wrap gap-2">
                {[dd.porDiaSemana, dd.porNumero].map((d, i) => <button key={i} type="button" className="glass glass-btn gb" onClick={() => setDiaFix({ key: ddKey, date: d })}>{fecha(d)}</button>)}
              </div>
            </div>
          )}
          {parsed.enPasado && <p className="text-amber-700">⚠ Esa fecha y hora ya han pasado.</p>}
          {calAviso && <p className="text-amber-700">{calAviso}</p>}
          {calVarios && (
            <div className="rounded-lg bg-amber-50 p-2">
              <p className="mb-1 text-amber-900">¿Qué calendario «{calRaw}»?</p>
              <div className="flex flex-wrap gap-1.5">{calCandidatos.map((c) => <button key={c.value} type="button" className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-sm hover:bg-indigo-50" onClick={() => setCalElegido({ raw: calRaw!, value: c.value })}>📆 {c.name} <span className="text-xs text-slate-500">· {c.group}</span></button>)}</div>
            </div>
          )}
          {sinElegir.map((p) => (
            <div key={p.name} className="rounded-lg bg-amber-50 p-2">
              <p className="mb-1 text-amber-900">¿Qué «{p.name}»?</p>
              <div className="flex flex-wrap gap-1.5">
                {p.options.map((o) => (
                  <button key={o.id} type="button" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2.5 text-sm hover:bg-indigo-50" onClick={() => setPicks((x) => ({ ...x, [plano(p.name)]: o }))}>
                    <Avatar id={o.id} name={o.displayName} hasPhoto={o.hasPhoto} size={22} version={o.updatedAt} />{o.displayName}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {noEncontrados.map((p) => <p key={p.name} className="text-amber-700">No encuentro a «{p.name}» en tus contactos.</p>)}
          {resolved.projectNote && <p className="text-amber-700">{resolved.projectNote}</p>}
          {resolved.placeNote && !lugarFinal && <p className="text-amber-700">{resolved.placeNote}</p>}
          {lugarPendiente && (
            <div className="rounded-lg bg-amber-50 p-2">
              <p className="mb-1 text-amber-900">{lugarFinal ? "¿Es alguno de estos sitios?" : "¿Dónde exactamente?"}</p>
              <div className="flex flex-col items-start gap-1.5">{resolved.placeOptions.map(botonOpcion)}</div>
              {resolved.lugar?.clase === "texto" && lugarRaw && <button type="button" className="mt-1.5 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-left text-slate-600 hover:bg-white" onClick={() => setLugarElegido({ raw: lugarRaw, place: { text: lugarRaw, lat: null, lon: null } })}>Dejar «{lugarRaw}» solo como texto</button>}
            </div>
          )}
          {infos.map((a, i) => <p key={i} className="text-slate-600">ℹ️ {a}</p>)}
        </div>
      )}
    </div>
  );
}

/** Busca en el servidor lo que el texto nombra: contactos, proyecto y lugar. */
async function resolver(parsed: CitaTexto, current: Person[], projects: { id: string; name: string }[], meId: string | null): Promise<Resolved> {
  const d: Resolved = { ...vacio, people: [], placeOptions: [] };

  // Personas
  await Promise.all(parsed.personas.map(async (name, i) => {
    const hits = rankByName(await searchContacts(name), name);
    const exact = hits.filter((h) => plano(h.displayName) === plano(name));
    const pick = exact.length === 1 ? exact[0]! : hits.length === 1 ? hits[0]! : null;
    d.people[i] = { name, picked: pick ? asPerson(pick) : null, options: hits.slice(0, 8).map(asPerson) };
  }));
  const everyone = (): Person[] => {
    const todos = [...current, ...d.people.flatMap((p) => (p.picked ? [p.picked] : []))];
    return todos.filter((p, i) => todos.findIndex((q) => q.id === p.id) === i);
  };

  // Proyecto: el más largo cuyo nombre abre lo escrito; lo que sobra tras «en» es el lugar
  let sobra: string | null = null;
  if (parsed.proyecto) {
    const raw = plano(parsed.proyecto);
    const found = projects.filter((p) => raw === plano(p.name) || raw.startsWith(plano(p.name) + " ")).sort((a, b) => b.name.length - a.name.length)[0];
    if (found) {
      d.projectId = found.id;
      d.projectLen = found.name.length;
      const rest = parsed.proyecto.slice(found.name.length).trim();
      const m = /^en\s+(.+)$/i.exec(rest);
      if (m) sobra = m[1]!.trim();
    } else {
      const partes = /^(.*?)\s+en\s+(.+)$/i.exec(parsed.proyecto);
      const cand = partes ? projects.find((p) => plano(p.name) === plano(partes[1]!)) : undefined;
      if (cand) { d.projectId = cand.id; d.projectLen = partes![1]!.length; sobra = partes![2]!.trim(); }
      else d.projectNote = `no hay ningún proyecto llamado «${parsed.proyecto}»: elígelo a mano abajo`;
    }
  }

  // Lugar
  const lugar: LugarTexto | null = parsed.lugar ?? (sobra ? { raw: sobra, clase: "texto" } : null);
  d.lugar = lugar;
  if (lugar) await resolverLugar(lugar, d, everyone(), meId);
  return d;
}

/** Convierte «en …» en un lugar: dirección de una persona, la propia, un contacto, una dirección del buscador o texto. */
async function resolverLugar(l: LugarTexto, d: Resolved, everyone: Person[], meId: string | null) {
  const ofTipo = (det: ContactDetail) => det.addresses.filter((a) => oneLineAddress({ ...a, label: "" })).filter((a) => !l.tipo || tipoDe(a) === l.tipo);
  const etiqueta = l.tipo === "casa" ? "casa" : "trabajo";
  const deOpciones = (opts: PlaceOption[]) => {
    if (opts.length === 1) d.place = opts[0]!.place;
    else d.placeOptions = opts;
  };

  if (l.clase === "mio") {
    if (!meId) { d.placeNote = `no tienes tu propio contacto definido (Ajustes › Cuentas): pon tu ${etiqueta} a mano`; return; }
    const det = await detailOf(meId);
    const as = ofTipo(det);
    if (as.length === 0) d.placeNote = `tu contacto no tiene dirección de ${etiqueta}: añádela en tu ficha o pon el lugar a mano`;
    else deOpciones(as.map((a) => ({ label: `${a.label || "Dirección"}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(null, a), group: "contactos" })));
    return;
  }

  if (l.clase === "de-persona" || l.clase === "participantes") {
    if (everyone.length === 0) { d.placeNote = `para usar «${l.raw}» hace falta saber con quién es la cita: añade antes a la persona («con …»)`; return; }
    const dets = await Promise.all(everyone.map(async (p) => ({ p, det: await detailOf(p.id) })));
    const opts: PlaceOption[] = dets.flatMap(({ p, det }) => ofTipo(det).map((a) => ({ label: `${etiqueta === "casa" ? "Casa" : "Trabajo"} de ${p.displayName}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(null, a), group: "contactos" as const })));
    if (opts.length === 0) d.placeNote = `${everyone.length === 1 ? everyone[0]!.displayName : "ninguna de las personas de la cita"} no tiene dirección de ${etiqueta}: añádela en su ficha o pon el lugar a mano`;
    else deOpciones(opts);
    return;
  }

  if (l.clase === "casa-de") {
    const hits = rankByName(await searchContacts(l.persona ?? ""), l.persona ?? "").slice(0, 8);
    const enCita = hits.filter((h) => everyone.some((e) => e.id === h.id));
    const cand = enCita.length === 1 ? enCita : hits;
    if (cand.length === 0) { d.placeNote = `no encuentro a «${l.persona}» en tus contactos`; return; }
    const dets = await Promise.all(cand.map(async (c) => ({ c, det: await detailOf(c.id) })));
    const opts: PlaceOption[] = dets.flatMap(({ c, det }) => ofTipo(det).map((a) => ({ label: `${etiqueta === "casa" ? "Casa" : "Trabajo"} de ${c.displayName}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(null, a), group: "contactos" as const })));
    if (opts.length === 0) d.placeNote = `${cand.length === 1 ? cand[0]!.displayName : "esos contactos"} no tiene${cand.length === 1 ? "" : "n"} dirección de ${etiqueta}`;
    else deOpciones(opts);
    return;
  }

  // Texto libre: primero los contactos (el contacto que ES la empresa antes que quienes trabajan en ella) y después el buscador de direcciones
  const buscado = l.raw.replace(/^(?:el|la|los|las)\s+/i, "");
  const [hits, direcciones] = await Promise.all([
    searchContacts(buscado).then((r) => rankByName(r, buscado).slice(0, 6)),
    buscado.length >= 3 ? api.get<GeoSuggestion[]>(`/geo/search?q=${encodeURIComponent(buscado.slice(0, 200))}`).catch(() => [] as GeoSuggestion[]) : Promise.resolve([] as GeoSuggestion[]),
  ]);
  const dets = await Promise.all(hits.map(async (c) => ({ c, det: await detailOf(c.id) })));
  const deContactos: PlaceOption[] = dets.flatMap(({ c, det }) => det.addresses.filter((a) => oneLineAddress({ ...a, label: "" })).map((a) => ({ label: `${c.displayName}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(c.displayName, a), group: "contactos" as const })));
  const deBuscador: PlaceOption[] = direcciones.slice(0, 4).map((g) => ({ label: `${g.label}${g.approx ? " (aproximada)" : ""}`, place: { text: g.label, lat: g.lat, lon: g.lon }, group: "direcciones" as const }));
  d.placeOptions = [...deContactos, ...deBuscador];

  // Si lo escrito es justo el nombre de un contacto con una sola dirección, se elige solo (queda la lista por si se quiere otra)
  const igual = dets.find(({ c }) => plano(c.displayName) === plano(buscado));
  const dirIgual = igual ? igual.det.addresses.filter((a) => oneLineAddress({ ...a, label: "" })) : [];
  if (igual && dirIgual.length === 1) d.place = placeOf(igual.c.displayName, dirIgual[0]!);
  else if (d.placeOptions.length === 0) d.place = { text: l.raw, lat: null, lon: null };
}
