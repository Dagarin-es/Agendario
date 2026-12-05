import { isApp } from "../lib/platform";
import { capLabel } from "../lib/text";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isGeolocated, type Address, type GeoSuggestion } from "@agendario/shared";
import { api, OfflineError } from "../lib/api";
import { lazyRetry } from "../lib/lazyRetry";
import { Modal } from "./Dialogs";
import { Icon } from "./Icon";
import { addressLine, MiniMap } from "./MapLinks";

const MapPicker = lazyRetry(() => import("./MapPicker"));

function MapWindow({ address, center, onClose, onPick }: { address: Address; center?: { lat: number; lon: number }; onClose: () => void; onPick: (p: Partial<Address>) => void }) {
  return (
    <Suspense fallback={createPortal(<div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 text-white">Abriendo el mapa…</div>, document.body)}>
      <MapPicker address={address} center={center} onClose={onClose} onPick={onPick} />
    </Suspense>
  );
}

/** Botón «Ubicar en el mapa» con su ventana (se carga el mapa solo al abrirla). */
export function MapPickerButton({ address, onChange, className = "" }: { address: Address; onChange: (patch: Partial<Address>) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`btn shrink-0 rounded-lg border border-indigo-300 bg-white px-3 text-indigo-800 hover:bg-indigo-50 ${className}`} onClick={() => setOpen(true)} title="Abrir un mapa para colocar la chincheta en el sitio exacto">
        <Icon name="map" /> <span className="hidden sm:inline">Ubicar en el mapa</span><span className="sm:hidden">Mapa</span>
      </button>
      {open && <MapWindow address={address} onClose={() => setOpen(false)} onPick={(p) => { onChange(p); setOpen(false); }} />}
    </>
  );
}

/** ¿Está activado el buscador de direcciones en el servidor? */
export function useGeocoder() {
  const { data } = useQuery({
    queryKey: ["geo-config"],
    queryFn: () => api.get<{ enabled: boolean }>("/geo/config"),
    staleTime: Infinity,
  });
  return data?.enabled ?? false;
}

export const addressTypes = ["casa", "trabajo", "particular", "facturación", "envío"];

/** Tipo de dirección: píldoras y «otro». */
export function AddressTypeChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const known = addressTypes.includes(value.toLowerCase());
  const custom = !known && !!value;
  // En el móvil, rejilla de botones grandes; en la web con sitio, del tamaño de su texto
  const cell = `min-h-11 w-full min-w-0 rounded-xl px-1 text-sm font-medium ring-1 ${isApp ? "sm:text-[15px]" : "sm:min-h-8 sm:w-auto sm:rounded-lg sm:px-3"}`;
  const on = "bg-indigo-700 text-white ring-indigo-700";
  const off = "bg-white text-slate-700 ring-slate-200 hover:ring-indigo-400";
  // Tres columnas y dos filas: los cinco tipos y «Otro tipo…» en el sexto hueco
  return (
    <div className={`grid grid-cols-3 gap-1.5 ${isApp ? "" : "sm:flex sm:flex-wrap"}`}>
      {addressTypes.map((t) => (
        <button key={t} type="button" aria-pressed={value.toLowerCase() === t} className={`${cell} ${value.toLowerCase() === t ? on : off}`} onClick={() => onChange(t)}>
          {capLabel(t)}
        </button>
      ))}
      <input className={`${cell} ${isApp ? "" : "sm:!w-32"} text-center outline-none focus:ring-2 focus:ring-indigo-500 ${custom ? "bg-indigo-50 text-indigo-900 ring-2 ring-indigo-700" : "bg-white text-slate-700 ring-slate-200"}`} placeholder="Otro tipo…" value={known ? "" : value} onChange={(e) => onChange(e.target.value.slice(0, 40))} aria-label="Otro tipo de dirección" />
    </div>
  );
}

export const blankAddress = (label = "casa"): Address => ({ label, street: "", city: "", region: "", postalCode: "", country: "España" });
export const hasAddressText = (a: Address) => [a.street, a.city, a.region, a.postalCode].some((v) => v.trim());

const FLAT = /(\d{1,2}\s*[º°ª]\s*(?:[-/]?\s*(?:izq\w*|dcha?\w*|derecha|[a-z](?![\p{L}])))?|(?<![\p{L}])(?:piso|planta|puerta|pta|portal|escalera|esc|bloque|bajo|ático|atico)(?![\p{L}])\.?(?:\s*(?:\d+\w?|[a-z](?![\p{L}])|izq\w*|dcha?\w*|derecha))?)/giu;

