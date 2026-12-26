import { ErrorText } from "../components/ErrorText";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type { Address, ContactDetail } from "@agendario/shared";
import { AddressDialog, addressFromMapsLink, type MapsLinkResult } from "../components/AddressSearch";
import { ContactPicker } from "../components/ContactPicker";
import { useAlert } from "../components/Dialogs";
import { Icon, Emo } from "../components/Icon";
import { api } from "../lib/api";
import { leaveShare } from "../lib/leaveShare";

/**
 * «Compartir» desde Google Maps → Agendario (solo en la app): se lee el enlace, se elige el contacto (o la empresa) y se
 * abre el diálogo de dirección ya relleno, con el tipo (casa, trabajo…) y el mapa para afinar la chincheta.
 */
export function ShareMapsPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const showAlert = useAlert();
  const text = [params.get("title"), params.get("text")].filter(Boolean).join("\n");
  const [contact, setContact] = useState<{ id: string; displayName: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["share-maps", text],
    queryFn: () => api.post<MapsLinkResult>("/geo/from-link", { text }),
    staleTime: Infinity,
    retry: false,
  });

  const save = async (a: Address) => {
    if (!contact) return;
    setSaving(true);
    try {
      const c = await api.get<ContactDetail>(`/contacts/${contact.id}`);
      await api.patch(`/contacts/${contact.id}`, { addresses: [...c.addresses, { ...a, id: undefined }] });
      void qc.invalidateQueries({ queryKey: ["contact", contact.id] });
      void qc.invalidateQueries({ queryKey: ["contacts"] });
      leaveShare(nav, `/contacts/${contact.id}`, `Dirección guardada en ${contact.displayName}`);
    } catch (e) {
      setSaving(false);
      void showAlert("No se ha podido guardar", (e as Error).message);
    }
  };

  const draft: Address | null = data ? addressFromMapsLink(data, "casa") : null;
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-xl font-semibold"><Emo e="📍" /> Guardar dirección</h1>
      <div className="card flex items-start gap-3">
        <Icon name="map" className="mt-1 shrink-0 text-indigo-700" />
        <div className="min-w-0">
          {isLoading ? <p className="font-medium">Leyendo el enlace de Google Maps…</p> : error ? (
            <ErrorText className="text-sm text-red-700">{(error as Error).message}</ErrorText>
          ) : (
            <>
              <p className="truncate font-medium">{data?.name || "Lugar de Google Maps"}</p>
              <p className="text-sm text-slate-600">{draft && [draft.street, draft.postalCode, draft.city].filter(Boolean).join(", ") || "Solo se han podido sacar las coordenadas: podrás ponerle la calle."}</p>
              {data?.lat != null && <p className="text-xs tabular-nums text-slate-400">{data.lat.toFixed(6)}, {data.lon?.toFixed(6)}</p>}
            </>
          )}
        </div>
      </div>
      {!isLoading && !error && (
        <div className="grid gap-2">
          <button type="button" className="btn-primary w-full" onClick={() => setPicking(true)}>{contact ? `Para ${contact.displayName} · cambiar` : "¿De quién es esta dirección?"}</button>
          {contact && <button type="button" className="btn-primary w-full" onClick={() => setEditing(true)}>Elegir tipo (casa, trabajo…) y guardar</button>}
        </div>
      )}
      {error && <button type="button" className="btn-ghost w-full border border-slate-200" onClick={() => leaveShare(nav, "/")}>Cerrar</button>}
      {picking && <ContactPicker title="¿De quién es la dirección?" onClose={() => setPicking(false)} onPick={(c) => { setContact(c); setPicking(false); setEditing(true); }} />}
      {editing && contact && draft && <AddressDialog address={draft} saving={saving} onClose={() => setEditing(false)} onSave={(a) => void save(a)} />}
    </div>
  );
}
