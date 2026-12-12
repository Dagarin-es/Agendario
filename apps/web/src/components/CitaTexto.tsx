import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { leerCita, oneLineAddress, type Address, type CitaTexto, type ContactDetail, type ContactSummary, type GeoSuggestion, type LugarTexto } from "@agendario/shared";
import { useMe } from "../lib/auth";
import { api } from "../lib/api";
import { rankByName } from "../lib/contactRank";
import { Avatar } from "./Avatar";
import { Emo } from "./Icon";
import { useProjects } from "./ProjectLinks";

type Person = { id: string; displayName: string; hasPhoto: boolean; updatedAt: string };
type Place = { text: string; lat: number | null; lon: number | null };
type PlaceOption = { label: string; place: Place; group: "contactos" | "direcciones" };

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
  projectNote: string | null;
  place: Place | null;
  placeOptions: PlaceOption[];
  placeNote: string | null;
}
const vacio: Resolved = { people: [], projectId: null, projectNote: null, place: null, placeOptions: [], placeNote: null };

/**
 * «Escribe la cita»: texto libre («El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto…»).
 * Se lee en local (sin IA) y la cita se va **componiendo a la vista mientras se escribe**: una tarjeta con Día, Hora,
 * Duración, Personas, Proyecto y Lugar, y el formulario de debajo se va rellenando solo con lo entendido
 * (sin pisar lo que se haya tocado a mano). Tras «con» y «proyecto» se ofrecen los nombres que existen.
 */
