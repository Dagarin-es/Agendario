import { useLeaveTo } from "../lib/nav";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { mobileNameLabels, type Contact, type ContactDetail, type ContactInput, type LabeledValue } from "@agendario/shared";
import { api } from "../lib/api";
import { ContactPicker } from "../components/ContactPicker";
import { Select } from "../components/Select";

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
  const [orgName, setOrgName] = useState(search.get("orgName") ?? ""); // nombre del contacto enlazado como empresa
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
    setBday(splitBirthday(birthday));
  }, [existing]);

  const save = useMutation({
    mutationFn: async (body: ContactInput) => {
      if (editing) {
        // Editar solo toca los datos de esta pantalla; teléfonos, emails, webs, direcciones, etiquetas y foto se cambian en la ficha
        const { givenName, familyName, displayName, nickname, organization, organizationContactId, jobTitle, birthday, notes, mobileName } = body;
        return api.patch<Contact>(`/contacts/${id}`, { givenName, familyName, displayName, nickname, organization, organizationContactId, jobTitle, birthday, notes, mobileName });
      }
      return api.post<Contact>("/contacts", body);
    },
    onSuccess: (c) => {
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

  return (
    <form onSubmit={submit} className="form-glass space-y-4">
      <h1 className="text-lg font-semibold">{editing ? "Editar contacto" : "Nuevo contacto"}</h1>

      <div className="card grid gap-3 sm:grid-cols-2">
        <div><label className="label">Nombre <span className="font-normal text-slate-400">(o nombre de empresa)</span></label><input className="input" {...text("givenName")} autoFocus /></div>
        <div><label className="label">Apellidos</label><input className="input" {...text("familyName")} /></div>
        <div className="sm:col-span-2">
          <label className="label">Nombre a mostrar (si lo dejas vacío: nombre + apellidos)</label>
          <input className="input" {...text("displayName")} placeholder="p. ej. Mamá" />
        </div>
        <div><label className="label">Apodo</label><input className="input" {...text("nickname")} /></div>
        {/* Al editar, el cumpleaños se cambia desde «Fechas importantes» de la ficha */}
        {!id && <div>
          <label className="label">Cumpleaños</label>
          <div className="flex gap-2">
            <input className="input w-16" inputMode="numeric" placeholder="Día" value={bday.day}
              onChange={(e) => setBday({ ...bday, day: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
            <Select className="input" value={bday.month} onChange={(e) => setBday({ ...bday, month: e.target.value })}>
              <option value="">Mes</option>
              {monthNames.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
            <input className="input w-20" inputMode="numeric" placeholder="Año" value={bday.year}
              onChange={(e) => setBday({ ...bday, year: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
          </div>
        </div>}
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

      <div className="card space-y-3">
        <div>
          <label className="label">Nombre en el móvil <span className="font-normal text-slate-400">(el que verán la agenda del móvil y WhatsApp)</span></label>
          <Select className="input" value={form.mobileName} onChange={(e) => set("mobileName", e.target.value as ContactInput["mobileName"])}>
            {(Object.keys(mobileNameLabels) as ContactInput["mobileName"][]).map((k) => (
              <option key={k} value={k}>{mobileNameLabels[k]}{k === "full" ? " (por defecto)" : ""}</option>
            ))}
          </Select>
          {form.mobileName === "nickname" && !form.nickname.trim() && <p className="mt-1 text-xs text-amber-700">Sin apodo: el móvil seguirá mostrando el nombre y apellidos.</p>}
        </div>
        <div>
          <label className="label">Notas (las ve cualquiera que pueda ver el contacto)</label>
          <textarea className="input min-h-24" {...text("notes")} />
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
