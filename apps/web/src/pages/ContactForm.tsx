import { isGeolocated } from "@agendario/shared";
import { useLeaveTo } from "../lib/nav";
import { Icon, Emo } from "../components/Icon";
import { LabelInput, useItemLabels, type LabelKind } from "../components/LabelInput";
import { PhotoCropper } from "../components/PhotoCropper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { mobileNameLabels, type Address, type Contact, type ContactDetail, type ContactInput, type LabeledValue, type TagLite } from "@agendario/shared";
import { api } from "../lib/api";
import { ContactPicker } from "../components/ContactPicker";
import { AddressDialog, AddressTypeChips, blankAddress } from "../components/AddressSearch";
import { UseCompanyAddress } from "../components/CompanyAddress";
import { addressLine, MiniMap } from "../components/MapLinks";
import { TagEditor } from "../components/Tags";
import { Avatar } from "../components/Avatar";

const empty: ContactInput = {
  givenName: "", familyName: "", displayName: "", nickname: "", organization: "", organizationContactId: null, jobTitle: "",
  birthday: null, emails: [], phones: [], urls: [], addresses: [], notes: "", mobileName: "full",
};

const monthNames = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function splitBirthday(b: string | null) {
  if (!b) return { day: "", month: "", year: "" };
  const noYear = b.startsWith("--");
  const [y, m, d] = noYear ? ["", b.slice(2, 4), b.slice(5, 7)] : b.split("-");
  return { day: String(Number(d)), month: String(Number(m)), year: y ?? "" };
}
function joinBirthday(day: string, month: string, year: string): string | null {
  if (!day || !month) return null;
  const p = (s: string) => s.padStart(2, "0");
  return year ? `${year.padStart(4, "0")}-${p(month)}-${p(day)}` : `--${p(month)}-${p(day)}`;
}


function ListEditor({
  title, kind, items, onChange, placeholder, type = "text", inputMode,
}: {
  title: string; kind: LabelKind; items: LabeledValue[]; onChange: (v: LabeledValue[]) => void;
  placeholder: string; type?: string; inputMode?: "url";
}) {
  const { labels } = useItemLabels(kind);
  const setAt = (i: number, patch: Partial<LabeledValue>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };

  return (
    <div>
      <label className="label">{title}</label>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="flex gap-2">
            {items.length > 1 && (
              <div className="flex shrink-0 flex-col justify-center">
                <button type="button" className="px-1 text-[10px] leading-tight text-slate-400 hover:text-indigo-700 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">▲</button>
                <button type="button" className="px-1 text-[10px] leading-tight text-slate-400 hover:text-indigo-700 disabled:opacity-20" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Bajar">▼</button>
              </div>
            )}
            <LabelInput kind={kind} className="w-32 shrink-0" value={it.label} onChange={(v) => setAt(i, { label: v })} />
            <input
              className="input"
              type={type}
              inputMode={inputMode}
              placeholder={placeholder}
              value={it.value}
              onChange={(e) => setAt(i, { value: e.target.value })}
            />
            <button type="button" aria-label="Borrar" className="btn-danger" onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon name="trash" size={16} /></button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => onChange([...items, { label: labels[0] ?? "", value: "" }])}>
          + Añadir
        </button>
      </div>
    </div>
  );
}

/** Tipos de dirección habituales (se puede escribir otro) */

