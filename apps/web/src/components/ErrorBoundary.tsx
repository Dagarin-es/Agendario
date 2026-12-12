import { Component, type ErrorInfo, type ReactNode } from "react";
import { APP_VERSION } from "@agendario/shared";
import { copyValue } from "./Copyable";

interface Props {
  children: ReactNode;
  /** Al cambiar (p. ej. la ruta), se vuelve a intentar */
  resetKey?: string;
  /** Sustituto propio (p. ej. para el mini mapa); si no, la pantalla de error */
  fallback?: ReactNode;
}

/** Evita la página en blanco: si algo falla al pintar, se explica y se puede reintentar. */
export class ErrorBoundary extends Component<Props, { error: Error | null; stack: string }> {
  state = { error: null as Error | null, stack: "" };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ stack: info.componentStack ?? "" });
    console.error("Agendario:", error, info.componentStack);
  }
  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null, stack: "" });
  }
  render() {
    const { error, stack } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    const detail = `Agendario ${APP_VERSION} · ${window.location.pathname}\n${error.name}: ${error.message}\n${error.stack ?? ""}\n${stack}`.slice(0, 4000);
    return (
      <div className="card mx-auto my-6 max-w-lg space-y-3" role="alert">
        <h2 className="text-lg font-semibold">Algo ha fallado al mostrar esta pantalla</h2>
        <p className="text-sm text-slate-600">Tus datos están bien. Prueba otra vez; si se repite, copia el detalle y envíalo.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Reintentar</button>
          <button type="button" className="btn-ghost border border-slate-200" onClick={() => void copyValue(detail, "Detalle copiado")}>Copiar el detalle</button>
          <a className="btn-ghost" href="/">Ir al principio</a>
        </div>
        <pre className="max-h-40 overflow-auto rounded-lg bg-slate-100 p-2 text-[11px] text-slate-600">{`${error.name}: ${error.message}`}</pre>
      </div>
    );
  }
}
