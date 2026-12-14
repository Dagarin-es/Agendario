import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import type { LiteImportResult, LiteImportSummary } from "@agendario/shared";
import { api } from "../lib/api";
import { Section } from "./Section";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Lo que trae (o lo que se ha añadido), sin las líneas a cero salvo los contactos. */
function lines(r: LiteImportResult) {
  return [
    plural(r.contacts, "contacto", "contactos"),
    r.tags && plural(r.tags, "etiqueta", "etiquetas"),
    r.gifts && plural(r.gifts, "regalo", "regalos"),
    r.appointments && plural(r.appointments, "cita", "citas"),
    r.notes && plural(r.notes, "apunte", "apuntes"),
    r.reminders && plural(r.reminders, "aviso", "avisos"),
    r.events && plural(r.events, "efeméride", "efemérides"),
    r.projects && plural(r.projects, "proyecto", "proyectos"),
  ].filter(Boolean) as string[];
}

/** Ajustes › Sincronización › Traer de Agendario Lite: elegir la copia, ver lo que trae y confirmar. */
export function LiteImport() {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [found, setFound] = useState<LiteImportSummary | null>(null);
  const [done, setDone] = useState<LiteImportResult | null>(null);
  const [busy, setBusy] = useState<"open" | "run" | null>(null);
  const [error, setError] = useState("");

  const open = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy("open");
    setError("");
    setDone(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("password", password);
      setFound(await api.post<LiteImportSummary>("/import/lite/open", form));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    setFound(null);
    setFile(null);
    setPassword("");
    if (input.current) input.current.value = "";
  };

  const run = async () => {
    setBusy("run");
    setError("");
    try {
      // Con FormData la espera admitida es larga: una copia grande tarda
      const result = await api.post<LiteImportResult>("/import/lite/run", new FormData());
      setDone(result);
      reset();
      await qc.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const cancel = () => {
    setFound(null);
    void api.del("/import/lite").catch(() => undefined);
  };

  const nothing = done && !Object.values(done).some(Boolean);

  return (
    <Section icon="📲" title="Importar un fichero .agendario o la copia de la Lite" desc="Trae aquí lo que exportaste con «Exportar mis datos» o la copia de Agendario Lite. Se añade a tu usuario: no se borra ni se cambia nada de lo que ya hay.">
      {!found && (
        <form onSubmit={open} className="space-y-3">
          <p className="text-sm text-slate-600">Elige el fichero <strong>.agendario</strong>, o el de <strong>«Pasar a Agendario»</strong> de la Lite. Si lleva contraseña, escríbela.</p>
          <input ref={input} type="file" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(""); setDone(null); }} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost" onClick={() => input.current?.click()}>Elegir fichero…</button>
            <span className="min-w-0 break-all text-sm text-slate-500">{file ? file.name : "Ningún fichero elegido"}</span>
          </div>
          <label className="block max-w-sm">
            <span className="label">Contraseña (solo si el fichero está cifrado)</span>
            <input className="input" type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn-primary" disabled={!file || !!busy}>{busy === "open" ? "Abriendo la copia…" : "Ver lo que trae"}</button>
        </form>
      )}

      {found && (
        <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
          <p className="text-sm font-semibold text-indigo-950">
            {found.source === "datos" ? "Fichero de Agendario" : "Copia de Agendario Lite"}{found.createdAt && ` del ${new Date(found.createdAt).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" })}`}
          </p>
          <ul className="list-disc pl-5 text-sm text-slate-700">{lines(found).map((l) => <li key={l}>{l}</li>)}</ul>
          {found.alreadyHere > 0 && (
            <p className="text-sm text-slate-600">{found.alreadyHere === 1 ? "1 contacto ya se trajo antes y no se repite." : `${found.alreadyHere} contactos ya se trajeron antes y no se repiten.`}</p>
          )}
          <p className="text-sm text-slate-600">Se añade a tu usuario. Si alguna persona ya estaba en tu agenda, podrás juntar las dos fichas en Duplicados.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={!!busy} onClick={run}>{busy === "run" ? "Importando…" : "Importar"}</button>
            <button type="button" className="btn-ghost" disabled={!!busy} onClick={cancel}>Cancelar</button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {done && (
        <div role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {nothing ? "No había nada nuevo: todo lo de esa copia ya estaba." : <>✓ Añadido: {lines(done).join(", ")}. <Link className="font-semibold underline" to="/duplicates">Revisar duplicados</Link></>}
        </div>
      )}
    </Section>
  );
}
