import { useState } from "react";
import { apiUrl } from "../lib/platform";
import { webHref } from "../lib/open";
import { capLabel } from "../lib/text";
import { Icon } from "./Icon";

/** Icono de la web o foto del perfil (los trae el servidor); si no hay, un globo. */
export function SiteIcon({ href }: { href: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg text-slate-400" aria-hidden="true">
      {href && failed !== href
        ? <img src={apiUrl(`/link-preview/icon?url=${encodeURIComponent(href)}`)} alt="" loading="lazy" className="h-full w-full object-contain" onError={() => setFailed(href)} />
        : <Icon name="web" size={18} />}
    </span>
  );
}

/** Iconos de las webs y redes en la fila de la lista (solo web y con sitio): cada uno abre en pestaña nueva. */
export function ListWebLinks({ webs = [] }: { webs?: { label: string; value: string }[] }) {
  const links = webs.map((w) => ({ ...w, href: webHref(w.value, w.label) })).filter((w) => w.href);
  if (!links.length) return null;
  return (
    <span className="hidden shrink-0 items-center gap-1 px-1 md:flex">
      {links.slice(0, 6).map((w, i) => (
        <a
          key={i}
          href={w.href!}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg p-0.5 transition hover:bg-indigo-50 hover:ring-1 hover:ring-indigo-300"
          title={`${capLabel(w.label) || "Web"}: ${w.value}`}
          aria-label={`Abrir ${capLabel(w.label) || "web"}: ${w.value}`}
        >
          <SiteIcon href={w.href} />
        </a>
      ))}
    </span>
  );
}