/** Del texto buscado: el piso/puerta y el número de portal, que el buscador a menudo no devuelve. */
function typedDetails(q: string) {
  const flat = (q.match(FLAT) ?? []).map((x) => x.trim()).join(" ");
  const rest = q.replace(FLAT, " ").split(",").slice(0, 2).join(" , ");
  const number = /(?<![\p{L}\d])(\d{1,4})(?![\p{L}\d])/u.exec(rest)?.[1] ?? "";
  return { flat, number };
}

type Status = "idle" | "loading" | "done" | "error" | "offline";

/**
 * Poner o cambiar una dirección, igual en la ficha y en el formulario:
 * buscar → tocar el resultado → confirmar los campos (y la chincheta) → guardar.
 * Si el buscador no da con ella: ponerla en el mapa o escribirla a mano.
 */
export function AddressDialog({
  address, onClose, onSave, onRemove, saving,
}: {
  address: Address;
  onClose: () => void;
  onSave: (a: Address) => void;
  onRemove?: () => void;
  saving?: boolean;
}) {
  const geocoder = useGeocoder();
  const filled = hasAddressText(address) || isGeolocated(address);
  const [step, setStep] = useState<"search" | "confirm">(filled ? "confirm" : "search");
  const [draft, setDraft] = useState<Address>(address);
  const [flat, setFlat] = useState("");
  const [q, setQ] = useState(filled ? addressLine({ ...address, label: "", country: "" }) : "");
  const [results, setResults] = useState<GeoSuggestion[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [map, setMap] = useState<{ center?: { lat: number; lon: number }; base: Address } | null>(null);
  const seq = useRef(0);
  const lastRun = useRef("");

  const run = useCallback(async (text: string) => {
    const t = text.trim();
    if (t.length < 3) return;
    lastRun.current = t;
    const id = ++seq.current;
    setStatus("loading");
    try {
      const r = await api.get<GeoSuggestion[]>(`/geo/search?q=${encodeURIComponent(t.slice(0, 200))}`);
      if (id !== seq.current) return;
      setResults(r);
      setStatus("done");
    } catch (e) {
      if (id === seq.current) setStatus(e instanceof OfflineError ? "offline" : "error");
    }
  }, []);

  // Además del botón, busca solo al dejar de escribir
  useEffect(() => {
    if (step !== "search" || !geocoder) return;
    const t = q.trim();
    if (t.length < 5 || t === lastRun.current) return;
    const h = window.setTimeout(() => void run(t), 900);
    return () => window.clearTimeout(h);
  }, [q, step, geocoder, run]);

  const manual = () => {
    if (!hasAddressText(draft) && q.trim()) setDraft({ ...draft, street: q.trim() });
    setStep("confirm");
  };
  const openMap = (center?: { lat: number; lon: number }) => {
    const base = step === "search" && q.trim() ? { ...blankAddress(draft.label), id: draft.id, country: "", street: q.trim() } : draft;
    setMap({ center, base });
  };

  function pick(s: GeoSuggestion) {
    if (s.approx === "locality") {
      openMap({ lat: s.lat, lon: s.lon });
      return;
    }
    const d = typedDetails(q);
    let street = s.street;
    // El número escrito, si el resultado es solo la calle
    if (street && d.number && !/\d/.test(street)) street = `${street}, ${d.number}`;
    setDraft({ label: draft.label, id: draft.id, street, city: s.city, region: s.region, postalCode: s.postalCode, country: s.country, lat: s.lat, lon: s.lon });
    setFlat(d.flat);
    setStep("confirm");
  }

  function save() {
    const street = [draft.street.trim(), flat.trim()].filter(Boolean).join(", ").slice(0, 200);
    onSave({ ...draft, street, from: null });
  }

  const f = (k: "street" | "city" | "region" | "postalCode" | "country", label: string, extra = "") => (
    <label className={`block ${extra}`}>
      <span className="label">{label}</span>
      <input className="input" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
    </label>
  );
  const canSave = hasAddressText({ ...draft, street: draft.street || flat }) || isGeolocated(draft);
  const approx = results[0]?.approx;

  return createPortal(
    <>
      <Modal
        title={step === "search" ? "Buscar dirección" : "Confirma la dirección"}
        onClose={() => !map && onClose()}
        size="md"
        full
        footer={
          step === "confirm" ? (
            <>
              {onRemove && <button type="button" className="btn-danger mr-auto" onClick={onRemove}>Quitar</button>}
              {geocoder && <button type="button" className="btn-ghost" onClick={() => { setStep("search"); setStatus("idle"); lastRun.current = ""; }}>{filled ? "Buscar otra" : "Cambiar"}</button>}
              <button type="button" className="btn-primary" disabled={!canSave || saving} onClick={save}>{saving ? "Guardando…" : "Guardar dirección"}</button>
            </>
          ) : (
            <>
              <button type="button" className="btn-ghost border border-slate-200" onClick={manual}>Escribirla a mano</button>
              <button type="button" className="btn-ghost border border-indigo-300 text-indigo-800" onClick={() => openMap()}><Icon name="map" /> Ponerla en el mapa</button>
            </>
          )
        }
      >
        {step === "search" ? (
          <div className="space-y-3 p-4">
            {geocoder ? (
              <>
                <div className="flex gap-2">
                  <input
                    className="input"
                    type="search"
                    enterKeyHint="search"
                    autoFocus
                    placeholder="Calle, número y localidad"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); void run(q); } }}
                    aria-label="Buscar dirección"
                  />
                  <button type="button" className="btn-primary shrink-0" disabled={q.trim().length < 3 || status === "loading"} onClick={() => void run(q)}>Buscar</button>
                </div>
                {status === "idle" && <p className="text-sm text-slate-500">Escribe lo que sepas, por ejemplo «calle Larios, Málaga», y pulsa Buscar.</p>}
                {status === "loading" && <p className="rounded-xl bg-indigo-50 px-3 py-3 text-sm font-medium text-indigo-900" role="status">Buscando…</p>}
                {status === "done" && results.length > 0 && (
                  <>
                    <p className={`text-sm font-medium ${approx ? "rounded-xl bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-200" : "text-slate-600"}`}>
                      {approx === "locality"
                        ? "No he encontrado la calle. Toca la zona y pon la chincheta en el mapa."
                        : approx === "similar"
                          ? "No he encontrado exactamente eso. ¿Es alguna de estas?"
                          : `${results.length} ${results.length === 1 ? "resultado" : "resultados"} · toca el correcto`}
                    </p>
                    <ul className="space-y-2">
                      {results.map((s, i) => (
                        <li key={i}>
                          <button type="button" className="flex w-full items-start gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-left text-sm hover:border-indigo-400 hover:bg-indigo-50" onClick={() => pick(s)}>
                            <Icon name="map" className="mt-0.5 text-indigo-700" />
                            <span className="min-w-0 flex-1">{s.label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="text-right text-[10px] text-slate-400">Datos © OpenStreetMap</p>
                  </>
                )}
                {status === "done" && results.length === 0 && (
                  <p className="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-900 ring-1 ring-amber-200" role="status">
                    No he encontrado esa dirección. He probado también sin el piso ni la puerta. Puedes ponerla en el mapa o escribirla a mano.
                  </p>
                )}
                {(status === "error" || status === "offline") && (
                  <div className="space-y-2 rounded-xl bg-red-50 px-3 py-3 text-sm text-red-800 ring-1 ring-red-200" role="alert">
                    <p>{status === "offline" ? "Sin conexión con tu servidor. Tu texto sigue ahí." : "El buscador no responde. Tu texto sigue ahí."}</p>
                    <button type="button" className="btn-ghost border border-red-200" onClick={() => void run(q)}>Reintentar</button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">El buscador de direcciones está desactivado en el servidor: puedes ponerla en el mapa o escribirla a mano.</p>
            )}
          </div>
        ) : (
          <div className="space-y-3 p-4">
            <AddressTypeChips value={draft.label} onChange={(label) => setDraft({ ...draft, label })} />
            {isGeolocated(draft) ? (
              <div>
                <MiniMap address={draft} className="h-40 w-full" />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost border border-indigo-300 text-indigo-800" onClick={() => openMap()}><Icon name="map" /> Mover la chincheta</button>
                  <button type="button" className="btn-ghost text-slate-500" onClick={() => setDraft({ ...draft, lat: null, lon: null })}>Quitar la chincheta</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
                <span className="flex-1">Sin punto en el mapa.</span>
                <button type="button" className="btn-ghost border border-indigo-300 text-indigo-800" onClick={() => openMap()}><Icon name="map" /> Ponerla en el mapa</button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {f("street", "Calle y número", "col-span-2")}
              <label className="col-span-2 block">
                <span className="label">Piso, puerta <span className="font-normal text-slate-400">(opcional)</span></span>
                <input className="input" value={flat} onChange={(e) => setFlat(e.target.value)} />
              </label>
              {f("postalCode", "C. postal")}
              {f("city", "Ciudad")}
              {f("region", "Provincia")}
              {f("country", "País")}
            </div>
          </div>
        )}
      </Modal>
      {map && (
        <MapWindow
          address={map.base}
          center={map.center}
          onClose={() => setMap(null)}
          onPick={(p) => {
            setDraft({ ...map.base, ...p });
            setMap(null);
            setStep("confirm");
          }}
        />
      )}
    </>,
    document.body,
  );
}
