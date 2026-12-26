import { iosSwitch } from "../lib/platform";
import { ErrorText } from "../components/ErrorText";
import { Emo } from "../components/Icon";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { socialLabels, stripTracking, type ContactDetail, type SocialLink } from "@agendario/shared";
import { ContactPicker } from "../components/ContactPicker";
import { useAlert } from "../components/Dialogs";
import { api } from "../lib/api";
import { leaveShare } from "../lib/leaveShare";

/**
 * «Compartir» el perfil de una red social (Instagram, Facebook, LinkedIn, X, TikTok) → Agendario (solo en la app):
 * se limpia el enlace (sin códigos de seguimiento), se elige el contacto y se añade a sus webs con la etiqueta de la red.
 */
export function ShareProfilePage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const showAlert = useAlert();
  const text = [params.get("title"), params.get("text")].filter(Boolean).join("\n");
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [target, setTarget] = useState<{ contact: { id: string; displayName: string }; existing: string[] } | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["share-profile", text],
    queryFn: () => api.post<SocialLink>("/geo/social", { text }),
    staleTime: Infinity,
    retry: false,
  });
  const label = data ? socialLabels[data.network] : "";
  // Un enlace que no es de perfil (reel, publicación…) se puede guardar como web normal, limpio
  const [asWeb, setAsWeb] = useState(false);
  const useLabel = data && !data.isProfile && asWeb ? "Web" : label;
  const url = data ? (data.isProfile || !asWeb ? data.url : stripTracking(data.url)) : "";

  const write = async (contactId: string, name: string, mode: "add" | "replace") => {
    setSaving(true);
    try {
      const c = await api.get<ContactDetail>(`/contacts/${contactId}`);
      const same = (l: string) => l.trim().toLowerCase() === useLabel.toLowerCase();
      const urls = mode === "replace" ? [...c.urls.filter((x) => !same(x.label)), { label: useLabel, value: url }] : [...c.urls, { label: useLabel, value: url }];
      await api.patch(`/contacts/${contactId}`, { urls });
      void qc.invalidateQueries({ queryKey: ["contact", contactId] });
      void qc.invalidateQueries({ queryKey: ["contacts"] });
      leaveShare(nav, `/contacts/${contactId}`, `${useLabel} guardado en ${name}`);
    } catch (e) {
      setSaving(false);
      void showAlert("No se ha podido guardar", (e as Error).message);
    }
  };
  const choose = async (c: { id: string; displayName: string }) => {
    setPicking(false);
    const full = await api.get<ContactDetail>(`/contacts/${c.id}`).catch(() => null);
    const existing = (full?.urls ?? []).filter((x) => x.label.trim().toLowerCase() === useLabel.toLowerCase()).map((x) => x.value);
    if (existing.includes(url)) { void showAlert("Ya lo tiene", `${c.displayName} ya tiene ese enlace de ${useLabel}.`); return; }
    if (existing.length) setTarget({ contact: c, existing });
    else void write(c.id, c.displayName, "add");
  };

  const canSave = !!data && (data.isProfile || asWeb) && !data.needsResolve;
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-xl font-semibold"><Emo e="🔗" /> Guardar enlace de {label || "red social"}</h1>
      <div className="card space-y-1">
        {isLoading ? <p className="font-medium">Preparando el enlace…</p> : error ? <ErrorText className="text-sm text-red-700">{(error as Error).message}</ErrorText> : data && (
          <>
            <p className="font-medium">{data.isProfile ? `Perfil de ${label}${data.username ? `: ${data.username}` : ""}` : `Esto no es un perfil de ${label}`}</p>
            <p className="break-all text-sm text-indigo-800">{url}</p>
            <p className="text-xs text-slate-500">Sin códigos de seguimiento.</p>
          </>
        )}
      </div>
      {data && !data.isProfile && !data.needsResolve && (
        <div className="card space-y-2">
          <p className="text-sm text-amber-900">Parece una publicación, un reel u otra página, no un perfil. Para guardar el perfil, ábrelo en {label} y comparte el perfil de la persona.</p>
          <label className="flex items-center gap-2 text-sm"><input {...iosSwitch} type="checkbox" checked={asWeb} onChange={(e) => setAsWeb(e.target.checked)} /> Guardarlo como web normal (enlace limpio)</label>
        </div>
      )}
      {data?.needsResolve && <p className="card text-sm text-amber-900">No he podido abrir ese enlace corto. Ábrelo en {label}, copia la dirección del perfil y pégala en la ficha del contacto.</p>}
      {target ? (
        <div className="card space-y-2">
          <p className="text-sm"><strong>{target.contact.displayName}</strong> ya tiene {useLabel}: <span className="break-all text-slate-600">{target.existing.join(", ")}</span></p>
          <div className="grid gap-2">
            <button type="button" className="btn-primary w-full" disabled={saving} onClick={() => void write(target.contact.id, target.contact.displayName, "replace")}>Sustituirlo por el nuevo</button>
            <button type="button" className="btn-ghost w-full border border-slate-200" disabled={saving} onClick={() => void write(target.contact.id, target.contact.displayName, "add")}>Añadir otro</button>
            <button type="button" className="btn-ghost w-full" onClick={() => leaveShare(nav, "/")}>Cancelar</button>
          </div>
        </div>
      ) : canSave && (
        <button type="button" className="btn-primary w-full" disabled={saving} onClick={() => setPicking(true)}>¿De quién es?</button>
      )}
      {(error || data?.needsResolve || (data && !canSave)) && <button type="button" className="btn-ghost w-full border border-slate-200" onClick={() => leaveShare(nav, "/")}>Cerrar</button>}
      {picking && <ContactPicker title={`¿De quién es este ${label}?`} onClose={() => setPicking(false)} onPick={(c) => void choose(c)} />}
    </div>
  );
}