export function ContactFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const leaveTo = useLeaveTo();
  const qc = useQueryClient();
  // ?back=/duplicates → al guardar o cancelar se vuelve a esa pantalla (solo rutas internas)
  const [search] = useSearchParams();
  const back = search.get("back")?.startsWith("/") ? search.get("back")! : null;
  // ?org=<id>&orgName=… → nuevo trabajador con la empresa ya enlazada
  const [form, setForm] = useState<ContactInput>(() => {
    const org = search.get("org");
    const name = search.get("orgName") ?? "";
    // ?phone=… → nuevo contacto desde una llamada de un número desconocido
    const phone = search.get("phone");
    const base = phone && !id ? { ...empty, phones: [{ label: "Móvil", value: phone }] } : empty;
    return org && !id ? { ...base, organizationContactId: org, organization: name } : base;
  });
  const [bday, setBday] = useState({ day: "", month: "", year: "" });
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  // Ventana de poner o cambiar una dirección: índice, o «new»
  const [addrOpen, setAddrOpen] = useState<number | "new" | null>(null);
  const [orgName, setOrgName] = useState(search.get("orgName") ?? ""); // nombre del contacto enlazado como empresa
  const [tags, setTags] = useState<TagLite[]>([]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!photo) return setPhotoUrl(null);
    const u = URL.createObjectURL(photo);
    setPhotoUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);

  const { data: existing } = useQuery({
    queryKey: ["contact", id],
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    enabled: editing,
  });

  useEffect(() => {
    if (!existing) return;
    const { givenName, familyName, displayName, nickname, organization, organizationContactId, jobTitle, birthday, emails, phones, urls, addresses, notes } = existing;
    setForm({ givenName, familyName, displayName, nickname, organization, organizationContactId, jobTitle, birthday, emails, phones, urls, addresses, notes, mobileName: existing.mobileName ?? "full" });
    setOrgName(existing.organizationContact?.displayName ?? "");
    setTags(existing.tags);
    setBday(splitBirthday(birthday));
  }, [existing]);

  const save = useMutation({
    mutationFn: async (body: ContactInput) => {
      const c = editing ? await api.patch<Contact>(`/contacts/${id}`, body) : await api.post<Contact>("/contacts", body);
      // Etiquetas (personales): solo si han cambiado o es nuevo y tiene alguna
      const before = (existing?.tags ?? []).map((t) => t.id).sort().join(",");
      const after = tags.map((t) => t.id).sort().join(",");
      if (before !== after) await api.put(`/contacts/${c.id}/tags`, { tagIds: tags.map((t) => t.id) });
      if (photo) {
        const fd = new FormData();
        fd.append("photo", photo);
        try { await api.put(`/contacts/${c.id}/photo`, fd); } catch (e) { setError(`Contacto guardado, pero la foto no: ${(e as Error).message}`); }
      }
      return c;
    },
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["tags"] });
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["contact", c.id] });
      qc.invalidateQueries({ queryKey: ["upcoming"] });
      qc.invalidateQueries({ queryKey: ["duplicates"] });
      qc.invalidateQueries({ queryKey: ["unknown-calls"] });
      // Si la pantalla de destino es la de antes, se vuelve de verdad (sin dejar dos copias en el historial)
      leaveTo(back ?? `/contacts/${c.id}`);
    },
    onError: (e) => setError((e as Error).message),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const displayName = form.displayName.trim() || `${form.givenName} ${form.familyName}`.trim();
    if (!displayName) return setError("Pon al menos un nombre");
    const clean = (l: LabeledValue[]) => l.filter((x) => x.value.trim());
    save.mutate({
      ...form,
      displayName,
      birthday: joinBirthday(bday.day, bday.month, bday.year),
      emails: clean(form.emails),
      phones: clean(form.phones),
      urls: clean(form.urls),
      addresses: form.addresses.filter((a) => [a.street, a.city, a.region, a.postalCode, a.country].some((v) => v.trim())),
    });
  }

  const set = <K extends keyof ContactInput>(k: K, v: ContactInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: "givenName" | "familyName" | "displayName" | "nickname" | "organization" | "jobTitle" | "notes") =>
    ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value) });
  const isOwner = !editing || existing?.isMine;

  const setAddr = (i: number, patch: Partial<Address>) =>
    set("addresses", form.addresses.map((a, j) => (j === i ? { ...a, ...patch } : a)));

  return (
    <form onSubmit={submit} className="form-glass space-y-4">
      <h1 className="text-lg font-semibold">{editing ? "Editar contacto" : "Nuevo contacto"}</h1>

      <div className="card flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-1.5">
          <button type="button" className="group relative rounded-full" onClick={() => photoRef.current?.click()} title="Elegir foto">
            {photoUrl ? (
              <img src={photoUrl} alt="" className="h-24 w-24 rounded-full object-cover" />
            ) : editing && existing ? (
              <Avatar id={existing.id} name={existing.displayName} hasPhoto={existing.hasPhoto} size={96} version={existing.updatedAt} />
            ) : (
              <span className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-3xl text-slate-400"><Icon name="camera" size={30} /></span>
            )}
            <span className="absolute inset-0 hidden items-center justify-center rounded-full bg-black/40 text-xs text-white group-hover:flex">Cambiar</span>
          </button>
          <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setCropFile(f); e.target.value = ""; }} />
          {cropFile && <PhotoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); setPhoto(f); }} />}
          {photo ? (
            <button type="button" className="text-xs text-slate-500 hover:text-red-600" onClick={() => setPhoto(null)}>Quitar foto nueva</button>
          ) : (
            <button type="button" className="text-xs text-indigo-700 hover:underline" onClick={() => photoRef.current?.click()}>{editing && existing?.hasPhoto ? "Cambiar foto" : "Añadir foto"}</button>
          )}
        </div>
        <div className="w-full flex-1">
          <label className="label">Etiquetas</label>
          <TagEditor tags={tags} onChange={setTags} align="start" />
        </div>
      </div>

      <div className="card grid gap-3 sm:grid-cols-2">
        <div><label className="label">Nombre <span className="font-normal text-slate-400">(o nombre de empresa)</span></label><input className="input" {...text("givenName")} autoFocus /></div>
        <div><label className="label">Apellidos</label><input className="input" {...text("familyName")} /></div>
        <div className="sm:col-span-2">
          <label className="label">Nombre a mostrar (si lo dejas vacío: nombre + apellidos)</label>
          <input className="input" {...text("displayName")} placeholder="p. ej. Mamá" />
        </div>
        <div><label className="label">Apodo</label><input className="input" {...text("nickname")} /></div>
        <div>
          <label className="label">Cumpleaños</label>
          <div className="flex gap-2">
            <input className="input w-16" inputMode="numeric" placeholder="Día" value={bday.day}
              onChange={(e) => setBday({ ...bday, day: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
            <select className="input" value={bday.month} onChange={(e) => setBday({ ...bday, month: e.target.value })}>
              <option value="">Mes</option>
              {monthNames.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <input className="input w-20" inputMode="numeric" placeholder="Año" value={bday.year}
              onChange={(e) => setBday({ ...bday, year: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
          </div>
        </div>
        <div>
          <label className="label">Empresa</label>
          <div className="flex gap-2">
            <input className="input" {...text("organization")} />
            <button type="button" className="btn shrink-0 rounded-lg border border-slate-300 bg-white px-3 hover:border-indigo-500" onClick={() => setPicking(true)} title="Enlazar la empresa con un contacto de la agenda (opcional)">
              🔍
            </button>
          </div>
          {form.organizationContactId && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-indigo-800">
              🔗 Enlazada con <strong>{orgName || "un contacto"}</strong>
              <button type="button" className="rounded px-1 text-slate-500 hover:bg-slate-100" onClick={() => { set("organizationContactId", null); setOrgName(""); }} title="Quitar el enlace">
                ✕
              </button>
            </div>
          )}
        </div>
        <div><label className="label">Cargo</label><input className="input" {...text("jobTitle")} /></div>
      </div>

      <div className="card space-y-4">
        <ListEditor title="Teléfonos" kind="phones" items={form.phones} onChange={(v) => set("phones", v)} placeholder="+34 600 000 000" type="tel" />
        <ListEditor title="Emails" kind="emails" items={form.emails} onChange={(v) => set("emails", v)} placeholder="nombre@ejemplo.com" type="email" />
        <ListEditor title="Webs y redes" kind="urls" items={form.urls} onChange={(v) => set("urls", v)} placeholder="https://…" inputMode="url" />
      </div>

      <div className="card space-y-3">
        <label className="label">Direcciones</label>
        {form.addresses.map((a, i) => (
          <div key={a.id ?? i} className="overflow-hidden rounded-xl border border-slate-200">
            {a.from ? (
              <div className="space-y-1.5 p-3 text-sm">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{a.label || "Dirección"}</div>
                <p>{addressLine(a)}</p>
                <p className="text-xs text-indigo-800"><Emo e="🔗" /> De <strong>{a.from.name || "la empresa"}</strong> · se cambia en la ficha de la empresa</p>
                {isGeolocated(a) ? <MiniMap address={a} className="h-40 w-full" /> : <p className="text-xs text-slate-500">Sin punto en el mapa: ponlo en la ficha de la empresa.</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" className="btn-ghost border border-slate-200" onClick={() => setAddr(i, { from: null })}>Desenlazar</button>
                  <button type="button" className="btn-danger" onClick={() => set("addresses", form.addresses.filter((_, j) => j !== i))}>Quitar</button>
                </div>
              </div>
            ) : (
              <>
                {/* Tipo de dirección, separado y bien visible */}
                <div className="border-b border-indigo-100 bg-indigo-50/70 px-3 py-2">
                  <AddressTypeChips value={a.label} onChange={(label) => setAddr(i, { label })} />
                </div>
                <div className="space-y-2 p-3 text-sm">
                  <p>{addressLine(a) || <span className="text-slate-400">Sin rellenar</span>}</p>
                  <p className="text-xs text-slate-500">{a.lat != null ? "📍 Con punto en el mapa" : "Sin punto en el mapa"}</p>
                  <MiniMap address={a} className="h-40 w-full" />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-ghost border border-indigo-300 text-indigo-800" onClick={() => setAddrOpen(i)}><Icon name="edit" /> Cambiar o buscar</button>
                    <button type="button" className="btn-danger" onClick={() => set("addresses", form.addresses.filter((_, j) => j !== i))}>Quitar</button>
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost border border-slate-200" disabled={form.addresses.length >= 10} onClick={() => setAddrOpen("new")}>+ Añadir dirección</button>
          {form.organizationContactId && <UseCompanyAddress companyId={form.organizationContactId} addresses={form.addresses} onApply={(v) => set("addresses", v)} />}
        </div>
        {addrOpen !== null && (
          <AddressDialog
            address={addrOpen === "new" ? blankAddress() : form.addresses[addrOpen]!}
            onClose={() => setAddrOpen(null)}
            onSave={(a) => {
              set("addresses", addrOpen === "new" ? [...form.addresses, a] : form.addresses.map((x, j) => (j === addrOpen ? a : x)));
              setAddrOpen(null);
            }}
          />
        )}
      </div>

      <div className="card space-y-3">
        <div>
          <label className="label">Notas (las ve cualquiera que pueda ver el contacto)</label>
          <textarea className="input min-h-24" {...text("notes")} />
        </div>
        <div>
          <label className="label">Nombre en el móvil <span className="font-normal text-slate-400">(el que verán la agenda del móvil y WhatsApp)</span></label>
          <select className="input" value={form.mobileName} onChange={(e) => set("mobileName", e.target.value as ContactInput["mobileName"])}>
            {(Object.keys(mobileNameLabels) as ContactInput["mobileName"][]).map((k) => (
              <option key={k} value={k}>{mobileNameLabels[k]}{k === "full" ? " (por defecto)" : ""}</option>
            ))}
          </select>
          {form.mobileName === "nickname" && !form.nickname.trim() && <p className="mt-1 text-xs text-amber-700">Sin apodo: el móvil seguirá mostrando el nombre y apellidos.</p>}
        </div>
      </div>

      {picking && (
        <ContactPicker
          title="Enlazar la empresa con un contacto"
          initial={form.organization}
          excludeId={id}
          onClose={() => setPicking(false)}
          onPick={(c) => {
            setForm((f) => ({ ...f, organizationContactId: c.id, organization: c.displayName }));
            setOrgName(c.displayName);
            setPicking(false);
          }}
        />
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={() => (back ? nav(back) : nav(-1))}>Cancelar</button>
        <button className="btn-primary" disabled={save.isPending}>Guardar</button>
      </div>
    </form>
  );
}
