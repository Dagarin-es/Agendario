import { useEffect, useState } from "react";
import { useLinkImage } from "../lib/linkRead";
import { ImagePicker } from "./GiftExtras";

/**
 * Imagen de una idea o un deseo nuevo: si el enlace tiene foto, sale ya puesta, con «Cambiar» y «Quitar».
 * Lo que se ve es lo que se guarda.
 */
export function useIdeaImage(url: string, onPrice?: (cents: number) => void) {
  const web = useLinkImage(url);
  const [file, setFile] = useState<File | null>(null);
  const [removed, setRemoved] = useState(false);
  useEffect(() => setRemoved(false), [url]);
  useEffect(() => {
    if (web.priceCents != null) onPrice?.(web.priceCents);
  }, [web.priceCents]);

  const field = (
    <div className="space-y-1">
      <ImagePicker
        current={removed ? null : web.src}
        file={file}
        onChange={(f) => { setFile(f); if (f) setRemoved(false); }}
        onRemove={() => setRemoved(true)}
        hint={web.loading ? "Buscando la foto…" : web.src || file ? undefined : removed ? <button type="button" className="font-semibold text-indigo-700" onClick={() => setRemoved(false)}>Deshacer: volver a la foto de la web</button> : "Si pones un enlace, se intenta sacar la foto de la web."}
      />
    </div>
  );

  /** Después de crear: deja guardada exactamente la imagen que se estaba viendo. */
  async function apply(row: { id?: string; imageKey?: string | null }, base: "gift-ideas" | "wishes", api: { put: (p: string, b: unknown) => Promise<unknown>; del: (p: string) => Promise<unknown> }) {
    if (!row.id) return; // guardado sin conexión
    const path = `/${base}/${row.id}/image`;
    if (file) {
      const fd = new FormData();
      fd.append("photo", file);
      await api.put(path, fd);
    } else if (removed) {
      if (row.imageKey) await api.del(path).catch(() => undefined);
    } else if (web.image && (web.fromPhone || !row.imageKey)) {
      await api.put(path, { url: web.image }).catch(() => undefined);
    }
  }
  const reset = () => { setFile(null); setRemoved(false); };
  return { field, apply, reset };
}
