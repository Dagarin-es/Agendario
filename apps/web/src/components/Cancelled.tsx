import { Icon } from "./Icon";

/** 3.5.0 · Citas canceladas: la marca que se ve en todos los sitios donde sale una cita. */

/** Evento de otro calendario marcado como cancelado poniendo «- CANCELADA» detrás del título. */
export const isCancelledTitle = (t: string) => /-\s*CANCELADA\s*$/i.test(t);

export function CancelBadge({ reason, className = "" }: { reason?: string; className?: string }) {
  return (
    <span className={`flex items-start gap-1.5 text-sm font-semibold text-red-700 ${className}`}>
      <Icon name="ban" size={16} className="mt-0.5" />
      <span className="min-w-0 whitespace-pre-line">Cancelada{reason ? <span className="font-normal">: {reason}</span> : null}</span>
    </span>
  );
}
