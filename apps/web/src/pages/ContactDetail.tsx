import { showToast } from "../lib/toast";
import { ContactPrivacyButton, PrivacyChoice, PrivacyMark, PrivacySelect, markPrivate } from "../components/Vault";
import { useLeaveTo } from "../lib/nav";
import { capLabel } from "../lib/text";
import { ReminderMark } from "../components/ReminderMark";
import { keepInView } from "../lib/keepInView";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  dateTypeLabels,
  reminderKindIcons,
  reminderKindLabels,
  isGeolocated,
  longDate,
  oneLineAddress,
  emptyTastes,
  type Address,
  type LabeledValue,
  mobileNameLabels,
  dateTypes,
  relationshipLabels,
  relationshipTypes,
  saintDateFor,
  type ContactDetail,
  type ContactSummary,
  type DateType,
  type RelationshipType,
} from "@agendario/shared";
import { Avatar } from "../components/Avatar";
import { GiftsBox } from "../components/GiftsBox";
import { ContactTags } from "../components/Tags";
import { ItemTag } from "../components/ItemTag";
import { SiteIcon } from "../components/SiteIcon";
import { addressLine, MapLinks, MiniMap } from "../components/MapLinks";
import { AddressDialog, blankAddress } from "../components/AddressSearch";
import { UseCompanyAddress } from "../components/CompanyAddress";
import { Copyable } from "../components/Copyable";
import { ShareContact } from "../components/ShareContact";
import { openExternal, webHref } from "../lib/open";
import { nativeApi } from "../lib/native";
import { ContactPicker } from "../components/ContactPicker";
import { byNextAnniversary, nextAnniversary, usePersonalEvents } from "../components/PersonalEvents";
import { PhotoCropper } from "../components/PhotoCropper";
import { PhotoViewer, viewerBtn } from "../components/PhotoViewer";
import { apiUrl, isApp, isIOS } from "../lib/platform";
import { shareFile } from "../lib/iosShare";
import { EmojiPicker } from "../components/EmojiPicker";
import { QuickActions, useEmailHref, useUserPrefs } from "../components/QuickActions";
import type { InteractionPrefill } from "../components/Interactions";
import { HistoryIcon } from "../components/HistoryIcon";
import { telLink } from "../lib/links";
import { api, photoUrl } from "../lib/api";
import { Modal, useAlert, useConfirm } from "../components/Dialogs";
import { ContactReminders } from "../components/Reminders";
import { ContactTimeline } from "../components/ContactTimeline";
import { noteDial } from "../lib/native";
import { formatPartialDate } from "../lib/format";
import { StarIcon } from "../components/StarIcon";
import { haptic } from "../lib/native";
import { Icon, Emo } from "../components/Icon";
import { LabelInput, useItemLabels, type LabelKind } from "../components/LabelInput";
import { DragHandle, useSortable } from "../components/Sortable";
import { Select } from "../components/Select";

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" />
    </svg>
  );
}

