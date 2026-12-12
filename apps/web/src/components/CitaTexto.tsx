import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";
import { leerCita, oneLineAddress, type Address, type CitaTexto, type ContactDetail, type ContactSummary, type LugarTexto } from "@agendario/shared";
import { useMe } from "../lib/auth";
import { api } from "../lib/api";
import { Avatar } from "./Avatar";
import { Emo } from "./Icon";
import { useProjects } from "./ProjectLinks";

type Person = { id: string; displayName: string; hasPhoto: boolean; updatedAt: string };
type Place = { text: string; lat: number | null; lon: number | null };

/** Lo que se pasa a la cita una vez entendido el texto. */
export interface CitaEntendida {
  title: string;
  allDay: boolean;
  start: Date;
  end: Date;
  /** Personas que se añaden a las que ya hubiera */
  people: Person[];
  projectId: string | null;
  place: Place | null;
}

const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const asPerson = (c: ContactSummary): Person => ({ id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto, updatedAt: c.updatedAt });
const fecha = (d: Date) => d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
const hora = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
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

interface Draft {
  parsed: CitaTexto;
  start: Date | null;
  end: Date | null;
  allDay: boolean;
  /** Una opción por nombre escrito: elegida, a elegir o sin encontrar */
  people: { name: string; picked: Person | null; options: Person[] }[];
  projectId: string | null;
  projectNote: string | null;
  place: Place | null;
  placeOptions: { label: string; place: Place }[];
  placeNote: string | null;
}

/**
 * «Escribe la cita»: texto libre («El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto…»).
 * Se lee en local (sin IA); se enseña lo entendido para revisarlo y, al pulsar «Rellenar», pasa al formulario.
 * Mientras se escribe, tras «con» y «proyecto» se ofrecen los nombres que existen.
 */
