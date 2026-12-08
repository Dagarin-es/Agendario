/**
 * Importación de .vcf en marcha. Vive fuera de la pantalla «Importar» para que se pueda seguir usando la app
 * mientras tanto y ver cuánto falta (píldora en la cabecera).
 */
import type { QueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { DuplicateMode, ImportResult } from "@agendario/shared";
import { api } from "./api";
import { isLite } from "./platform";

// En Lite todo se escribe en el móvil: lotes pequeños para que el contador avance y la app no se atasque
const MAX_CARDS_PER_BATCH = isLite ? 10 : 200;
const MAX_CHARS_PER_BATCH = 8_000_000; // ~8 MB por petición (las fotos ocupan mucho)

export type ImportJob = {
  running: boolean;
  done: number;
  total: number;
  result: (ImportResult & { tagId: string | null }) | null;
  error: string;
};

let job: ImportJob = { running: false, done: 0, total: 0, result: null, error: "" };
const listeners = new Set<() => void>();
const set = (p: Partial<ImportJob>) => { job = { ...job, ...p }; listeners.forEach((f) => f()); };
export const useImportJob = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => job);
export const clearImportResult = () => { if (!job.running) set({ result: null, error: "", done: 0, total: 0 }); };

function batches(cards: string[]): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  let size = 0;
  for (const c of cards) {
    if (cur.length && (cur.length >= MAX_CARDS_PER_BATCH || size + c.length > MAX_CHARS_PER_BATCH)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(c);
    size += c.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

export async function startImport(
  qc: QueryClient,
  cards: string[],
  opts: { categoriesAsTags: boolean; onDuplicate: DuplicateMode; tag: () => Promise<string | null> },
) {
  if (job.running || !cards.length) return;
  set({ running: true, done: 0, total: cards.length, result: null, error: "" });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["contacts"] });
    qc.invalidateQueries({ queryKey: ["tags"] });
    qc.invalidateQueries({ queryKey: ["upcoming"] });
  };
  try {
    const tagId = await opts.tag();
    const total: ImportResult & { tagId: string | null } = { created: 0, updated: 0, skipped: 0, failed: [], tagId };
    let done = 0;
    let shown = 0;
    for (const part of batches(cards)) {
      const r = await api.post<ImportResult>("/import/vcard", {
        cards: part,
        tagIds: tagId ? [tagId] : [],
        categoriesAsTags: opts.categoriesAsTags,
        onDuplicate: opts.onDuplicate,
      });
      total.created += r.created;
      total.updated += r.updated;
      total.skipped += r.skipped;
      total.failed.push(...r.failed);
      done += part.length;
      set({ done });
      // La lista y los contadores van apareciendo sobre la marcha
      if (!shown || done - shown >= 50) { shown = done; refresh(); }
      await new Promise((ok) => setTimeout(ok, 0)); // deja respirar a la pantalla
    }
    set({ result: total });
  } catch (e) {
    set({ error: (e as Error).message });
  } finally {
    set({ running: false });
    refresh();
  }
}
