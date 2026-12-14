/**
 * Etiqueta que dice de dónde viene una dirección o un lugar: de un contacto o del buscador de direcciones.
 * Colores fijos (no escalas del tema) para que se lean igual en claro y en oscuro.
 */
export function OrigenTag({ origen, nombre }: { origen: "contacto" | "buscador"; nombre?: string }) {
  const contacto = origen === "contacto";
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold leading-tight"
      style={contacto ? { background: "#4338ca", color: "#fff" } : { background: "#0f766e", color: "#fff" }}
      title={contacto ? "Dirección guardada en un contacto" : "Dirección del buscador de direcciones"}
    >
      <span aria-hidden="true">{contacto ? "👤" : "🔎"}</span>
      {contacto ? (nombre ? `De ${nombre}` : "Contacto") : "Buscador"}
    </span>
  );
}