export function CitaTextoBox({ people: current, onApply, autoFocus = false }: { people: Person[]; onApply: (c: CitaEntendida) => void; autoFocus?: boolean }) {
  const { data: me } = useMe();
  const { data: projects = [] } = useProjects();
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Sugerencias mientras se escribe: el último trozo tras «con» o tras «proyecto»
  const fragPerson = /\bcon\s+(?:[^,]*\s+y\s+)?([^,]*?)$/i.exec(text)?.[1]?.trim() ?? "";
  const fragProject = /\bproyecto\s+(.*)$/i.exec(text)?.[1]?.trim() ?? "";
  const qPerson = useDeferredValue(fragPerson.length >= 2 && !fragProject ? fragPerson : "");
  const { data: personHits = [] } = useQuery({ queryKey: ["cita-texto-personas", qPerson], queryFn: () => searchContacts(qPerson), enabled: !!qPerson });
  const projectHits = fragProject ? projects.filter((p) => plano(p.name).includes(plano(fragProject)) && plano(p.name) !== plano(fragProject)).slice(0, 5) : [];
  const personChips = personHits.slice(0, 5);

  const completar = (nombre: string, trozo: string) => setText((t) => t.slice(0, t.length - trozo.length) + nombre + " ");

  const entender = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const parsed = leerCita(text, new Date());
      const d: Draft = { parsed, start: parsed.start, end: parsed.end, allDay: parsed.allDay, people: [], projectId: null, projectNote: null, place: null, placeOptions: [], placeNote: null };

      // Personas
      for (const name of parsed.personas) {
        const hits = await searchContacts(name);
        const exact = hits.filter((h) => plano(h.displayName) === plano(name));
        const first = hits.filter((h) => plano(h.displayName).split(/\s+/)[0] === plano(name));
        const pick = exact.length === 1 ? exact[0]! : hits.length === 1 ? hits[0]! : first.length === 1 && exact.length === 0 && hits.length === 1 ? first[0]! : null;
        d.people.push({ name, picked: pick ? asPerson(pick) : null, options: hits.slice(0, 8).map(asPerson) });
      }
      const everyone = (): Person[] => [...current, ...d.people.flatMap((p) => (p.picked ? [p.picked] : []))];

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
          else d.projectNote = `No encuentro ningún proyecto llamado «${parsed.proyecto}». Elígelo a mano en el formulario.`;
        }
      }

      // Lugar
      const lugar: LugarTexto | null = parsed.lugar ?? (sobra ? { raw: sobra, clase: "texto" } : null);
      if (lugar) await resolverLugar(lugar, d, everyone(), me?.meContactId ?? null);

      setDraft(d);
    } catch (e) {
      setError((e as Error).message || "No he podido entender el texto.");
    } finally {
      setBusy(false);
    }
  };

  const aplicar = () => {
    if (!draft?.start || !draft.end) return;
    onApply({
      title: draft.parsed.title,
      allDay: draft.allDay,
      start: draft.start,
      end: draft.end,
      people: draft.people.flatMap((p) => (p.picked && !current.some((c) => c.id === p.picked!.id) ? [p.picked] : [])),
      projectId: draft.projectId,
      place: draft.place,
    });
    setDraft(null);
    setText("");
  };

  const sinElegir = draft?.people.filter((p) => !p.picked) ?? [];
  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
      <label className="mb-1 block text-sm font-medium text-indigo-900" htmlFor="cita-texto"><Emo e="✍️" /> Escribe la cita</label>
      <div className="flex gap-2">
        <input id="cita-texto" className="input" autoFocus={autoFocus} value={text} onChange={(e) => { setText(e.target.value); setDraft(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); void entender(); } }}
          placeholder="El martes 23 a las 10:30 cita de 1 hora con Josep para el proyecto…" />
        <button type="button" className="glass glass-btn gb gb-primary shrink-0" disabled={!text.trim() || busy} onClick={() => void entender()}>{busy ? "…" : "Entender"}</button>
      </div>
      {(personChips.length > 0 && !draft) && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Contactos que coinciden">
          {personChips.map((c) => (
            <button key={c.id} type="button" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-sm hover:bg-indigo-50" onClick={() => completar(c.displayName, fragPerson)}>
              <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={22} version={c.updatedAt} />{c.displayName}
            </button>
          ))}
        </div>
      )}
      {projectHits.length > 0 && !draft && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Proyectos que coinciden">
          {projectHits.map((p) => <button key={p.id} type="button" className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-sm hover:bg-indigo-50" onClick={() => completar(p.name, fragProject)}>{p.emoji ?? "📁"} {p.name}</button>)}
        </div>
      )}
      {!text && !draft && <p className="mt-1.5 text-xs text-slate-500">Prueba: «mañana a las 9 reunión con Marta en su oficina» o «el viernes de 10 a 11 comida con Ana». Se lee en el propio aparato, sin enviar nada fuera.</p>}
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}

      {draft && (
        <div className="mt-3 space-y-2 rounded-lg bg-white p-3 text-sm shadow-sm" role="status">
          <p className="font-semibold">{draft.parsed.title}</p>
          <p>
            <Emo e="📅" /> {draft.start ? <>{fecha(draft.start)}{draft.allDay ? " · todo el día" : <> · de {hora(draft.start)} a {hora(draft.end!)}</>}</> : <span className="text-amber-700">Sin día: elígelo en el formulario</span>}
          </p>
          {draft.parsed.diaDudoso && (
            <div className="rounded-lg bg-amber-50 p-2 text-amber-900">
              <p className="mb-1">El {draft.parsed.diaDudoso.dia} no es día {draft.parsed.diaDudoso.numero}. ¿Cuál querías?</p>
              <div className="flex flex-wrap gap-2">
                {[draft.parsed.diaDudoso.porDiaSemana, draft.parsed.diaDudoso.porNumero].map((d, i) => (
                  <button key={i} type="button" className="glass glass-btn gb" onClick={() => {
                    const base = draft.start!;
                    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), base.getHours(), base.getMinutes());
                    setDraft({ ...draft, start: s, end: new Date(s.getTime() + draft.parsed.duracionMin * 60000), parsed: { ...draft.parsed, diaDudoso: null } });
                  }}>{fecha(d)}</button>
                ))}
              </div>
            </div>
          )}
          {draft.people.length > 0 && (
            <div className="space-y-1">
              {draft.people.map((p, i) => (
                <div key={i}>
                  {p.picked ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2.5">
                      <Avatar id={p.picked.id} name={p.picked.displayName} hasPhoto={p.picked.hasPhoto} size={22} version={p.picked.updatedAt} />{p.picked.displayName}
                      {p.options.length > 1 && <button type="button" className="ml-1 text-xs text-indigo-700 underline" onClick={() => setDraft({ ...draft, people: draft.people.map((x, j) => (j === i ? { ...x, picked: null } : x)) })}>cambiar</button>}
                    </span>
                  ) : p.options.length === 0 ? (
                    <span className="text-amber-700">👤 No encuentro a «{p.name}» en tus contactos.</span>
                  ) : (
                    <div>
                      <p className="mb-1 text-amber-800">👤 ¿Qué «{p.name}»?</p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.options.map((o) => (
                          <button key={o.id} type="button" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 py-0.5 pl-0.5 pr-2.5 hover:bg-indigo-50" onClick={() => setDraft({ ...draft, people: draft.people.map((x, j) => (j === i ? { ...x, picked: o } : x)) })}>
                            <Avatar id={o.id} name={o.displayName} hasPhoto={o.hasPhoto} size={22} version={o.updatedAt} />{o.displayName}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {draft.projectId && <p><Emo e="📁" /> Proyecto: <span className="font-medium">{projects.find((x) => x.id === draft.projectId)?.name}</span></p>}
          {draft.projectNote && <p className="text-amber-700">📁 {draft.projectNote}</p>}
          {draft.place && <p><Emo e="📍" /> {draft.place.text}</p>}
          {draft.placeOptions.length > 0 && (
            <div>
              <p className="mb-1 text-amber-800">📍 ¿Dónde exactamente?</p>
              <div className="flex flex-col gap-1.5">
                {draft.placeOptions.map((o, i) => (
                  <button key={i} type="button" className="rounded-lg border border-slate-200 px-3 py-1.5 text-left hover:bg-indigo-50" onClick={() => setDraft({ ...draft, place: o.place, placeOptions: [] })}>{o.label}</button>
                ))}
                {draft.parsed.lugar?.clase === "texto" && <button type="button" className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-left text-slate-600 hover:bg-slate-50" onClick={() => setDraft({ ...draft, place: { text: draft.parsed.lugar!.raw, lat: null, lon: null }, placeOptions: [] })}>Dejar «{draft.parsed.lugar.raw}» solo como texto</button>}
              </div>
            </div>
          )}
          {draft.placeNote && <p className="text-amber-700">📍 {draft.placeNote}</p>}
          {draft.parsed.avisos.filter((a) => !a.startsWith("El ") || !draft.parsed.diaDudoso).map((a, i) => <p key={i} className="text-xs text-slate-600">ℹ️ {a}</p>)}
          {sinElegir.some((p) => p.options.length > 0) && <p className="text-xs text-amber-800">Elige a quién te refieres, o rellena igualmente y añádelo después.</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>Descartar</button>
            <button type="button" className="glass glass-btn gb gb-primary" disabled={!draft.start} onClick={aplicar}>Rellenar la cita</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Convierte «en …» en un lugar: dirección de una persona, la propia, un contacto, o texto. */
async function resolverLugar(l: LugarTexto, d: Draft, everyone: Person[], meId: string | null) {
  const ofTipo = (det: ContactDetail) => det.addresses.filter((a) => oneLineAddress({ ...a, label: "" })).filter((a) => !l.tipo || tipoDe(a) === l.tipo);
  const etiqueta = l.tipo === "casa" ? "casa" : "trabajo";

  if (l.clase === "mio") {
    if (!meId) { d.placeNote = `No tienes tu propio contacto definido (Ajustes › Cuentas), así que no sé cuál es tu ${etiqueta}. Pon la dirección a mano.`; return; }
    const det = await detailOf(meId);
    const as = ofTipo(det);
    if (as.length === 0) d.placeNote = `Tu contacto no tiene dirección de ${etiqueta}. Añádela en tu ficha o pon el lugar a mano.`;
    else if (as.length === 1) d.place = placeOf(null, as[0]!);
    else d.placeOptions = as.map((a) => ({ label: `${a.label || "Dirección"}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(null, a) }));
    return;
  }

  if (l.clase === "de-persona" || l.clase === "participantes") {
    if (everyone.length === 0) { d.placeNote = `Para usar «${l.raw}» necesito saber con quién es la cita. Añade antes a la persona (con «con …»).`; return; }
    const dets = await Promise.all(everyone.map(async (p) => ({ p, det: await detailOf(p.id) })));
    const opts = dets.flatMap(({ p, det }) => ofTipo(det).map((a) => ({ label: `${etiqueta === "casa" ? "Casa" : "Trabajo"} de ${p.displayName}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(null, a) })));
    if (opts.length === 0) d.placeNote = `${everyone.length === 1 ? everyone[0]!.displayName : "Ninguna de las personas de la cita"} no tiene dirección de ${etiqueta}. Añádela en su ficha o pon el lugar a mano.`;
    else if (opts.length === 1) d.place = opts[0]!.place;
    else d.placeOptions = opts;
    return;
  }

  if (l.clase === "casa-de") {
    const hits = (await searchContacts(l.persona ?? "")).slice(0, 8);
    const enCita = hits.filter((h) => everyone.some((e) => e.id === h.id));
    const cand = enCita.length === 1 ? enCita : hits;
    if (cand.length === 0) { d.placeNote = `No encuentro a «${l.persona}» en tus contactos.`; return; }
    const dets = await Promise.all(cand.map(async (c) => ({ c, det: await detailOf(c.id) })));
    const opts = dets.flatMap(({ c, det }) => ofTipo(det).map((a) => ({ label: `${etiqueta === "casa" ? "Casa" : "Trabajo"} de ${c.displayName}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(null, a) })));
    if (opts.length === 0) d.placeNote = `${cand.length === 1 ? cand[0]!.displayName : "Esos contactos"} no tiene${cand.length === 1 ? "" : "n"} dirección de ${etiqueta}.`;
    else if (opts.length === 1) d.place = opts[0]!.place;
    else d.placeOptions = opts;
    return;
  }

  // Texto libre: ¿es un contacto (un restaurante, un local…)?
  const hits = (await searchContacts(l.raw.replace(/^(?:el|la|los|las)\s+/i, ""))).slice(0, 6);
  const dets = await Promise.all(hits.map(async (c) => ({ c, det: await detailOf(c.id) })));
  const opts = dets.flatMap(({ c, det }) => det.addresses.filter((a) => oneLineAddress({ ...a, label: "" })).map((a) => ({ label: `${c.displayName}: ${oneLineAddress({ ...a, label: "" })}`, place: placeOf(c.displayName, a) })));
  if (opts.length === 0) d.place = { text: l.raw, lat: null, lon: null };
  else if (opts.length === 1 && dets.some(({ c }) => plano(c.displayName) === plano(l.raw))) d.place = opts[0]!.place;
  else d.placeOptions = opts;
}
