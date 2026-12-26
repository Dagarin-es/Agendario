import { ErrorText, errorHelp } from "./ErrorText";
import { createPortal } from "react-dom";
import { nativeConfirm } from "../lib/nativeDialogs";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

// ---------- Modal genérico ----------

/**
 * Ventana emergente con el estilo de la app. En el móvil ocupa toda la pantalla si `full`;
 * en escritorio se centra. Se cierra con Esc o tocando el fondo.
 */
// Bloqueo del desplazamiento del fondo con contador: con ventanas anidadas que se cierran en otro orden,
// guardar y restaurar el valor anterior dejaba el fondo bloqueado para siempre.
let locks = 0;
let before = "";
function lockScroll() {
  if (locks++ === 0) { before = document.body.style.overflow; document.body.style.overflow = "hidden"; }
}
function unlockScroll() {
  if (locks > 0 && --locks === 0) document.body.style.overflow = before;
}

export function Modal({
  title, onClose, children, footer, size = "md", full, animate = true, high,
}: {
  /** Por encima de pantallas completas como el mapa (z-60) */
  high?: boolean;
  title?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  full?: boolean;
  /** Sin animación de entrada. Para ventanas que se abren justo al cerrarse un diálogo del sistema (elegir archivo):
   *  ahí el navegador no avanza la animación hasta que se mueve el ratón y la ventana quedaba invisible. */
  animate?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      document.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [onClose]);

  const width = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-5xl" }[size];
  // Se pinta en <body>: un recuadro de cristal (backdrop-filter) o con overflow oculto lo recortaría
  return createPortal(
    <div className={`modal-wrap fixed inset-0 ${high ? "z-[70]" : "z-50"} flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] pt-[var(--sat)] pb-[var(--sab)] sm:items-center sm:p-4`} onMouseDown={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
        // Un formulario dentro de la ventana no debe enviar el de la página (p. ej. la edición del contacto)
        onSubmit={(e) => e.stopPropagation()}
        className={`modal-glass flex w-full flex-col overflow-hidden ${width} ${
          full ? "h-full sm:h-[90vh] sm:rounded-2xl" : "max-h-[90dvh] rounded-t-2xl sm:rounded-2xl"
        } ${animate ? "animate-[dialogIn_.15s_ease-out]" : ""}`}
      >
        {title !== undefined && (
          <div className="modal-head flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            <div className="min-w-0 flex-1 font-semibold">{title}</div>
            <button className="modal-x btn-ghost -mr-2 px-2.5 text-lg leading-none" onClick={onClose} aria-label="Cerrar">✕</button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="modal-foot flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Confirmación y avisos ----------

type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  /** Solo un botón «Entendido» (aviso, no pregunta). */
  alert?: boolean;
};
type Ask = (o: ConfirmOptions) => Promise<boolean>;

const ConfirmCtx = createContext<Ask>(async () => false);

/** `const confirm = useConfirm(); if (await confirm({ title: "¿Borrar?", danger: true })) …` */
export const useConfirm = () => useContext(ConfirmCtx);

/** Aviso simple con el diseño de la app (sustituye a alert()). */
export function useAlert() {
  const ask = useConfirm();
  return useCallback((title: string, message?: ReactNode) => ask({ title, message, alert: true }).then(() => undefined), [ask]);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  const ask = useCallback<Ask>(async (o) => {
    // En el iPad, el aviso del sistema (salvo que el mensaje lleve algo más que texto)
    // En el aviso del sistema no cabe la (i) de los errores: la explicación va escrita debajo
    const help = o.alert && typeof o.message === "string" ? errorHelp(o.message) : undefined;
    const native = await nativeConfirm({
      title: o.title, message: help ? `${o.message}\n\n${help[1]}\n\n${help[2]}` : o.message, confirm: o.confirmText ?? (o.alert ? "Entendido" : "Aceptar"),
      ...(o.alert ? {} : { cancel: o.cancelText ?? "Cancelar" }), danger: !!o.danger,
    });
    return native ?? new Promise<boolean>((resolve) => setState({ ...o, resolve }));
  }, []);
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  useEffect(() => {
    if (state) setTimeout(() => okRef.current?.focus(), 0);
  }, [state]);

  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      {state && (
        <Modal
          size="sm"
          onClose={() => close(false)}
          footer={
            <>
              {!state.alert && (
                <button className="glass glass-btn gb" onClick={() => close(false)}>{state.cancelText ?? "Cancelar"}</button>
              )}
              <button
                ref={okRef}
                className={`glass glass-btn gb ${state.danger ? "gb-danger" : "gb-primary"}`}
                onClick={() => close(true)}
              >
                {state.confirmText ?? (state.alert ? "Entendido" : "Aceptar")}
              </button>
            </>
          }
        >
          <div className="flex gap-3 px-5 py-5">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${state.danger ? "bg-red-100 text-red-600" : "bg-indigo-100 text-indigo-700"}`}>
              {state.danger ? "!" : state.alert ? "i" : "?"}
            </div>
            <div className="min-w-0 space-y-1.5">
              <h2 className="font-semibold text-slate-900">{state.title}</h2>
              {state.message && (state.alert ? <ErrorText className="text-sm text-slate-600">{state.message}</ErrorText> : <div className="text-sm text-slate-600">{state.message}</div>)}
            </div>
          </div>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}