export function CitaTextoBox({ people: current, onLive, autoFocus = false }: { people: Person[]; onLive: (c: CitaEntendida) => void; autoFocus?: boolean }) {
  const { data: me } = useMe();
  const { data: projects = [] } = useProjects();
  const [text, setText] = useState("");
  const [resolved, setResolved] = useState<Resolved>(vacio);
  const [busy, setBusy] = useState(false);
  // Lo que Daniel decide en la tarjeta: elegir a quién se refiere, quitar a alguien, dónde, qué día
  const [picks, setPicks] = useState<Record<string, Person>>({});
  const [quitados, setQuitados] = useState<string[]>([]);
  const [lugarElegido, setLugarElegido] = useState<{ raw: string; place: Place } | null>(null);
  const [diaFix, setDiaFix] = useState<{ key: string; date: Date } | null>(null);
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

  const personas = resolved.people.filter((p) => !quitados.includes(plano(p.name))).map((p) => ({ ...p, picked: picks[plano(p.name)] ?? p.picked }));
  const lugar = parsed?.lugar ?? null;
  const lugarFinal: Place | null = lugarElegido && lugar && lugarElegido.raw === lugar.raw ? lugarElegido.place : resolved.place;
  const projectId = resolved.projectId;

  // Todo lo entendido pasa al formulario (solo cuando cambia)
  const entendida: CitaEntendida | null = parsed
    ? { title: parsed.title || null, allDay: parsed.allDay, start, end, people: personas.flatMap((p) => (p.picked ? [p.picked] : [])), projectId, place: lugarFinal ?? (lugar && resolved.placeOptions.length ? { text: lugar.raw, lat: null, lon: null } : null) }
    : null;
  const firma = JSON.stringify(entendida && [entendida.title, entendida.allDay, entendida.start?.getTime(), entendida.end?.getTime(), entendida.people.map((p) => p.id), entendida.projectId, entendida.place]);
  useEffect(() => {
    if (entendida) onLiveRef.current(entendida);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  // Sugerencias mientras se escribe: el último trozo tras «con» o tras «proyecto»
  const fragPerson = /\bcon\s+(?:[^,]*\s+y\s+)?([^,]*?)$/i.exec(text)?.[1]?.trim() ?? "";
  const fragProject = /\bproyecto\s+(.*)$/i.exec(text)?.[1]?.trim() ?? "";
  const qPerson = useDeferredValue(fragPerson.length >= 2 && !fragProject ? fragPerson : "");
  const { data: personHits = [] } = useQuery({ queryKey: ["cita-texto-personas", qPerson], queryFn: () => searchContacts(qPerson), enabled: !!qPerson });
  const projectHits = fragProject ? projects.filter((p) => plano(p.name).includes(plano(fragProject)) && plano(p.name) !== plano(fragProject)).slice(0, 5) : [];
  const personChips = rankByName(personHits, qPerson).slice(0, 5);
  const completar = (nombre: string, trozo: string) => setText((t) => t.slice(0, t.length - trozo.length) + nombre + " ");

  const cambiar = (v: string) => {
    setText(v);
    if (!v.trim()) { setPicks({}); setQuitados([]); setLugarElegido(null); setDiaFix(null); }
  };
  const elegirPersona = (name: string, p: Person) => setPicks((x) => ({ ...x, [plano(name)]: p }));

  const fila = (etiqueta: string, entendido: boolean, contenido: ReactNode, vacioTxt: string) => (
    <>
      <dt className="pt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</dt>
      <dd className="min-w-0">
        {entendido ? <div className="flex items-start gap-1.5"><span className="mt-0.5 text-emerald-600" aria-hidden="true">✓</span><div className="min-w-0 flex-1 font-medium">{contenido}</div></div>
          : <div className="text-slate-400">— <span className="text-xs">{vacioTxt}</span></div>}
      </dd>
    </>
  );

  const sinElegir = personas.filter((p) => !p.picked && p.options.length > 0);
  const opcionesContacto = resolved.placeOptions.filter((o) => o.group === "contactos");
  const opcionesDireccion = resolved.placeOptions.filter((o) => o.group === "direcciones");
  const botonOpcion = (o: PlaceOption, i: number) => (
    <button key={i} type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left font-normal hover:bg-indigo-50"
      onClick={() => setLugarElegido({ raw: lugar!.raw, place: o.place })}>{o.label}</button>
  );

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
      <label className="mb-1 block text-sm font-medium text-indigo-900" htmlFor="cita-texto"><Emo e="✍️" /> Escribe la cita</label>
      <div className="flex gap-2">
        <input id="cita-texto" className="input" autoFocus={autoFocus} value={text} onChange={(e) => cambiar(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); } }}
          placeholder="El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto…" />
        {text && <button type="button" className="btn-ghost shrink-0" onClick={() => cambiar("")}>Borrar</button>}
      </div>
      {personChips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Contactos que coinciden">
          {personChips.map((c) => (
            <button key={c.id} type="button" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-sm hover:bg-indigo-50" onClick={() => completar(c.displayName, fragPerson)}>
              <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={22} version={c.updatedAt} />{c.displayName}
            </button>
          ))}
        </div>
      )}
      {projectHits.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Proyectos que coinciden">
          {projectHits.map((p) => <button key={p.id} type="button" className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-sm hover:bg-indigo-50" onClick={() => completar(p.name, fragProject)}>{p.emoji ?? "📁"} {p.name}</button>)}
        </div>
      )}
      {!text && <p className="mt-1.5 text-xs text-slate-500">Prueba: «mañana a las 9 reunión con Marta en su oficina» o «el viernes de 10 a 11 comida con Ana». La cita se va montando debajo mientras escribes. Se lee en el propio aparato, sin enviar nada fuera.</p>}

      {parsed && (
        <div className="mt-3 rounded-lg bg-white p-3 text-sm shadow-sm" role="status" aria-live="polite">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-800">Así va quedando la cita{busy && <span className="font-normal normal-case text-slate-400">· buscando…</span>}</p>
          <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
            {fila("Título", !!parsed.title, parsed.title, "se pondrá lo que no encaje en nada más")}

            {fila("Día", !!start, <>
              {start && <span>{fecha(start)}{parsed.allDay && " · todo el día"}</span>}
              {parsed.enPasado && <span className="ml-2 text-xs font-normal text-amber-700">⚠ ya ha pasado</span>}
              {dd && !fix && (
                <div className="mt-1 rounded-lg bg-amber-50 p-2 font-normal text-amber-900">
                  <p className="mb-1">El {dd.dia} no es día {dd.numero}. ¿Cuál querías?</p>
                  <div className="flex flex-wrap gap-2">
                    {[dd.porDiaSemana, dd.porNumero].map((d, i) => <button key={i} type="button" className="glass glass-btn gb" onClick={() => setDiaFix({ key: ddKey, date: d })}>{fecha(d)}</button>)}
                  </div>
                </div>
              )}
            </>, "di el día: «mañana», «el martes 23»…")}

            {fila("Hora", !!start && !parsed.allDay, start && end && <>
              {hora(start)} – {hora(end)}{parsed.horaSupuesta && <span className="ml-2 text-xs font-normal text-slate-500">(supuesta: no has dicho la hora)</span>}
            </>, parsed.allDay ? "todo el día" : "di la hora: «a las 10:30»…")}

            {fila("Duración", !!start && !parsed.allDay, <>{duracion(parsed.duracionMin)}{!parsed.duracionDicha && <span className="ml-2 text-xs font-normal text-slate-500">(la de siempre)</span>}</>, parsed.allDay ? "todo el día" : "di cuánto dura: «de 1 hora»…")}

            {fila("Personas", personas.some((p) => p.picked), <div className="flex flex-wrap gap-1.5 font-normal">
              {personas.filter((p) => p.picked).map((p) => (
                <span key={p.picked!.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-1">
                  <Avatar id={p.picked!.id} name={p.picked!.displayName} hasPhoto={p.picked!.hasPhoto} size={22} version={p.picked!.updatedAt} />{p.picked!.displayName}
                  {p.options.length > 1 && <button type="button" className="text-xs text-indigo-700 underline" onClick={() => { setPicks((x) => { const y = { ...x }; delete y[plano(p.name)]; return y; }); setResolved((r) => ({ ...r, people: r.people.map((q) => (q.name === p.name ? { ...q, picked: null } : q)) })); }}>cambiar</button>}
                  <button type="button" className="flex h-5 w-5 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200" onClick={() => setQuitados((q) => [...q, plano(p.name)])} aria-label={`Quitar a ${p.picked!.displayName}`}>✕</button>
                </span>
              ))}
            </div>, parsed.personas.length ? (busy ? "buscando contactos…" : "elige abajo a quién te refieres") : "di con quién: «con Josep y Marta»")}
            {sinElegir.length + personas.filter((p) => !p.picked && p.options.length === 0).length > 0 && (
              <>
                <dt />
                <dd className="space-y-2">
                  {sinElegir.map((p) => (
                    <div key={p.name} className="rounded-lg bg-amber-50 p-2">
                      <p className="mb-1 text-amber-900">¿Qué «{p.name}»?</p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.options.map((o) => (
                          <button key={o.id} type="button" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2.5 hover:bg-indigo-50" onClick={() => elegirPersona(p.name, o)}>
                            <Avatar id={o.id} name={o.displayName} hasPhoto={o.hasPhoto} size={22} version={o.updatedAt} />{o.displayName}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {personas.filter((p) => !p.picked && p.options.length === 0 && !busy).map((p) => <p key={p.name} className="text-amber-700">No encuentro a «{p.name}» en tus contactos.</p>)}
                </dd>
              </>
            )}

            {(projectId || resolved.projectNote || parsed.proyecto) && fila("Proyecto", !!projectId, <><Emo e="📁" /> {projects.find((x) => x.id === projectId)?.name}</>, resolved.projectNote ?? "buscando el proyecto…")}

            {fila("Lugar", !!lugarFinal, <>
              <span><Emo e="📍" /> {lugarFinal?.text}</span>
              {lugarFinal && <span className={`ml-2 text-xs font-normal ${lugarFinal.lat !== null ? "text-emerald-700" : "text-slate-500"}`}>{lugarFinal.lat !== null ? "ubicado en el mapa" : "sin ubicar en el mapa"}</span>}
            </>, lugar ? (busy ? "buscando el sitio…" : resolved.placeNote ?? "elige abajo dónde es") : "di dónde: «en su oficina», «en el Bar Pepe»")}
            {lugar && resolved.placeNote && !lugarFinal && <><dt /><dd className="text-amber-700">{resolved.placeNote}</dd></>}
            {lugar && resolved.placeOptions.length > 0 && (
              <>
                <dt />
                <dd className="space-y-2">
                  <p className="text-amber-800">{lugarFinal && lugarFinal.lat === null && !lugarElegido ? "¿Es alguno de estos sitios?" : lugarFinal ? "Otras opciones:" : "¿Dónde exactamente?"}</p>
                  {opcionesContacto.length > 0 && <div><p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">En tus contactos</p><div className="flex flex-col gap-1.5">{opcionesContacto.map(botonOpcion)}</div></div>}
                  {opcionesDireccion.length > 0 && <div><p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Direcciones del buscador</p><div className="flex flex-col gap-1.5">{opcionesDireccion.map(botonOpcion)}</div></div>}
                  {lugar.clase === "texto" && <button type="button" className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-left font-normal text-slate-600 hover:bg-slate-50" onClick={() => setLugarElegido({ raw: lugar.raw, place: { text: lugar.raw, lat: null, lon: null } })}>Dejar «{lugar.raw}» solo como texto</button>}
                </dd>
              </>
            )}
          </dl>
          {parsed.avisos.filter((a) => !a.startsWith("El ") || !dd).map((a, i) => <p key={i} className="mt-2 text-xs text-slate-600">ℹ️ {a}</p>)}
          <p className="mt-2 text-xs text-slate-500">El formulario de abajo se va rellenando solo. Lo que cambies a mano ya no se toca desde aquí.</p>
        </div>
      )}
    </div>
  );
}

/** Busca en el servidor lo que el texto nombra: contactos, proyecto y lugar. */
async function resolver(parsed: CitaTexto, current: Person[], projects: { id: string; name: string }[], meId: string | null): Promise<Resolved> {
  const d: Resolved = { people: [], projectId: null, projectNote: null, place: null, placeOptions: [], placeNote: null };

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
      const rest = parsed.proyecto.slice(found.name.length).trim();
      const m = /^en\s+(.+)$/i.exec(rest);
      if (m) sobra = m[1]!.trim();
    } else {
      const partes = /^(.*?)\s+en\s+(.+)$/i.exec(parsed.proyecto);
      const cand = partes ? projects.find((p) => plano(p.name) === plano(partes[1]!)) : undefined;
      if (cand) { d.projectId = cand.id; sobra = partes![2]!.trim(); }
      else d.projectNote = `no hay ningún proyecto llamado «${parsed.proyecto}»: elígelo a mano abajo`;
    }
  }

  // Lugar
  const lugar: LugarTexto | null = parsed.lugar ?? (sobra ? { raw: sobra, clase: "texto" } : null);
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
