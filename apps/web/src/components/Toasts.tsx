import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { hideToast, subscribeToast, type Toast } from "../lib/toast";

/** El aviso breve de abajo (uno a la vez). */
export function Toasts() {
  const [t, setT] = useState<Toast | null>(null);
  useEffect(() => subscribeToast(setT), []);
  if (!t) return null;
  return createPortal(
    <div className="toast" role="status">
      <span className="min-w-0 truncate">{t.text}</span>
      {t.undo && (
        <button type="button" className="toast-undo" onClick={() => { hideToast(); t.undo!(); }}>Deshacer</button>
      )}
      {t.action && (
        <button type="button" className="toast-undo" onClick={() => { hideToast(); t.action!.run(); }}>{t.action.label}</button>
      )}
    </div>,
    document.body,
  );
}
