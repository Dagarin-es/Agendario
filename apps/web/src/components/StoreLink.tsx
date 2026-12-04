import { openExternal, storeName } from "../lib/open";
import { isApp } from "../lib/platform";
import { Icon } from "./Icon";

/** Botón «Ver en <tienda> ↗» de un regalo, una idea o un deseo con enlace. */
export function StoreLink({ url, className = "" }: { url: string | null | undefined; className?: string }) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return (
    <a
      className={`store-link ${className}`}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Ver en ${storeName(url)}`}
      aria-label={`Ver en ${storeName(url)}`}
      onClick={(e) => {
        e.stopPropagation();
        if (isApp) {
          e.preventDefault();
          openExternal(url);
        }
      }}
    >
      <span className="truncate">Ver en {storeName(url)}</span>
      <Icon name="external" size={14} />
    </a>
  );
}
