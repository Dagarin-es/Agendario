import { isLite } from "../lib/platform";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import type { Project } from "@agendario/shared";
import { api } from "../lib/api";
import { useAlert, useConfirm } from "./Dialogs";
import { Emo } from "./Icon";

/** Lo que usan las citas, llamadas y avisos para enlazarse con un proyecto. */

export const useProjects = () => useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects"), staleTime: 30_000, enabled: !isLite });

/**
 * Desplegable «Proyecto»: primero aquellos en los que participa alguna de las personas; después, el resto.
 * Solo salen los abiertos (y el ya elegido). Sin ningún proyecto no se muestra nada.
 */
export function ProjectSelect({ value, onChange, contactIds }: { value: string | null; onChange: (id: string | null) => void; contactIds: string[] }) {
  if (isLite) return null; // sin proyectos en Lite (valor fijo al compilar)
  const { data = [] } = useProjects();
  const usable = data.filter((p) => !p.closedAt || p.id === value);
  if (!usable.length) return null;
  const theirs = usable.filter((p) => p.participants.some((x) => contactIds.includes(x.id)));
  const others = usable.filter((p) => !theirs.includes(p));
  const option = (p: Project) => <option key={p.id} value={p.id}>{p.name}{p.closedAt ? " (cerrado)" : ""}</option>;
  return (
    <label className="block">
      <span className="label">Proyecto</span>
      <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Ninguno</option>
        {theirs.length > 0 && others.length > 0 ? (
          <>
            <optgroup label={contactIds.length > 1 ? "Sus proyectos" : "Proyectos de esta persona"}>{theirs.map(option)}</optgroup>
            <optgroup label="Otros proyectos">{others.map(option)}</optgroup>
          </>
        ) : usable.map(option)}
      </select>
    </label>
  );
}

/** Etiqueta con el nombre del proyecto, que lleva a él. */
export function ProjectChip({ id }: { id: string | null | undefined }) {
  if (isLite) return null; // sin proyectos en Lite (valor fijo al compilar)
  const { data = [] } = useProjects();
  const p = id ? data.find((x) => x.id === id) : undefined;
  if (!p) return null;
  return (
    <Link to={`/projects/${p.id}`} className="inline-flex max-w-full items-center gap-1 rounded px-1.5 py-px text-xs font-medium text-indigo-800 ring-1 ring-indigo-200 hover:bg-indigo-50" title="Abrir el proyecto">
      <Emo e="🗂️" /> <span className="truncate">{p.name}</span>
    </Link>
  );
}

/**
 * Tras guardar algo en un proyecto en el que la persona no está: se pregunta si se añade
 * o si ha sido algo puntual.
 */
export function useAskJoinProject() {
  const { data = [] } = useProjects();
  const confirm = useConfirm();
  const showAlert = useAlert();
  const qc = useQueryClient();
  return async (projectId: string | null | undefined, people: { id: string; displayName: string }[]) => {
    const p = projectId ? data.find((x) => x.id === projectId) : undefined;
    if (!p) return;
    const missing = people.filter((x) => !p.participants.some((y) => y.id === x.id));
    if (!missing.length) return;
    const names = missing.map((x) => x.displayName).join(", ");
    const yes = await confirm({
      title: missing.length > 1 ? "¿Añadirlas al proyecto?" : "¿Añadirla al proyecto?",
      message: `${names} no ${missing.length > 1 ? "participan" : "participa"} en «${p.name}».`,
      confirmText: "Añadir al proyecto",
      cancelText: "Es puntual",
    });
    if (!yes) return;
    try {
      await api.post(`/projects/${p.id}/contacts`, { contactIds: missing.map((x) => x.id) });
    } catch (e) {
      await showAlert("No se ha podido añadir al proyecto", (e as Error).message);
    }
    await qc.invalidateQueries({ queryKey: ["projects"] });
    await qc.invalidateQueries({ queryKey: ["project", p.id] });
  };
}
