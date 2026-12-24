import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Appointment, AppointmentThumb } from "@agendario/shared";
import { api } from "../lib/api";
import { useAlert } from "./Dialogs";
import { Icon, type IconName } from "./Icon";

export const thumbs: Record<AppointmentThumb, { icon: IconName; label: string }> = {
  up: { icon: "thumbUp", label: "Fue bien" },
  neutral: { icon: "meh", label: "Normal" },
  down: { icon: "thumbDown", label: "Fue mal" },
};

/**
 * Valorar una cita pasada de un toque, sin abrirla. Sin valorar (y sin resultado) salen el aviso y los
 * tres botones; valorada, solo el icono elegido, y al tocarlo vuelven a salir para cambiarlo o quitarlo.
 */
export function ThumbPicker({ x }: { x: Appointment }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: (thumb: AppointmentThumb | null) => api.put(`/appointments/${x.id}/thumb`, { thumb }),
    onSuccess: async () => {
      await Promise.all(["appointments", "appointment", "project"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      setOpen(false);
    },
    onError: (e) => { void showAlert(`No se ha podido guardar. ${(e as Error).message}`); },
  });
  const chosen = x.thumb ? thumbs[x.thumb] : null;
  if (!chosen && x.result && !open) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
      {!chosen && !x.result && <span className="text-[13px] font-bold text-orange-800">Falta anotar el resultado</span>}
      {chosen && !open ? (
        <button type="button" className="glass glass-btn flex h-10 w-12 items-center justify-center" onClick={() => setOpen(true)} aria-label={`${chosen.label}. Tocar para cambiar`} title={`${chosen.label} · cambiar`}>
          <Icon name={chosen.icon} size={20} />
        </button>
      ) : (
        <div className="flex gap-1.5">
          {(Object.keys(thumbs) as AppointmentThumb[]).map((k) => (
            <button key={k} type="button" className="glass glass-btn flex h-10 w-12 items-center justify-center" aria-pressed={x.thumb === k} aria-label={thumbs[k].label} title={thumbs[k].label}
              disabled={save.isPending} onClick={() => save.mutate(x.thumb === k ? null : k)}>
              <Icon name={thumbs[k].icon} size={20} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
