import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { Project } from "@agendario/shared";
import { api } from "../lib/api";
import { classHex, openMenu, type MenuBlock } from "../lib/nativeDialogs";
import { useAlert, useConfirm } from "./Dialogs";
import { Chevron } from "./Chevron";
import { Emo, Icon } from "./Icon";
import { tagColorClasses } from "./Tags";

/** Lo que usan las citas, llamadas y avisos para enlazarse con un proyecto. */

export const useProjects = () => useQuery({ queryKey: ["projects"], queryFn: () => api.get<Project[]>("/projects"), staleTime: 30_000 });

type Look = Pick<Project, "color" | "emoji">;

/** El distintivo de un proyecto: su emoji (o la carpeta) sobre su color. */
export function ProjectMark({ p, size = 28 }: { p?: Look | null; size?: number }) {
  const color = p?.color ? tagColorClasses[p.color].chip : "bg-slate-100 text-slate-500 ring-slate-200";
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-lg leading-none ring-1 ${color}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.56) }}>
      {p?.emoji ? p.emoji : <Icon name="folder" size={Math.round(size * 0.56)} />}
    </span>
  );
}

/**
 * Desplegable «Proyecto»: primero aquellos en los que participa alguna de las personas; después, el resto.
 * Solo salen los abiertos (y el ya elegido). Sin ningún proyecto no se muestra nada.
 * Es propio (el de Android no pinta colores) y se abre en el propio hueco, para no cortarse en una ventana.
 */
export function ProjectSelect({ value, onChange, contactIds, tick }: { value: string | null; onChange: (id: string | null) => void; contactIds: string[]; tick?: ReactNode }) {
  const { data = [] } = useProjects();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);
  const usable = data.filter((p) => !p.closedAt || p.id === value);
  if (!usable.length) return null;
  const theirs = usable.filter((p) => p.participants.some((x) => contactIds.includes(x.id)));
  const others = usable.filter((p) => !theirs.includes(p));
  const current = usable.find((p) => p.id === value);
  const name = (p: Project | undefined) => (p ? `${p.name}${p.closedAt ? " (cerrado)" : ""}` : "Ninguno");
  const split = theirs.length > 0 && others.length > 0;
  const theirsTitle = contactIds.length > 1 ? "Sus proyectos" : "De esta persona";
  const toggle = (e: React.MouseEvent) => {
    if (open) return setOpen(false);
    const entry = (p: Project) => ({ title: `${p.emoji ? `${p.emoji} ` : ""}${name(p)}`, symbol: "folder.fill", ...(p.color ? { color: classHex(tagColorClasses[p.color].dot) } : {}), checked: p.id === value, onSelect: () => onChange(p.id) });
    const blocks: MenuBlock[] = [
      { items: [{ title: "Ninguno", checked: value === null, onSelect: () => onChange(null) }] },
      ...(split ? [{ title: theirsTitle, items: theirs.map(entry) }, { title: "Otros", items: others.map(entry) }] : [{ items: usable.map(entry) }]),
    ];
    openMenu(e.currentTarget, blocks, () => setOpen(true));
  };
  const option = (p: Project | undefined) => {
    const on = (p?.id ?? null) === value;
    return (
      <li key={p?.id ?? "none"} role="option" aria-selected={on}>
        <button type="button" className={`flex min-h-[38px] w-full items-center gap-2 px-2.5 py-1 text-left text-sm hover:bg-indigo-50 ${on ? "bg-indigo-50 font-semibold" : ""}`} onClick={() => { onChange(p?.id ?? null); setOpen(false); }}>
          {p ? <ProjectMark p={p} size={24} /> : <span aria-hidden="true" className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-slate-400">—</span>}
          <span className="min-w-0 flex-1 truncate">{name(p)}</span>
          {on && <span className="shrink-0 font-bold text-indigo-700" aria-hidden="true">✓</span>}
        </button>
      </li>
    );
  };
  const header = (t: string) => <li role="presentation" className="px-2.5 pb-0.5 pt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{t}</li>;
  return (
    <div ref={ref}>
      <span className="label">Proyecto{tick}</span>
      <button type="button" className={`sel-box flex min-h-[44px] w-full items-center gap-2 rounded-xl border bg-white px-2.5 py-1.5 text-left text-sm ${open ? "border-indigo-600 ring-1 ring-indigo-600" : "border-slate-300"}`} aria-haspopup="listbox" aria-expanded={open} aria-label={`Proyecto: ${name(current)}`} onClick={toggle}>
        {current && <ProjectMark p={current} size={26} />}
        <span className={`min-w-0 flex-1 truncate ${current ? "font-medium" : "text-slate-500"}`}>{name(current)}</span>
        <span className="shrink-0 text-slate-500"><Chevron open={open} className="h-4 w-4" /></span>
      </button>
      {open && (
        <ul role="listbox" aria-label="Proyecto" className="menu-glass mt-1 max-h-56 overflow-y-auto rounded-xl py-1" ref={(el) => el?.scrollIntoView({ block: "nearest" })}>
          {option(undefined)}
          {split ? (
            <>
              {header(theirsTitle)}
              {theirs.map(option)}
              {header("Otros")}
              {others.map(option)}
            </>
          ) : usable.map(option)}
        </ul>
      )}
    </div>
  );
}

/** Etiqueta con el nombre del proyecto (con su color y emoji), que lleva a él. */
export function ProjectChip({ id }: { id: string | null | undefined }) {
  const { data = [] } = useProjects();
  const p = id ? data.find((x) => x.id === id) : undefined;
  if (!p) return null;
  const color = p.color ? tagColorClasses[p.color].chip : "text-indigo-800 ring-indigo-200 hover:bg-indigo-50";
  return (
    <Link to={`/projects/${p.id}`} className={`inline-flex max-w-full items-center gap-1 rounded px-1.5 py-px text-xs font-medium ring-1 ${color}`} title="Abrir el proyecto">
      {p.emoji ? <span aria-hidden="true">{p.emoji}</span> : <Emo e="🗂️" />} <span className="truncate">{p.name}</span>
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
