/** Aviso breve abajo («Copiado», «Idea sin asignar · Deshacer»). Lo pinta <Toasts/>. */
export interface Toast {
  id: number;
  text: string;
  undo?: () => void;
}
let current: Toast | null = null;
let timer = 0;
let seq = 0;
const subs = new Set<(t: Toast | null) => void>();

const emit = () => subs.forEach((f) => f(current));

export function showToast(text: string, opts: { undo?: () => void; ms?: number } = {}) {
  window.clearTimeout(timer);
  current = { id: ++seq, text, undo: opts.undo };
  emit();
  timer = window.setTimeout(hideToast, opts.ms ?? (opts.undo ? 5000 : 1800));
}
export function hideToast() {
  current = null;
  emit();
}
export function subscribeToast(f: (t: Toast | null) => void) {
  subs.add(f);
  f(current);
  return () => void subs.delete(f);
}
