import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { oneLineAddress, type Address, type ContactDetail } from "@agendario/shared";
import { api } from "../lib/api";
import { capLabel } from "../lib/text";
import { Modal } from "./Dialogs";
import { Icon } from "./Icon";

const isWork = (a: Address) => a.label.trim().toLowerCase() === "trabajo";

/**
 * «Usar la dirección de <empresa>»: añade como «trabajo» una dirección enlazada a la de la empresa.
 * Queda marcada de dónde viene y se actualiza sola cuando la empresa la cambia.
 */
export function UseCompanyAddress({ companyId, addresses, onApply, className = "" }: { companyId: string; addresses: Address[]; onApply: (next: Address[]) => void; className?: string }) {
  const { data } = useQuery({ queryKey: ["contact", companyId], queryFn: () => api.get<ContactDetail>(`/contacts/${companyId}`) });
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  // Las que se pueden enlazar: propias de la empresa y que este contacto no tenga ya enlazadas
  const available = (data?.addresses ?? []).filter((a) => a.id && !a.from && !addresses.some((x) => x.from?.contactId === companyId && x.from.addressId === a.id));
  if (!data || !available.length) return null;
  const work = addresses.findIndex(isWork);

  function apply(replace: boolean) {
    const src = available[sel] ?? available[0]!;
    const { id: _id, label: _label, from: _from, ...rest } = src;
    const linked: Address = { ...rest, label: "trabajo", from: { contactId: companyId, addressId: src.id!, name: data!.displayName } };
    if (replace && work >= 0) onApply(addresses.map((a, i) => (i === work ? { ...linked, id: a.id } : a)));
    else onApply([...addresses, linked].slice(0, 10));
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className={`btn-ghost border border-indigo-300 text-indigo-800 ${className}`}
        onClick={() => { setSel(0); if (available.length === 1 && work < 0) apply(false); else setOpen(true); }}
      >
        <Icon name="link" /> Usar la dirección de {data.displayName}
      </button>
      {open && (
        <Modal
          title={`Dirección de ${data.displayName}`}
          onClose={() => setOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn-ghost mr-auto" onClick={() => setOpen(false)}>Cancelar</button>
              {work >= 0 ? (
                <>
                  <button type="button" className="btn-ghost border border-slate-200" onClick={() => apply(false)}>Añadir aparte</button>
                  <button type="button" className="btn-primary" onClick={() => apply(true)}>Sustituir la de trabajo</button>
                </>
              ) : (
                <button type="button" className="btn-primary" onClick={() => apply(false)}>Usar esta dirección</button>
              )}
            </>
          }
        >
          <div className="space-y-2 p-4">
            {work >= 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">Ya tiene una dirección de trabajo: {oneLineAddress(addresses[work]!)}</p>}
            {available.map((a, i) => (
              <label key={a.id} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${sel === i ? "border-indigo-500 bg-indigo-50" : "border-slate-200"}`}>
                <input type="radio" className="mt-1" checked={sel === i} onChange={() => setSel(i)} />
                <span>
                  <span className="block text-xs font-medium uppercase tracking-wide text-slate-500">{capLabel(a.label) || "Dirección"}</span>
                  {oneLineAddress(a)}
                </span>
              </label>
            ))}
            <p className="text-xs text-slate-500">Queda enlazada: si la empresa la cambia, aquí cambia sola.</p>
          </div>
        </Modal>
      )}
    </>
  );
}
