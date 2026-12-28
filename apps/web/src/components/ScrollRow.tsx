import { useRef } from "react";
import { useScrollMore } from "../lib/scrollMore";

/** Fila de etiquetas que se desplaza de lado; con flechas de cristal si hay más a un lado. */
export function ScrollRow({ className, dep, children, role, label }: { className: string; dep?: unknown; children: React.ReactNode; role?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { more, slide } = useScrollMore(ref, dep);
  return (
    <div className="relative">
      <div ref={ref} className={`${className} no-bar`} role={role} aria-label={label}>{children}</div>
      {more.left && <button type="button" className="subtabs-more is-left is-mid" onClick={() => slide(-1)} aria-label="Ver etiquetas anteriores"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>}
      {more.right && <button type="button" className="subtabs-more is-right is-mid" onClick={() => slide(1)} aria-label="Ver más etiquetas"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>}
    </div>
  );
}