/** Trabajadores: contactos que tienen enlazada esta ficha como empresa. */
function Employees({ c }: { c: ContactDetail }) {
  const mail = useEmailHref();
  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="section-title mb-0"><span aria-hidden="true">👥</span> Trabajadores ({c.employees.length})</h2>
        {c.canEdit && <Link className="glass glass-btn add-btn" to={`/contacts/new?org=${c.id}&orgName=${encodeURIComponent(c.displayName)}`}><Icon name="plus" size={16} /> Añadir trabajador</Link>}
      </div>
      <ul className="divide-y divide-slate-100">
        {c.employees.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-2">
            <Link to={`/contacts/${e.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-indigo-800">
              <Avatar id={e.id} name={e.displayName} hasPhoto={e.hasPhoto} size={36} version={e.updatedAt} />
              <span className="min-w-0">
                <span className="block truncate font-medium">{e.displayName}</span>
                {e.jobTitle && <span className="block truncate text-xs text-slate-500">{e.jobTitle}</span>}
              </span>
            </Link>
            {e.phone && <a className="btn-ghost px-2 py-1 text-sm" href={telLink(e.phone)} title={`Llamar al ${e.phone}`}><Icon name="phone" /></a>}
            {e.email && <a className="btn-ghost px-2 py-1 text-sm" href={mail(e.email)} target={mail(e.email).startsWith("http") ? "_blank" : undefined} rel="noreferrer" title={e.email}><Icon name="mail" /></a>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-2.5 text-[16px] leading-snug">
      <span className="w-24 shrink-0 pt-0.5 text-slate-500">{capLabel(label) || "—"}</span>
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}

/** Bloque con título dentro de «Datos» (Teléfonos, Emails…). */
function Block({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <div className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0">
      <h3 className="mb-1 flex items-center gap-2 text-[16px] font-semibold text-indigo-950">
        <span aria-hidden="true"><Emo e={icon} /></span> {title}
      </h3>
      {children}
    </div>
  );
}

/** Una web o red social, con botón para abrirla si se sabe adónde lleva. */
function WebRow({ label, value }: { label: string; value: string }) {
  const href = webHref(value, label);
  const open = (e: React.MouseEvent) => {
    if (!isApp || !href) return;
    e.preventDefault();
    openExternal(href);
  };
  return (
    // Icono, etiqueta encima del enlace (así cabe en móviles estrechos) y botón para abrir
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[16px] leading-snug">
      <SiteIcon href={href} />
      <div className="min-w-0 flex-1 basis-32">
        <div className="text-sm text-slate-500">{capLabel(label) || "Web"}</div>
        <Copyable value={value} block>
          {href ? <a className="break-words text-indigo-700" href={href} target="_blank" rel="noopener noreferrer" onClick={open}>{value}</a> : <span className="break-words">{value}</span>}
        </Copyable>
      </div>
      {href && (
        <a className="chip-btn !flex-none !min-h-8 !px-2.5 !py-1" href={href} target="_blank" rel="noopener noreferrer" onClick={open} title={`Abrir ${value}`}>
          Abrir <Icon name="external" size={14} />
        </a>
      )}
    </div>
  );
}

/** Ventana para poner o cambiar un teléfono, email o web/red (con su etiqueta). */
function ItemDialog({ kind, initial, title, saving, onSave, onClose }: {
  kind: LabelKind; initial: LabeledValue; title: string; saving?: boolean; onSave: (v: LabeledValue) => void; onClose: () => void;
}) {
  const { labels } = useItemLabels(kind);
  const [d, setD] = useState<LabeledValue>(initial);
  const ph = kind === "phones" ? "+34 600 000 000" : kind === "emails" ? "nombre@ejemplo.com" : "https://…";
  const ok = d.value.trim().length > 0;
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button type="button" className="glass glass-btn gb gb-primary" disabled={!ok || saving} onClick={() => onSave({ ...d, label: d.label || labels[0] || "", value: d.value.trim() })}>{saving ? "Guardando…" : "Guardar"}</button>
        </>
      }
    >
      <form className="space-y-3 px-4 py-3" onSubmit={(e) => { e.preventDefault(); if (ok && !saving) onSave({ ...d, label: d.label || labels[0] || "", value: d.value.trim() }); }}>
        <div>
          <label className="label">Tipo</label>
          <LabelInput floating kind={kind} value={d.label} onChange={(v) => setD({ ...d, label: v })} />
        </div>
        <div>
          <label className="label">{kind === "phones" ? "Teléfono" : kind === "emails" ? "Email" : "Web o red"}</label>
          <input className="input" autoFocus type={kind === "phones" ? "tel" : kind === "emails" ? "email" : "text"} inputMode={kind === "urls" ? "url" : undefined} placeholder={ph} value={d.value} onChange={(e) => setD({ ...d, value: e.target.value })} />
        </div>
      </form>
    </Modal>
  );
}

/**
 * Lista de teléfonos, emails o webs de la ficha: cada dato con su asa (arrastrar para ordenar), Editar y Borrar,
 * y un botón «Añadir» siempre visible (también cuando no hay ninguno).
 */
function DataList({ c, kind, noun, emptyText, onChange, children }: {
  c: ContactDetail; kind: LabelKind; noun: string; emptyText: string; onChange: () => void;
  children: (it: LabeledValue, i: number) => ReactNode;
}) {
  const alert = useAlert();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const items = c[kind === "urls" ? "urls" : kind] as LabeledValue[];
  const [open, setOpen] = useState<number | "new" | null>(null);
  const save = useMutation({
    mutationFn: (next: LabeledValue[]) => api.patch(`/contacts/${c.id}`, { [kind]: next }),
    // Se ve al momento (también sin conexión, donde no hay respuesta del servidor que refresque la ficha)
    onSuccess: (_r, next) => { qc.setQueryData(["contact", c.id], (o: ContactDetail | undefined) => (o ? { ...o, [kind]: next } : o)); setOpen(null); onChange(); },
    onError: (e) => alert(`No se ha podido guardar`, (e as Error).message),
  });
  const sort = useSortable(items.length, (from, to) => {
    const next = [...items];
    next.splice(to, 0, next.splice(from, 1)[0]!);
    save.mutate(next);
  });
  const edit = c.canEdit;
  const iconBtn = "glass glass-btn !h-9 !w-9 !min-w-0 !rounded-full !p-0";
  return (
    <>
      {items.length === 0 && <p className="py-2 text-[16px] text-slate-400">{emptyText}</p>}
      <div ref={sort.rootRef as React.Ref<HTMLDivElement>}>
        {items.map((it, i) => {
          const ip = sort.itemProps(i);
          return (
            <div key={it.id ?? `${kind}${i}`} data-sort-item={ip["data-sort-item"]} style={ip.style} className={`flex ${kind === "urls" ? "flex-wrap" : ""} items-center gap-x-2 gap-y-1 rounded-lg ${ip.className}`}>
              {edit && items.length > 1 && <DragHandle {...sort.handleProps(i)} className="-mr-1 self-start" />}
              <div className={`min-w-0 flex-1 ${kind === "urls" ? "basis-60" : ""}`}>{children(it, i)}</div>
              {edit && (
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" className={iconBtn} title="Editar" aria-label={`Editar ${noun}`} onClick={() => setOpen(i)}><Icon name="edit" size={14} /></button>
                  <button
                    type="button"
                    className={`${iconBtn} gb-danger`}
                    title="Borrar"
                    aria-label={`Borrar ${noun}`}
                    onClick={async () => (await confirm({ title: `¿Borrar este ${noun}?`, message: it.value, confirmText: "Borrar", danger: true })) && save.mutate(items.filter((_, j) => j !== i))}
                  ><Icon name="trash" size={14} /></button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {edit && (
        <div className="pt-2 pb-1">
          <button type="button" className="glass glass-btn add-btn" onClick={() => setOpen("new")}><Icon name="plus" size={16} /> Añadir</button>
        </div>
      )}
      {open !== null && (
        <ItemDialog
          kind={kind}
          title={open === "new" ? `Añadir ${noun}` : `Editar ${noun}`}
          initial={open === "new" ? { label: "", value: "" } : { ...items[open]! }}
          saving={save.isPending}
          onClose={() => setOpen(null)}
          onSave={(v) => save.mutate(open === "new" ? [...items, v] : items.map((x, j) => (j === open ? v : x)))}
        />
      )}
    </>
  );
}

/** Ventana para cambiar un solo dato suelto (apodo). */
function TextDialog({ title, label, initial, placeholder, saving, onSave, onClose }: { title: string; label: string; initial: string; placeholder?: string; saving?: boolean; onSave: (v: string) => void; onClose: () => void }) {
  const [v, setV] = useState(initial);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="glass glass-btn gb" onClick={onClose}>Cancelar</button>
          <button type="button" className="glass glass-btn gb gb-primary" disabled={saving} onClick={() => onSave(v.trim())}>{saving ? "Guardando…" : "Guardar"}</button>
        </>
      }
    >
      <form className="px-4 py-3" onSubmit={(e) => { e.preventDefault(); if (!saving) onSave(v.trim()); }}>
        <label className="label">{label}</label>
        <input className="input" autoFocus value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} />
      </form>
    </Modal>
  );
}

/** Pestaña «Otros»: apodo y nombre en el móvil, editables en el sitio. */
function OtherData({ c, onChange }: { c: ContactDetail; onChange: () => void }) {
  const alert = useAlert();
  const [open, setOpen] = useState<"nick" | "mobile" | null>(null);
  const [mobile, setMobile] = useState(c.mobileName ?? "full");
  const save = useMutation({
    mutationFn: (patch: Record<string, string>) => api.patch(`/contacts/${c.id}`, patch),
    onSuccess: () => { setOpen(null); onChange(); },
    onError: (e) => alert("No se ha podido guardar", (e as Error).message),
  });
  const mobileAlias = c.mobileName === "nickname" ? c.nickname.trim() : c.mobileName === "display" ? c.displayName : "";
  const iconBtn = "glass glass-btn !h-9 !w-9 !min-w-0 !rounded-full !p-0";
  return (
    <>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Row label="Apodo">{c.nickname ? <Copyable value={c.nickname}>{c.nickname}</Copyable> : <span className="text-slate-400">Sin apodo</span>}</Row>
        </div>
        {c.canEdit && <button type="button" className={iconBtn} title="Editar" aria-label="Editar apodo" onClick={() => setOpen("nick")}><Icon name="edit" size={14} /></button>}
      </div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Row label="En el móvil">
            {mobileAlias ? <Copyable value={mobileAlias}>{mobileAlias}</Copyable> : <span className="text-slate-500">Nombre y apellidos</span>}{" "}
            <span className="text-sm text-slate-400">(nombre que ven la agenda del móvil y WhatsApp)</span>
          </Row>
        </div>
        {c.canEdit && <button type="button" className={iconBtn} title="Editar" aria-label="Editar nombre en el móvil" onClick={() => { setMobile(c.mobileName ?? "full"); setOpen("mobile"); }}><Icon name="edit" size={14} /></button>}
      </div>
      {open === "nick" && <TextDialog title="Apodo" label="Apodo" initial={c.nickname} saving={save.isPending} onClose={() => setOpen(null)} onSave={(v) => save.mutate({ nickname: v })} />}
      {open === "mobile" && (
        <Modal
          title="Nombre en el móvil"
          onClose={() => setOpen(null)}
          footer={
            <>
              <button type="button" className="glass glass-btn gb" onClick={() => setOpen(null)}>Cancelar</button>
              <button type="button" className="glass glass-btn gb gb-primary" disabled={save.isPending} onClick={() => save.mutate({ mobileName: mobile })}>{save.isPending ? "Guardando…" : "Guardar"}</button>
            </>
          }
        >
          <div className="px-4 py-3">
            <label className="label">Nombre en el móvil <span className="font-normal text-slate-400">(el que verán la agenda del móvil y WhatsApp)</span></label>
            <Select className="input" value={mobile} onChange={(e) => setMobile(e.target.value as ContactDetail["mobileName"])}>
              {(Object.keys(mobileNameLabels) as ContactDetail["mobileName"][]).map((k) => <option key={k} value={k}>{mobileNameLabels[k]}{k === "full" ? " (por defecto)" : ""}</option>)}
            </Select>
            {mobile === "nickname" && !c.nickname.trim() && <p className="mt-1 text-xs text-amber-700">Sin apodo: el móvil seguirá mostrando el nombre y apellidos.</p>}
          </div>
        </Modal>
      )}
    </>
  );
}

/** Direcciones de la ficha: ver, copiar, añadir, cambiar y enlazar con la de la empresa. */
function Addresses({ c, tag, onChange }: { c: ContactDetail; tag: (itemId?: string) => ReactNode; onChange: () => void }) {
  const alert = useAlert();
  const confirm = useConfirm();
  const [open, setOpen] = useState<number | "new" | null>(null);
  const save = useMutation({
    mutationFn: (addresses: Address[]) => api.patch(`/contacts/${c.id}`, { addresses }),
    onSuccess: () => { setOpen(null); onChange(); },
    onError: (e) => alert("No se ha podido guardar la dirección", (e as Error).message),
  });
  const replace = (i: number, a: Address) => c.addresses.map((x, j) => (j === i ? a : x));
  const current = open === "new" ? blankAddress() : open !== null ? c.addresses[open] : undefined;
  // Reordenar arrastrando el asa (ratón o dedo). El orden es el de la lista que se guarda.
  const canSort = c.canEdit && c.addresses.length > 1;
  const sort = useSortable(c.addresses.length, (from, to) => {
    const next = [...c.addresses];
    next.splice(to, 0, next.splice(from, 1)[0]!);
    save.mutate(next);
  });

  return (
    <Block icon="🏠" title="Direcciones">
      <div ref={sort.rootRef as React.Ref<HTMLDivElement>} className="grid gap-3 pt-1 md:grid-cols-2">
        {c.addresses.map((a, i) => { const ip = sort.itemProps(i); return (
          <div
            key={a.id ?? `a${i}`}
            data-sort-item=""
            style={ip.style}
            className={`flex flex-col gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:flex-row ${ip.className}`}
          >
            <div className="min-w-0 flex-1 text-sm">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                {canSort && <DragHandle {...sort.handleProps(i)} className="-my-2 -ml-2" />}
                {capLabel(a.label ?? "") || "Dirección"}
                {isGeolocated(a) && <span title="Dirección geolocalizada">📍</span>}
              </div>
              <Copyable value={oneLineAddress(a)} block><span>{addressLine(a)}</span></Copyable>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {a.from && (
                  <Link to={`/contacts/${a.from.contactId}`} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800 ring-1 ring-indigo-200">
                    🔗 De {a.from.name || "la empresa"}
                  </Link>
                )}
                {tag(a.id)}
              </div>
              <div className="relative z-[7] mt-2 flex flex-wrap items-center gap-2">
                <MapLinks address={a} />
                {c.canEdit && (a.from ? (
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={async () => (await confirm({ title: "¿Desenlazar la dirección?", message: `Se queda como está, pero ya no cambiará cuando cambie en ${a.from!.name || "la empresa"}.`, confirmText: "Desenlazar" })) && save.mutate(replace(i, { ...a, from: null }))}
                  >
                    Desenlazar
                  </button>
                ) : (
                  <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setOpen(i)}><Icon name="edit" size={14} /> {isGeolocated(a) ? "Cambiar" : "Cambiar o situar"}</button>
                ))}
              </div>
            </div>
            {isGeolocated(a) && <MiniMap address={a} className="h-36 w-full shrink-0 sm:h-32 sm:w-40" />}
          </div>
        ); })}
      </div>
      {c.canEdit && (
        <div className="flex flex-wrap gap-2 pt-2">
          <button type="button" className="glass glass-btn add-btn" disabled={c.addresses.length >= 10} onClick={() => setOpen("new")}><Icon name="plus" size={16} /> Añadir dirección</button>
          {c.organizationContact && <UseCompanyAddress className="text-sm" companyId={c.organizationContact.id} addresses={c.addresses} onApply={(next) => save.mutate(next)} />}
        </div>
      )}
      {open !== null && current && (
        <AddressDialog
          address={current}
          saving={save.isPending}
          onClose={() => setOpen(null)}
          onSave={(a) => save.mutate(open === "new" ? [...c.addresses, a] : replace(open, a))}
          onRemove={open === "new" ? undefined : () => save.mutate(c.addresses.filter((_, j) => j !== open))}
        />
      )}
    </Block>
  );
}

export function ContactDetailPage() {
  const mail = useEmailHref();
  const { id } = useParams() as { id: string };
  const nav = useNavigate();
  const leaveTo = useLeaveTo();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();
  const showAlert = useAlert();
  // Al volver de una llamada hecha desde aquí, se ofrece apuntarla
  const [lastCall, setLastCall] = useState<{ phone: string; at: number } | null>(null);
  const [askCall, setAskCall] = useState(false);
  const [prefill, setPrefill] = useState<InteractionPrefill | null>(null);
  const [params, setParams] = useSearchParams();
  const openCall = params.get("call");
  // ?remind=1 → abrir «Nuevo recordatorio» (desde el aviso al colgar una llamada)
  const remindNow = params.get("remind") === "1";
  // Antes de llamar desde aquí: tus últimas notas y recordatorios con este contacto
  const [preCall, setPreCall] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(!!openCall || false);
  const [sharing, setSharing] = useState(false);
  const [ctab, setCtab] = useState<"tel" | "mail" | "otros">("tel");
  useEffect(() => {
    if (!lastCall) return;
    const onVis = () => document.visibilityState === "visible" && Date.now() - lastCall.at > 3000 && setAskCall(true);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [lastCall]);
  const { data: c, isLoading, error } = useQuery({
    queryKey: ["contact", id],
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["contact", id] });
    qc.invalidateQueries({ queryKey: ["contacts"] });
    qc.invalidateQueries({ queryKey: ["upcoming"] });
  };

  const [cropFile, setCropFile] = useState<File | null>(null);
  const uploadPhoto = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("photo", file);
      return api.put(`/contacts/${id}/photo`, fd);
    },
    onSuccess: refresh,
    onError: (e) => showAlert("No se ha podido subir la foto", (e as Error).message),
  });
  // 2.8 · Descargar la foto en la mayor resolución guardada, y reutilizar la de otro contacto
  const [pickPhotoFrom, setPickPhotoFrom] = useState(false);
  const downloadPhoto = () => {
    const url = apiUrl(`/contacts/${id}/photo?size=original&download=1`);
    const name = "foto.jpg";
    if (isApp && nativeApi.openFile) { void nativeApi.openFile(url, name, "image/*").catch((e) => showAlert("No se ha podido descargar la foto", (e as Error).message)); return; }
    if (isIOS) {
      void fetch(url).then((r) => { if (!r.ok) throw new Error(`el servidor responde ${r.status}`); return r.blob(); })
        .then((b) => shareFile(b, b.type === "image/png" ? "foto.png" : name)).catch((e) => showAlert("No se ha podido descargar la foto", (e as Error).message));
      return;
    }
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  };
  const copyPhotoFrom = async (from: { id: string; displayName: string; hasPhoto: boolean }) => {
    setPickPhotoFrom(false);
    if (!from.hasPhoto) { showAlert("Sin foto", `${from.displayName} no tiene foto.`); return; }
    try {
      const res = await fetch(apiUrl(`/contacts/${from.id}/photo?size=original`), { credentials: "include" });
      if (!res.ok) throw new Error(`el servidor responde ${res.status}`);
      const blob = await res.blob();
      setViewer(null);
      setCropFile(new File([blob], "foto", { type: blob.type || "image/jpeg" }));
    } catch (e) { showAlert("No se ha podido copiar la foto", (e as Error).message); }
  };
  const removePhoto = useMutation({ mutationFn: () => api.del(`/contacts/${id}/photo`), onSuccess: () => { setViewer(null); refresh(); } });
  // Visor de la foto y de la portada; la portada se recorta apaisada (3:1)
  const [viewer, setViewer] = useState<"photo" | "cover" | null>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const uploadCover = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("photo", file);
      return api.put(`/contacts/${id}/cover`, fd);
    },
    onSuccess: refresh,
    onError: (e) => showAlert("No se ha podido subir la portada", (e as Error).message),
  });
  const removeCover = useMutation({ mutationFn: () => api.del(`/contacts/${id}/cover`), onSuccess: () => { setViewer(null); refresh(); } });
  const remove = useMutation({
    mutationFn: () => api.del(`/contacts/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["contacts"] }); qc.invalidateQueries({ queryKey: ["trash"] }); qc.invalidateQueries({ queryKey: ["duplicates"] }); leaveTo("/"); },
  });

  const duplicate = useMutation({
    mutationFn: () => api.post<{ id: string }>(`/contacts/${id}/duplicate`),
    onSuccess: (d) => { qc.invalidateQueries({ queryKey: ["contacts"] }); showToast("Contacto duplicado"); nav(`/contacts/${d.id}`); },
    onError: (e) => showAlert("No se ha podido duplicar", (e as Error).message),
  });

  const rootRef = useFichaScroll(c?.id, !!c?.hasCover);

  if (isLoading) return <p className="text-slate-500">Cargando…</p>;
  if (error || !c) return <p className="text-red-600">{(error as Error)?.message ?? "No encontrado"}</p>;

  const tag = (itemId?: string) => <ItemTag contactId={c.id} itemId={itemId} current={itemId ? c.itemTags[itemId] : undefined} contactTags={c.tags} />;
  const mobileAlias = c.mobileName === "nickname" ? c.nickname.trim() : c.mobileName === "display" ? c.displayName : "";
  const hasOther = !!c.nickname || !!mobileAlias; // el cumpleaños se ve en Celebraciones → Fechas importantes
  const contactTabs = [["tel", <><Icon name="phone" /> Teléfonos</>, c.phones.length], ["mail", <><Icon name="mail" /> Emails</>, c.emails.length], ["otros", <><Emo e="🗂️" /> Otros</>, (c.nickname ? 1 : 0) + (mobileAlias ? 1 : 0)]] as const;
  const dueNow = c.reminders.some((r) => new Date(r.dueAt).getTime() <= Date.now());
  // Notas y recordatorios que se enseñan antes de llamar
  const lastNotes = c.interactions.filter((x) => x.notes.trim()).slice(0, 3);
  const startCall = (phone: string, e?: Pick<React.MouseEvent, "preventDefault">) => {
    void noteDial(phone);
    if (!preCall && (lastNotes.length || c.reminders.length)) {
      e?.preventDefault();
      setPreCall(phone);
      return;
    }
    setLastCall({ phone, at: Date.now() });
  };

  return (
    <div ref={rootRef} className={`ficha space-y-4 ${c.hasCover ? "has-cover" : ""}`}>
      {/* Barra que se queda arriba: la cápsula con foto y nombre al desplazar, y «Editar» */}
      <div className="ficha-bar">
        <button type="button" className="ficha-capsule" onClick={(e) => (e.currentTarget.closest(".two-pane-detail") ?? window).scrollTo({ top: 0, behavior: "smooth" })} aria-label={`Volver arriba: ${c.displayName}`}>
          {/* 2.1.2 · el cristal se dibuja alrededor al final, cuando foto, nombre y estrella ya están en su sitio */}
          <span className="ficha-capsule-glass glass" aria-hidden="true" />
          <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={30} version={c.updatedAt} />
          <span className="truncate">{c.displayName}</span>
          {c.favorite && <StarIcon filled className="ficha-capsule-star" />}
        </button>
      </div>
      {/* 2.1.2 · En la web, toda esta parte (foto, nombre, etiquetas, acciones, historial) se queda fija arriba y el resto pasa por debajo */}
      <div className={`ficha-fixed -mx-4 space-y-4 px-4 ${isApp ? "" : "banda-fija"}`}>
      {/* Cabecera: la portada se funde con el fondo; foto a la izquierda y nombre a la derecha */}
      <section className="ficha-head">
        {c.hasCover ? (
          <button type="button" className="ficha-cover" onClick={() => setViewer("cover")} aria-label="Ver la portada">
            <img src={apiUrl(`/contacts/${c.id}/cover?size=thumb&v=${encodeURIComponent(c.updatedAt)}`)} srcSet={`${apiUrl(`/contacts/${c.id}/cover?size=thumb&v=${encodeURIComponent(c.updatedAt)}`)} 800w, ${apiUrl(`/contacts/${c.id}/cover?size=full&v=${encodeURIComponent(c.updatedAt)}`)} 1600w`} sizes="(min-width: 900px) 1000px, 100vw" alt="" />
          </button>
        ) : (
          <span className="ficha-glow" aria-hidden="true" />
        )}
        <div className="ficha-id">
        <button
          className="ficha-photo group relative shrink-0 rounded-full"
          disabled={!c.canEdit && !c.hasPhoto}
          onClick={() => (c.hasPhoto ? setViewer("photo") : fileRef.current?.click())}
          title={c.hasPhoto ? "Ver la foto" : c.canEdit ? "Poner foto" : undefined}
        >
          <Avatar id={c.id} name={c.displayName} hasPhoto={c.hasPhoto} size={96} version={c.updatedAt} />
          {c.canEdit && (
            <span className="absolute inset-0 hidden items-center justify-center rounded-full bg-black/40 text-xs text-white group-hover:flex">
              {uploadPhoto.isPending ? "Subiendo…" : c.hasPhoto ? "Ver" : "Poner foto"}
            </span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setViewer(null); setCropFile(f); } e.target.value = ""; }} />
        {pickPhotoFrom && <ContactPicker title="¿De qué contacto copias la foto?" excludeId={c.id} onClose={() => setPickPhotoFrom(false)} onPick={(p) => void copyPhotoFrom(p)} />}
        {cropFile && <PhotoCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={(f) => { setCropFile(null); setViewer(null); uploadPhoto.mutate(f); }} />}
        <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setViewer(null); setCoverFile(f); } e.target.value = ""; }} />
        {coverFile && <PhotoCropper file={coverFile} aspect={3} title="Encuadrar la portada" onCancel={() => setCoverFile(null)} onDone={(f) => { setCoverFile(null); setViewer(null); uploadCover.mutate(f); }} />}
        {viewer === "photo" && c.hasPhoto && (
          <PhotoViewer
            src={photoUrl(c.id, "full", c.updatedAt)}
            alt={c.displayName}
            round
            onClose={() => setViewer(null)}
            actions={(
              <>
                <button className={viewerBtn} onClick={downloadPhoto}><Emo e="⬇️" /> Descargar foto</button>
                {c.canEdit && <>
                <button className={viewerBtn} onClick={() => fileRef.current?.click()}><Icon name="camera" /> Cambiar foto</button>
                <button className={viewerBtn} onClick={() => { setViewer(null); setPickPhotoFrom(true); }}><Emo e="👤" /> Usar la de otro contacto</button>
                <button className={viewerBtn} onClick={() => removePhoto.mutate()}><Icon name="trash" /> Quitar foto</button>
                </>}
              </>
            )}
          />
        )}
        {viewer === "cover" && c.hasCover && (
          <PhotoViewer
            src={apiUrl(`/contacts/${c.id}/cover?size=full&v=${encodeURIComponent(c.updatedAt)}`)}
            alt={`Portada de ${c.displayName}`}
            onClose={() => setViewer(null)}
            actions={c.canEdit && (
              <>
                <button className={viewerBtn} onClick={() => coverRef.current?.click()}><Emo e="🖼️" /> Cambiar portada</button>
                <button className={viewerBtn} onClick={() => removeCover.mutate()}><Icon name="trash" /> Quitar portada</button>
              </>
            )}
          />
        )}
        <div className="ficha-name min-w-0">
            <h1 className="flex flex-nowrap items-center gap-x-2 font-bold leading-tight" style={{ fontSize: nameSize(c.displayName) }}>
              <button type="button" className="min-w-0 truncate text-left" onClick={() => showAlert(c.displayName, [c.jobTitle, c.organization].filter(Boolean).join(" · "))} title="Ver el nombre completo">{c.displayName}</button>
              <span className="flex shrink-0 items-center gap-x-2">
                <FavoriteButton id={c.id} favorite={!!c.favorite} />
                {c.reminders.length > 0 && (
                  <a href="#recordatorios" className={`reminder-chip ${dueNow ? "is-due" : ""}`} onClick={(e) => { e.preventDefault(); document.getElementById("recordatorios")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                    <ReminderMark count={c.reminders.length} overdue={dueNow} className="h-4 w-4" />
                    {/* En móviles estrechos solo el número, para que el nombre no se corte */}
                    {c.reminders.length}<span className="max-[430px]:sr-only">{c.reminders.length === 1 ? " aviso" : " avisos"}</span>
                  </a>
                )}
              </span>
            </h1>
            {(c.jobTitle || (c.organization && c.organization !== c.displayName)) && (
              <p className="mt-0.5 truncate text-sm text-slate-600">
                {c.jobTitle && <Copyable value={c.jobTitle}>{c.jobTitle}</Copyable>}
                {c.jobTitle && c.organization && " · "}
                {c.organization && (
                  <Copyable value={c.organization}>
                    {c.organizationContact ? (
                      <Link to={`/contacts/${c.organizationContact.id}`} className="text-indigo-700 hover:underline" title="Ver la ficha de la empresa">
                        🔗 {c.organization}
                      </Link>
                    ) : (
                      c.organization
                    )}
                  </Copyable>
                )}
                {!c.organization && c.organizationContact && (
                  <Link to={`/contacts/${c.organizationContact.id}`} className="text-indigo-700 hover:underline" title="Ver la ficha de la empresa"><Emo e="🔗" /> {c.organizationContact.displayName}</Link>
                )}
              </p>
            )}
        </div>
        </div>
        <div className="relative min-w-0 space-y-3">
          <ContactTags contactId={c.id} tags={c.tags} align="start" oneLine />
          <QuickActions c={c} onCall={startCall} extra={
            <span className="ficha-tile-wrap">
              <button type="button" className="ficha-tile glass glass-btn" onClick={() => setSharing(true)}>
                <span aria-hidden="true" className="ficha-tile-icon"><Icon name="share" /></span>
                <span>Compartir</span>
              </button>
            </span>
          } />
          {askCall && lastCall && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
              ¿Apuntar la llamada?
              <button
                className="btn-primary px-2.5 py-1"
                onClick={() => {
                  setPrefill({ kind: "call_out", channel: lastCall.phone, at: new Date(lastCall.at), durationMin: Math.max(1, Math.round((Date.now() - lastCall.at) / 60000)) });
                  setAskCall(false);
                  setLastCall(null);
                  setShowLog(true);
                  setTimeout(() => document.getElementById("interactions")?.scrollIntoView({ behavior: "smooth" }), 50);
                }}
              >
                Apuntar
              </button>
              <button className="btn-ghost px-2.5 py-1" onClick={() => { setAskCall(false); setLastCall(null); }}>No</button>
            </div>
          )}
          {preCall && (
            <Modal title={<span><Icon name="phone" /> Antes de llamar a {c.displayName}</span>} onClose={() => setPreCall(null)} size="md"
              footer={<>
                <button className="btn-ghost" onClick={() => setPreCall(null)}>Cancelar</button>
                <a className="btn-primary" href={telLink(preCall)} onClick={() => { setLastCall({ phone: preCall, at: Date.now() }); setPreCall(null); }}><Icon name="phone" /> Llamar · {preCall}</a>
              </>}>
              <div className="space-y-4 p-4">
                {c.reminders.length > 0 && (
                  <div>
                    <h3 className="mb-1 text-sm font-semibold text-slate-700"><Emo e="⏰" /> Pendiente</h3>
                    <ul className="space-y-1.5">
                      {c.reminders.slice(0, 3).map((r) => (
                        <li key={r.id} className="rounded-xl bg-amber-50 px-3 py-2 text-sm ring-1 ring-amber-200">
                          {reminderKindIcons[r.kind]} <span className="font-medium">{reminderKindLabels[r.kind]}</span>{r.text && <> · {r.text}</>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {lastNotes.length > 0 && (
                  <div>
                    <h3 className="mb-1 text-sm font-semibold text-slate-700"><Emo e="📝" /> Últimas anotaciones</h3>
                    <ul className="space-y-1.5">
                      {lastNotes.map((x) => (
                        <li key={x.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                          <span className="block text-xs text-slate-500">{new Date(x.occurredAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</span>
                          <span className="line-clamp-4 whitespace-pre-line">{x.notes}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Modal>
          )}
          {sharing && <ShareContact c={c} onClose={() => setSharing(false)} />}
        </div>
      </section>

      {/* Historial, portada y borrar: entre los botones de acción y los datos. «Borrar» va aparte, a la derecha; la fila mide lo mismo que la de Llamar…Compartir */}
      <div className="ficha-subwrap"><div className="ficha-subclip"><div className="ficha-subactions flex items-center gap-2">
        {c.canEdit && (
          <Link to={`/contacts/${c.id}/edit`} className="chip-btn glass glass-btn !flex-none" title="Editar nombre, empresa, cumpleaños y notas">
            <Icon name="edit" size={16} /> Editar
          </Link>
        )}
        {c.canEdit && (
          <button type="button" className="chip-btn glass glass-btn !flex-none" title="Crea una copia con sus datos, fechas importantes, etiquetas, foto y portada" disabled={duplicate.isPending} onClick={() => duplicate.mutate()}>
            <Icon name="plus" size={16} /> Duplicar
          </button>
        )}
        {c.canEdit && <ContactPrivacyButton contactId={c.id} name={c.displayName} current={c.privateLevel} />}
        <Link to={`/contacts/${c.id}/history`} className="chip-btn glass glass-btn !flex-none" title="Historial de cambios">
          <HistoryIcon className="h-4 w-4" /> Historial{c.historyCount > 0 && <span className="opacity-60">({c.historyCount})</span>}
        </Link>
        {c.canEdit && !c.hasPhoto && (
          <button type="button" className="chip-btn glass glass-btn !flex-none" onClick={() => setPickPhotoFrom(true)} title="Copiar la foto de otro contacto (p. ej. de su empresa)">
            <Emo e="👤" /> Foto de otro contacto
          </button>
        )}
        {c.canEdit && !c.hasCover && (
          <button type="button" className="chip-btn glass glass-btn !flex-none" onClick={() => coverRef.current?.click()} title="Imagen apaisada detrás de la cabecera (solo se ve en Agendario)">
            <Icon name="image" size={16} /> {uploadCover.isPending ? "Subiendo…" : "Portada"}
          </button>
        )}
        {c.isMine && (
          <button
            type="button"
            className="chip-btn glass glass-btn gb-danger !flex-none ml-auto"
            onClick={async () => (await confirm({ title: `¿Borrar a «${c.displayName}»?`, message: "Irá a la papelera: podrás restaurarlo durante 60 días, con su foto, fechas e ideas de regalo.", confirmText: "Borrar", danger: true })) && remove.mutate()}
          >
            <TrashIcon className="h-4 w-4" /> Borrar
          </button>
        )}
      </div></div></div>
      </div>

      {/* Contacto: teléfonos, emails y otros datos en pestañas; debajo, llamadas y apuntes */}
      <div className="space-y-3" id="interactions">
        <div className="ficha-join glass">
          <div className="lg-seg" role="tablist" aria-label="Datos de contacto">
            {contactTabs.map(([k, label, n]) => (
              <button key={k} type="button" role="tab" aria-selected={ctab === k} className={`m3-subtab is-compact ${ctab === k ? "is-on" : ""}`} onClick={() => setCtab(k)}>
                {label}{n > 0 && <span className="ml-1 opacity-70">{n}</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="ficha-join-body min-h-[4.5rem]">
          {ctab === "tel" && (
            <DataList c={c} kind="phones" noun="teléfono" emptyText="Sin teléfonos." onChange={refresh}>
              {(p) => (
                <Row label={p.label}>
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Copyable value={p.value}><a className="text-indigo-700" href={telLink(p.value)} onClick={(e) => startCall(p.value, e)}>{p.value}</a></Copyable>
                    {tag(p.id)}
                  </span>
                </Row>
              )}
            </DataList>
          )}
          {ctab === "mail" && (
            <DataList c={c} kind="emails" noun="email" emptyText="Sin emails." onChange={refresh}>
              {(e) => (
                <Row label={e.label}>
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Copyable value={e.value}><a className="break-words text-indigo-700" href={mail(e.value)} target={mail(e.value).startsWith("http") ? "_blank" : undefined} rel="noreferrer">{e.value}</a></Copyable>
                    {tag(e.id)}
                  </span>
                </Row>
              )}
            </DataList>
          )}
          {ctab === "otros" && <OtherData c={c} onChange={refresh} />}
          </div>
        </div>
        {(c.urls.length > 0 || c.canEdit) && (
          <section className="card">
            <Block icon="🌐" title="Webs y redes">
              <DataList c={c} kind="urls" noun="web o red" emptyText="Sin webs ni redes." onChange={refresh}>
                {(u) => <WebRow label={u.label} value={u.value} />}
              </DataList>
            </Block>
          </section>
        )}
        <ContactTimeline c={c} open={showLog} setOpen={setShowLog} prefill={prefill} onPrefillUsed={() => setPrefill(null)} openId={openCall} />
      </div>

      {/* Resto de datos */}
      {(c.addresses.length > 0 || c.notes || c.canEdit) && (
        <section className="card">
          <div className="space-y-2.5">
            {(c.addresses.length > 0 || c.canEdit) && <Addresses c={c} tag={tag} onChange={refresh} />}
            {c.notes && (
              <Block icon="📝" title="Notas">
                <Copyable value={c.notes} block><p className="whitespace-pre-wrap py-1.5 text-sm">{c.notes}</p></Copyable>
              </Block>
            )}
          </div>
        </section>
      )}

      {c.employees.length > 0 && <Employees c={c} />}

      {/* Celebraciones */}
      <div>
        {/* Mosaico: dos columnas independientes, cada recuadro pegado al de encima (en el móvil, uno tras otro) */}
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <GiftsBox contactId={c.id} contactName={c.displayName} ideas={c.giftIdeas} received={c.giftsReceived} tastes={c.tastes ?? emptyTastes} />
            <Relationships c={c} onChange={refresh} />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <div id="recordatorios" className="scroll-mt-28">
            <ContactReminders
              contact={{ id: c.id, displayName: c.displayName, hasPhoto: c.hasPhoto, updatedAt: c.updatedAt }}
              reminders={c.reminders ?? []}
              autoOpen={remindNow}
              onAutoOpened={() => { if (remindNow) { const n = new URLSearchParams(params); n.delete("remind"); setParams(n, { replace: true }); } }}
            />
            </div>
            <ImportantDates c={c} onChange={refresh} />
            <LinkedPersonalEvents contactId={c.id} />
          </div>
        </div>
      </div>

    </div>
  );
}

/** Tamaño del nombre en la cabecera: se reduce con los nombres largos para que quepa en una línea. */
function nameSize(name: string) {
  const n = name.length;
  return n <= 16 ? 23 : n <= 21 ? 21 : n <= 26 ? 19 : 17;
}

/** Al desplazar la ficha, la cabecera se recoge en una cápsula y la portada se desvanece (variable --p: 0 → 1). */
function useFichaScroll(id: string | undefined, cover: boolean) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!el) return;
    // 2.1.2 · En la web no hay transición: el nombre se queda grande y la parte de arriba queda fija (CSS sticky).
    // Con portada, la banda se pega más arriba de su borde (--fixed-off) para que la portada se vaya por arriba y se quede lo demás.
    if (!isApp) {
      const fixed = el.querySelector<HTMLElement>(".ficha-fixed");
      const idRow = el.querySelector<HTMLElement>(".ficha-id");
      if (!fixed || !idRow) return;
      const measure = () => {
        const off = Math.max(0, idRow.getBoundingClientRect().top - fixed.getBoundingClientRect().top - 50);
        el.style.setProperty("--fixed-off", `${Math.round(off)}px`);
      };
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      // 3.0.0 · --w (0 ó 1): la banda fija reduce portada y botones al desplazar la ficha
      const pane = el.closest<HTMLElement>(".two-pane-detail");
      const scroller: HTMLElement | Window = pane ?? window;
      // Dos estados con histéresis (entra al pasar de 110 px y sale por debajo de 30 px): así el cambio de altura de la
      // banda no hace oscilar el desplazamiento («temblor») y la transición la hace el CSS.
      // 3.0.1 · Dos causas del «temblor» al plegar la banda: (1) el navegador recoloca el desplazamiento para mantener «anclado»
      // lo que hay debajo (overflow-anchor) y (2) al encoger la banda, la página mide menos y el final de la ficha empuja el desplazamiento.
      // Se desactiva lo primero y se compensa lo segundo con un relleno al final (--fold) que crece justo lo que encoge la banda.
      const anchorHost: HTMLElement = pane ?? document.documentElement;
      const prevAnchor = anchorHost.style.overflowAnchor;
      anchorHost.style.overflowAnchor = "none";
      const sub = el.querySelector<HTMLElement>(".ficha-subactions");
      const measureFold = () => {
        // 28 px de los botones grandes + lo que mide la fila de Editar·Duplicar·Historial·Borrar (con su separación)
        el.style.setProperty("--fold", `${28 + (sub ? Math.round(sub.offsetHeight) : 0)}px`);
      };
      measureFold();
      const ro2 = new ResizeObserver(measureFold);
      if (sub) ro2.observe(sub);
      let compact = false;
      const onScroll = () => {
        const y = pane ? pane.scrollTop : window.scrollY;
        const next = compact ? y > 30 : y > 110;
        if (next === compact) return;
        compact = next;
        el.style.setProperty("--w", compact ? "1" : "0");
        el.classList.toggle("is-compact", compact);
      };
      onScroll();
      scroller.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        ro.disconnect(); ro2.disconnect();
        scroller.removeEventListener("scroll", onScroll);
        anchorHost.style.overflowAnchor = prevAnchor;
        el.style.removeProperty("--fixed-off"); el.style.removeProperty("--w"); el.style.removeProperty("--fold");
        el.classList.remove("is-compact");
      };
    }
    const pane = el.closest<HTMLElement>(".two-pane-detail");
    const target: HTMLElement | Window = pane ?? window;
    const distance = cover ? 130 : 96;
    const html = document.documentElement;
    const photo = el.querySelector<HTMLElement>(".ficha-photo");
    const name = el.querySelector<HTMLElement>(".ficha-name");
    const idRow = el.querySelector<HTMLElement>(".ficha-id");
    const cap = el.querySelector<HTMLElement>(".ficha-capsule");
    const bar = el.querySelector<HTMLElement>(".ficha-bar");
    /**
     * La foto y el nombre grandes viajan hasta su sitio en la cápsula (encogiéndose) al ritmo del desplazamiento.
     * 2.2.0 · El destino se mide en la propia cápsula (su foto y su texto), y el origen con las medidas de diseño
     * (offset*, que no cambian con la animación): así coincide con cualquier nombre, con o sin empresa, con o sin estrella.
     */
    const nameBtn = name?.querySelector<HTMLElement>("h1 > button") ?? null;
    const capAvatar = cap ? (cap.children[1] as HTMLElement | undefined) ?? null : null;
    const capText = cap?.querySelector<HTMLElement>("span.truncate") ?? null;
    const clear = () => {
      for (const e of [photo, name]) { e?.style.removeProperty("--px"); e?.style.removeProperty("--py"); e?.style.removeProperty("--ps"); }
      name?.style.removeProperty("transform-origin");
      nameBtn?.style.removeProperty("max-width");
    };
    const fly = (p: number) => {
      if (!photo || !name || !idRow || !cap || !nameBtn || !capAvatar || !capText) return;
      if (p < 0.002) { clear(); return; }
      const e = p * p * (3 - 2 * p);
      // Se mide sin transformación para tener siempre las posiciones de diseño
      for (const x of [photo, name]) { x.style.removeProperty("--px"); x.style.removeProperty("--py"); x.style.removeProperty("--ps"); }
      nameBtn.style.removeProperty("max-width");
      const pr = photo.getBoundingClientRect();
      const nr = nameBtn.getBoundingClientRect();
      const nmr = name.getBoundingClientRect();
      // Foto: del centro de la foto grande al centro de la de la cápsula
      const a = capAvatar.getBoundingClientRect();
      const pw = photo.offsetWidth || 96;
      const pcx = pr.left + pr.width / 2;
      const pcy = pr.top + pr.height / 2;
      photo.style.setProperty("--px", `${(a.left + a.width / 2 - pcx) * e}px`);
      photo.style.setProperty("--py", `${(a.top + a.height / 2 - pcy) * e}px`);
      photo.style.setProperty("--ps", String(1 + (a.width / pw - 1) * e));
      // Nombre: el principio de la línea del nombre (no del bloque entero) al principio del texto de la cápsula
      const oy = nr.top - nmr.top + nr.height / 2;
      name.style.transformOrigin = `0 ${oy}px`;
      const t = capText.getBoundingClientRect();
      const fs = parseFloat(getComputedStyle(nameBtn).fontSize) || 21;
      const end = (parseFloat(getComputedStyle(capText).fontSize) || 15) / fs;
      const ox = nr.left;
      const oyAbs = nr.top + nr.height / 2;
      name.style.setProperty("--px", `${(t.left - ox) * e}px`);
      name.style.setProperty("--py", `${(t.top + t.height / 2 - oyAbs) * e}px`);
      name.style.setProperty("--ps", String(1 + (end - 1) * e));
      // Los nombres largos se cortan con puntos suspensivos donde los corta la cápsula
      const w0 = nameBtn.scrollWidth;
      const wt = t.width / end;
      if (wt < w0) nameBtn.style.maxWidth = `${w0 + (wt - w0) * e}px`;
    };
    const on = () => {
      const p = Math.min(1, Math.max(0, (pane ? pane.scrollTop : window.scrollY) / distance));
      el.style.setProperty("--p", p.toFixed(3));
      el.classList.toggle("is-shrunk", p > 0.9);
      fly(p);
      if (!pane) { html.classList.toggle("ficha-done", p > 0.98); html.classList.toggle("ficha-moving", p > 0.4); }
    };
    if (!pane) html.classList.add("ficha-open");
    on();
    target.addEventListener("scroll", on, { passive: true });
    return () => {
      target.removeEventListener("scroll", on);
      html.classList.remove("ficha-open", "ficha-done", "ficha-moving");
    };
  }, [el, id, cover]);
  return setEl;
}

/** Por fecha (personal): ¿lleva regalo? y emoji para el calendario. */
function EventControls({ c, eventKey, defaultGift, defaultFelicitar = false, onChange }: { c: ContactDetail; eventKey: string; defaultGift: boolean; defaultFelicitar?: boolean; onChange: () => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const cur = c.prefs.events?.[eventKey] ?? {};
  const gift = cur.gift ?? defaultGift;
  const felicitar = cur.felicitar ?? defaultFelicitar;
  const save = useMutation({
    mutationFn: (patch: { gift?: boolean; emoji?: string; felicitar?: boolean }) => {
      const next = { ...cur, ...patch };
      if (next.emoji === "") delete next.emoji;
      return api.put(`/contacts/${c.id}/prefs`, { ...c.prefs, events: { ...(c.prefs.events ?? {}), [eventKey]: next } });
    },
    onSuccess: () => { onChange(); qc.invalidateQueries({ queryKey: ["upcoming"] }); },
  });
  return (
    <span className="relative flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => save.mutate({ gift: !gift })}
        className={`gift-toggle ${gift ? "is-on" : ""}`}
        role="switch"
        aria-checked={gift}
        title={gift ? "Se le regala (toca para no regalar)" : "No se le regala (toca para regalar)"}
      >
        <span aria-hidden="true" className="gift-emoji"><Emo e="🎁" size="1.05em" /></span>{gift ? "Regalar" : "No regalar"}
      </button>
      <button
        type="button"
        onClick={() => save.mutate({ felicitar: !felicitar })}
        className={`gift-toggle ${felicitar ? "is-on" : ""}`}
        role="switch"
        aria-checked={felicitar}
        title={felicitar ? "Ese día, a las 9:00, te aviso para felicitarle (toca para quitarlo)" : "No te aviso para felicitarle ese día (toca para que te avise a las 9:00)"}
      >
        <span aria-hidden="true" className="gift-emoji"><Emo e="🎉" size="1.05em" /></span>{felicitar ? "Felicitar" : "No felicitar"}
      </button>
      <button type="button" onClick={() => setOpen(!open)} className="rounded-full px-1.5 py-0.5 text-sm ring-1 ring-slate-200 hover:bg-slate-50" title="Emoji para el calendario">
        {cur.emoji ?? <span className="text-xs text-slate-400">☺︎+</span>}
      </button>
      {open && <span className="fixed inset-0 z-10" onClick={() => setOpen(false)} />}
      {open && (
        <span ref={keepInView} className="absolute right-0 top-full z-20 mt-1 rounded-xl menu-glass p-2">
          <span className="mb-1 block text-[11px] text-slate-500">Emoji en el calendario</span>
          <EmojiPicker value={cur.emoji} onPick={(e) => { save.mutate({ emoji: e }); setOpen(false); }} onClear={() => { save.mutate({ emoji: "" }); setOpen(false); }} />
        </span>
      )}
    </span>
  );
}

function ImportantDates({ c, onChange }: { c: ContactDetail; onChange: () => void }) {
  const showAlert = useAlert();
  const confirm = useConfirm();
  const { data: userPrefs } = useUserPrefs();
  const qc = useQueryClient();
  const saint = c.givenName ? saintDateFor(c.givenName) : null;
  const hasManualSaint = c.importantDates.some((d) => d.type === "saint_day");
  const showAuto = !!saint && !!userPrefs?.autoSaints && !hasManualSaint;
  const toggleAuto = useMutation({
    mutationFn: (autoSaint: boolean) => api.put(`/contacts/${c.id}/prefs`, { ...c.prefs, autoSaint }),
    onSuccess: () => { onChange(); qc.invalidateQueries({ queryKey: ["upcoming"] }); },
  });
  const [adding, setAdding] = useState(false);
  const [priv, setPriv] = useState<0 | 1 | 2>((c.privateLevel ?? 0) as 0 | 1 | 2);
  const [draft, setDraft] = useState<{ label: string; type: DateType | "birthday"; date: string }>({ label: "", type: c.birthday ? "anniversary" : "birthday", date: "" });
  const add = useMutation({
    // El cumpleaños sigue guardándose en el contacto; aquí solo se elige junto a las demás fechas
    mutationFn: async () => {
      if (draft.type === "birthday") return api.patch(`/contacts/${c.id}`, { birthday: draft.date });
      const created = await api.post<{ id: string }>(`/contacts/${c.id}/dates`, { ...draft, label: draft.label || dateTypeLabels[draft.type] });
      if (priv > 0 && created?.id) await markPrivate("date", created.id, priv);
    },
    onSuccess: () => { setAdding(false); setPriv(0); setDraft({ label: "", type: "anniversary", date: "" }); onChange(); qc.invalidateQueries({ queryKey: ["upcoming"] }); qc.invalidateQueries({ queryKey: ["gifts-overview"] }); },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const remove = useMutation({ mutationFn: (sub: string) => api.del(`/contacts/${c.id}/dates/${sub}`), onSuccess: onChange });
  const removeBirthday = useMutation({
    mutationFn: () => api.patch(`/contacts/${c.id}`, { birthday: null }),
    onSuccess: () => { onChange(); qc.invalidateQueries({ queryKey: ["upcoming"] }); qc.invalidateQueries({ queryKey: ["gifts-overview"] }); },
  });
  const [editing, setEditing] = useState<string | null>(null); // id de la fecha o "birthday"
  const saveDate = useMutation({
    mutationFn: ({ id, label, date }: { id: string; label: string; date: string }) =>
      id === "birthday" ? api.patch(`/contacts/${c.id}`, { birthday: date }) : api.patch(`/contacts/${c.id}/dates/${id}`, { label, date }),
    onSuccess: () => { setEditing(null); onChange(); qc.invalidateQueries({ queryKey: ["upcoming"] }); qc.invalidateQueries({ queryKey: ["gifts-overview"] }); },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });

  if (!c.canEdit && c.importantDates.length === 0) return null;
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title mb-0"><Emo e="📅" /> Fechas importantes</h2>
        {c.canEdit && !adding && <button className="glass glass-btn add-btn" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Añadir</button>}
      </div>
      {adding && (
        <form onSubmit={(e) => { e.preventDefault(); if (draft.date) add.mutate(); }} className="mb-3 grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
          <Select className="input" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as DateType | "birthday" })}>
            {!c.birthday && <option value="birthday">Cumpleaños</option>}
            {dateTypes.map((t) => <option key={t} value={t}>{dateTypeLabels[t]}</option>)}
          </Select>
          {draft.type === "birthday" ? <span aria-hidden="true" /> : <input className="input" placeholder="Descripción (opcional)" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />}
          <input className="input" type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          {draft.type !== "birthday" && <div className="sm:col-span-3"><PrivacyChoice value={priv} onChange={setPriv} /></div>}
          <div className="flex justify-end gap-2 sm:col-span-3">
            <button type="button" className="btn-ghost" onClick={() => setAdding(false)}>Cancelar</button>
            <button className="btn-primary">Guardar</button>
          </div>
        </form>
      )}
      {c.importantDates.length === 0 && !adding && !showAuto && !c.birthday && <p className="text-sm text-slate-500">Ninguna. Pulsa «Añadir» para poner el cumpleaños u otra fecha.</p>}
      {/* 2.10.0 · todas juntas, de la más próxima a la más lejana desde hoy */}
      <div className="space-y-1">
        {[
          ...(c.birthday ? [{ key: "birthday", date: c.birthday, node: (editing === "birthday" ? (
        <DateEditForm label="Cumpleaños" fixedLabel date={c.birthday} busy={saveDate.isPending} onCancel={() => setEditing(null)} onSave={(label, date) => saveDate.mutate({ id: "birthday", label, date })} />
      ) : (
        <div className="date-row mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className="min-w-[9rem] flex-1">{c.prefs.events?.birthday?.emoji ?? "🎂"} Cumpleaños <span className="text-slate-500">· <Copyable value={longDate(c.birthday)}>{formatPartialDate(c.birthday)}</Copyable></span></span>
          <EventControls c={c} eventKey="birthday" defaultGift defaultFelicitar onChange={onChange} />
          {c.canEdit && <button className="btn-ghost px-1.5 py-1 text-xs" title="Editar" onClick={() => setEditing("birthday")}><Icon name="edit" /></button>}
          {c.canEdit && <button aria-label="Quitar el cumpleaños" title="Quitar el cumpleaños" className="btn-danger text-xs" onClick={async () => { if (await confirm({ title: "¿Quitar el cumpleaños?", confirmText: "Quitar", danger: true })) removeBirthday.mutate(); }}><Icon name="trash" size={16} /></button>}
        </div>
      )) }] : []),
          ...(showAuto && saint ? [{ key: "saint", date: saint, node: (<div className="mb-2 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <span className={`flex-1 ${c.prefs.autoSaint ? "" : "text-slate-400 line-through"}`}>
            {c.prefs.events?.saint?.emoji ?? ""} Santo <span className="text-slate-500">· {formatPartialDate(saint)} (por el nombre)</span>
          </span>
          {c.prefs.autoSaint && <EventControls c={c} eventKey="saint" defaultGift onChange={onChange} />}
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => toggleAuto.mutate(!c.prefs.autoSaint)}>{c.prefs.autoSaint ? "Quitar" : "Volver a poner"}</button>
        </div>) }] : []),
          ...c.importantDates.map((d) => ({ key: d.id, date: d.date, node: (editing === d.id ? (
          <div><DateEditForm extra={<PrivacySelect kind="date" id={d.id} current={d.privateLevel} onChanged={() => { setEditing(null); onChange(); }} />} label={d.label} date={d.date} busy={saveDate.isPending} onCancel={() => setEditing(null)} onSave={(label, date) => saveDate.mutate({ id: d.id, label, date })} /></div>
        ) : (
          <div className="date-row flex flex-wrap items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-slate-50">
            <span className="min-w-[9rem] flex-1">{c.prefs.events?.[`date:${d.id}`]?.emoji ? `${c.prefs.events[`date:${d.id}`]!.emoji} ` : ""}{d.label} <PrivacyMark level={d.privateLevel} /> <span className="text-slate-500">· <Copyable value={longDate(d.date)}>{formatPartialDate(d.date)}</Copyable></span></span>
            <EventControls c={c} eventKey={`date:${d.id}`} defaultGift={["anniversary", "saint_day"].includes(d.type)} defaultFelicitar={d.type === "anniversary"} onChange={onChange} />
            {c.canEdit && <button className="btn-ghost px-1.5 py-1 text-xs" title="Editar" onClick={() => setEditing(d.id)}><Icon name="edit" /></button>}
            {c.canEdit && <button aria-label="Borrar" className="btn-danger text-xs" onClick={() => remove.mutate(d.id)}><Icon name="trash" size={16} /></button>}
          </div>
        )) })),
        ]
          .map((x) => ({ ...x, left: nextAnniversary(x.date).daysLeft }))
          .sort((x, y) => x.left - y.left)
          .map((x) => <Fragment key={x.key}>{x.node}</Fragment>)}
      </div>
    </section>
  );
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Editar una fecha: nombre, día, mes y año (opcional; sin año no se calcula la edad). */
function DateEditForm({ label, date, fixedLabel, busy, onSave, onCancel, extra }: { extra?: ReactNode; label: string; date: string; fixedLabel?: boolean; busy: boolean; onSave: (label: string, date: string) => void; onCancel: () => void }) {
  const m0 = date.match(/^(\d{4}|-)-?(\d{2})-(\d{2})$/);
  const [name, setName] = useState(label);
  const [year, setYear] = useState(m0 && m0[1] !== "-" ? m0[1]! : "");
  const [month, setMonth] = useState(m0 ? Number(m0[2]) : 1);
  const [day, setDay] = useState(m0 ? Number(m0[3]) : 1);
  const p2 = (n: number) => String(n).padStart(2, "0");
  const valid = name.trim() && (!year || /^\d{4}$/.test(year));
  const submit = () => valid && onSave(name.trim(), `${year ? year : "-"}-${p2(month)}-${p2(day)}`);
  return (
    <form className="mb-2 grid grid-cols-[1fr_auto_auto] gap-2 rounded-lg bg-indigo-50/60 p-3 text-sm" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); submit(); }} onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <input className="input col-span-3" value={name} disabled={fixedLabel} onChange={(e) => setName(e.target.value)} placeholder="Nombre de la fecha" autoFocus={!fixedLabel} />
      <Select className="input" value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="Día">
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
      </Select>
      <Select className="input" value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Mes">
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </Select>
      <input className="input w-24" inputMode="numeric" maxLength={4} placeholder="Año" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} aria-label="Año (opcional)" />
      {extra && <div className="col-span-3">{extra}</div>}
      <div className="col-span-3 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn-primary" disabled={!valid || busy}>{busy ? "Guardando…" : "Guardar"}</button>
      </div>
    </form>
  );
}

function Relationships({ c, onChange }: { c: ContactDetail; onChange: () => void }) {
  const showAlert = useAlert();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<{ type: RelationshipType; relatedContactId: string }>({ type: "partner", relatedContactId: "" });
  // Persona relacionada: con buscador (en el móvil una lista de cientos de nombres no se puede usar)
  const [picked, setPicked] = useState<ContactSummary | null>(null);
  const [picking, setPicking] = useState(false);
  const add = useMutation({
    mutationFn: () => api.post(`/contacts/${c.id}/relationships`, draft),
    onSuccess: () => { setAdding(false); setPicked(null); setDraft({ type: "partner", relatedContactId: "" }); onChange(); },
    onError: (e) => showAlert("No se ha podido guardar", (e as Error).message),
  });
  const remove = useMutation({ mutationFn: (sub: string) => api.del(`/contacts/${c.id}/relationships/${sub}`), onSuccess: onChange });

  if (!c.canEdit && c.relationships.length === 0) return null;
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title mb-0"><Emo e="👪" /> Relaciones</h2>
        {c.canEdit && !adding && <button className="glass glass-btn add-btn" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> Añadir</button>}
      </div>
      {adding && (
        <form onSubmit={(e) => { e.preventDefault(); if (draft.relatedContactId) add.mutate(); }} className="mb-3 grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
          <Select className="input" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as RelationshipType })}>
            {relationshipTypes.map((t) => <option key={t} value={t}>{relationshipLabels[t]}</option>)}
          </Select>
          <button type="button" className="input flex items-center gap-2 text-left" onClick={() => setPicking(true)}>
            {picked ? (
              <>
                <Avatar id={picked.id} name={picked.displayName} hasPhoto={picked.hasPhoto} size={24} version={picked.updatedAt} />
                <span className="min-w-0 flex-1 truncate">{picked.displayName}</span>
                <span className="text-xs text-indigo-700">Cambiar</span>
              </>
            ) : (
              <span className="flex-1 text-slate-500"><Emo e="🔎" /> Buscar a la persona…</span>
            )}
          </button>
          {picking && (
            <ContactPicker
              title="¿Con quién?"
              excludeId={c.id}
              onClose={() => setPicking(false)}
              onPick={(x) => { setPicked(x); setDraft({ ...draft, relatedContactId: x.id }); setPicking(false); }}
            />
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => { setAdding(false); setPicked(null); }}>Cancelar</button>
            <button className="btn-primary" disabled={!draft.relatedContactId || add.isPending}>Guardar</button>
          </div>
        </form>
      )}
      {c.relationships.length === 0 && !adding && <p className="text-sm text-slate-500">Ninguna.</p>}
      <ul className="space-y-1">
        {c.relationships.map((r) => (
          <li key={r.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">
              {c.displayName} es <span className="lowercase">{relationshipLabels[r.type]}</span>{" "}
              <Link className="font-medium text-indigo-700" to={`/contacts/${r.relatedContactId}`}>{r.relatedName}</Link>
            </span>
            {c.canEdit && <button aria-label="Borrar" className="btn-danger text-xs" onClick={() => remove.mutate(r.id)}><Icon name="trash" size={16} /></button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Efemérides tuyas en las que aparece este contacto (solo si hay alguna). */
function LinkedPersonalEvents({ contactId }: { contactId: string }) {
  const { data } = usePersonalEvents();
  // De la próxima que se cumple a la más lejana
  const list = byNextAnniversary((data ?? []).filter((e) => e.contacts.some((p) => p.id === contactId)));
  if (!list.length) return null;
  return (
    <section className="card">
      <h2 className="section-title"><Emo e="📜" /> Efemérides</h2>
      <ul className="space-y-1.5">
        {list.map((e) => (
          <li key={e.id}>
            <Link to={`/upcoming?vista=efemerides&e=${e.id}`} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-slate-50">
              <span aria-hidden="true">{e.emoji || "⭐"}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
              <span className="shrink-0 text-xs text-slate-500">{formatPartialDate(e.date)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** ☆/★ de la ficha: favorito personal (se ve en la lista y viaja a Gmail, Fastmail y el móvil). */
function FavoriteButton({ id, favorite }: { id: string; favorite: boolean }) {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const [on, setOn] = useState(favorite);
  useEffect(() => setOn(favorite), [favorite]);
  const save = useMutation({
    mutationFn: (v: boolean) => api.put<{ favorite: boolean }>(`/contacts/${id}/favorite`, { favorite: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contacts"] });
      qc.invalidateQueries({ queryKey: ["contact", id] });
    },
    onError: (e) => { setOn(favorite); showAlert("No se ha podido guardar", (e as Error).message); },
  });
  return (
    <button
      type="button"
      className={`inline-flex rounded-full p-1 transition ${on ? "text-amber-500" : "text-slate-400 hover:text-amber-500"}`}
      onClick={() => { void haptic(); setOn(!on); save.mutate(!on); }}
      aria-pressed={on}
      aria-label={on ? "Quitar de favoritos" : "Añadir a favoritos"}
      title={on ? "Favorito (toca para quitarlo)" : "Añadir a favoritos"}
    >
      <StarIcon filled={on} className="h-6 w-6" />
    </button>
  );
}
