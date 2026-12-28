import { z } from "zod";

/**
 * Esquema para un PATCH: todos los campos opcionales y SIN sus valores por defecto.
 * (En zod 4, `.partial()` sigue aplicando los `.default()` a los campos que faltan: un PATCH
 * con solo el título dejaría en blanco el resto. Esto recupera el comportamiento de zod 3.)
 */
export function patchOf<T extends z.ZodRawShape>(schema: z.ZodObject<T>): z.ZodObject<{ [K in keyof T]: z.ZodOptional<T[K]> }> {
  const strip = (t: z.ZodType): z.ZodType => (t instanceof z.ZodDefault || t instanceof z.ZodPrefault ? strip(t.unwrap() as z.ZodType) : t);
  const shape: Record<string, z.ZodType> = {};
  for (const [k, v] of Object.entries(schema.shape)) shape[k] = strip(v as z.ZodType).optional();
  return z.object(shape) as unknown as z.ZodObject<{ [K in keyof T]: z.ZodOptional<T[K]> }>;
}
export { saintDateFor } from "./santoral";

// ---------- Versión ----------
// IS_BETA = true muestra la etiqueta «Beta» (desde la 3.0.0, false).
export * from "./themes";

export const APP_VERSION = "3.6.1";
export const IS_BETA = false;

// ---------- Enumeraciones ----------



/** Motivos de un regalo (hecho o recibido). */
export const occasions = [
  "birthday",
  "christmas",
  "reyes",
  "saint_day",
  "anniversary",
  "wedding",
  "thank_you",
  "other",
] as const;
export type Occasion = (typeof occasions)[number];

export const occasionLabels: Record<Occasion, string> = {
  birthday: "Cumpleaños",
  christmas: "Navidad",
  reyes: "Reyes",
  saint_day: "Santo",
  anniversary: "Aniversario",
  wedding: "Boda",
  thank_you: "Agradecimiento",
  other: "Otro",
};

export const dateTypes = ["anniversary", "saint_day", "memorial", "other"] as const;
export type DateType = (typeof dateTypes)[number];

export const dateTypeLabels: Record<DateType, string> = {
  anniversary: "Aniversario",
  saint_day: "Santo",
  memorial: "Recuerdo",
  other: "Otra",
};

export const relationshipTypes = [
  "partner",
  "spouse",
  "parent",
  "child",
  "sibling",
  "grandparent",
  "grandchild",
  "cousin",
  "uncle",
  "nephew",
  "sibling_in_law",
  "parent_in_law",
  "child_in_law",
  "relative",
  "friend",
  "colleague",
  "boss",
  "reports_to",
  "other",
] as const;
export type RelationshipType = (typeof relationshipTypes)[number];

export const relationshipLabels: Record<RelationshipType, string> = {
  partner: "Pareja de",
  spouse: "Cónyuge de",
  parent: "Padre/madre de",
  child: "Hijo/a de",
  sibling: "Hermano/a de",
  grandparent: "Abuelo/a de",
  grandchild: "Nieto/a de",
  cousin: "Primo/a de",
  uncle: "Tío/a de",
  nephew: "Sobrino/a de",
  sibling_in_law: "Cuñado/a de",
  parent_in_law: "Suegro/a de",
  child_in_law: "Yerno/nuera de",
  relative: "Familiar de",
  friend: "Amigo/a de",
  colleague: "Compañero/a de trabajo de",
  boss: "Jefe/a de",
  reports_to: "Trabaja para",
  other: "Relacionado con",
};

/** Relación inversa: si A es «padre/madre de» B, B es «hijo/a de» A. */
export const relationshipInverse: Record<RelationshipType, RelationshipType> = {
  partner: "partner",
  spouse: "spouse",
  parent: "child",
  child: "parent",
  sibling: "sibling",
  grandparent: "grandchild",
  grandchild: "grandparent",
  cousin: "cousin",
  uncle: "nephew",
  nephew: "uncle",
  sibling_in_law: "sibling_in_law",
  parent_in_law: "child_in_law",
  child_in_law: "parent_in_law",
  relative: "relative",
  friend: "friend",
  colleague: "colleague",
  boss: "reports_to",
  reports_to: "boss",
  other: "other",
};

// ---------- Auth ----------

export const registerSchema = z.object({
  email: z.string().email().max(200),
  name: z.string().min(1).max(100),
  password: z.string().min(10, "Mínimo 10 caracteres").max(200),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export interface User {
  id: string;
  email: string;
  name: string;
  isAdmin: boolean;
  mustChangePassword?: boolean;
  /** Versión de la foto de perfil (propia o de «mi ficha»); null = sin foto */
  avatar?: string | null;
  /** true si la foto es la subida por el usuario (no la de «mi ficha») */
  avatarOwn?: boolean;
  /** Contacto marcado como «mi ficha» */
  meContactId?: string | null;
}

export const registrationModes = ["closed", "first", "open"] as const;
export type RegistrationMode = (typeof registrationModes)[number];

/** Administración de usuarios */
export interface AdminUser extends User {
  disabled: boolean;
  createdAt: string;
  contactCount: number;
}
export const adminUserCreateSchema = z.object({
  email: z.string().trim().email().max(200),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(10, "Mínimo 10 caracteres").max(200),
  isAdmin: z.boolean().default(false),
});
export const adminUserPatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  isAdmin: z.boolean().optional(),
  disabled: z.boolean().optional(),
  password: z.string().min(10, "Mínimo 10 caracteres").max(200).optional(),
});
export const changePasswordSchema = z.object({
  current: z.string().min(1),
  password: z.string().min(10, "Mínimo 10 caracteres").max(200),
});

// ---------- Contactos ----------

const labeledValue = z.object({
  /** Identificador estable del dato (lo asigna el servidor); permite asociarle una etiqueta. */
  id: z.string().max(64).optional(),
  label: z.string().max(40).default(""),
  value: z.string().min(1).max(300),
});
export type LabeledValue = z.infer<typeof labeledValue>;

const address = z.object({
  id: z.string().max(64).optional(),
  label: z.string().max(40).default(""),
  street: z.string().max(200).default(""),
  city: z.string().max(100).default(""),
  region: z.string().max(100).default(""),
  postalCode: z.string().max(20).default(""),
  country: z.string().max(100).default(""),
  /** Coordenadas (si la dirección está geolocalizada). */
  lat: z.number().min(-90).max(90).nullable().optional(),
  lon: z.number().min(-180).max(180).nullable().optional(),
  /**
   * Dirección enlazada a la de la empresa (1.9.0): el contacto de la empresa, la dirección de origen
   * y su nombre. El servidor copia en ella los datos de la empresa y los mantiene al día.
   */
  from: z.object({ contactId: z.string().uuid(), addressId: z.string().max(64), name: z.string().max(200).default("") }).nullable().optional(),
});
export type Address = z.infer<typeof address>;

/** ¿Tiene coordenadas esta dirección? */
export const isGeolocated = (a: Pick<Address, "lat" | "lon">) => typeof a.lat === "number" && typeof a.lon === "number";

/**
 * Estado de geolocalización de un contacto según sus direcciones:
 * none = sin direcciones · missing = ninguna localizada · partial = algunas · full = todas.
 */
export const geoStatuses = ["missing", "partial", "none", "full"] as const;
export type GeoStatus = (typeof geoStatuses)[number];
export function geoStatusOf(addresses: Pick<Address, "lat" | "lon">[]): GeoStatus {
  if (!addresses.length) return "none";
  const n = addresses.filter(isGeolocated).length;
  return n === 0 ? "missing" : n === addresses.length ? "full" : "partial";
}
export const geoStatusLabels: Record<GeoStatus, string> = {
  missing: "Dirección sin geolocalizar",
  partial: "Algunas direcciones sin geolocalizar",
  none: "Sin dirección",
  full: "Geolocalizado",
};

/** Sugerencia del buscador de direcciones (ya repartida en los campos de una dirección). */
export interface GeoSuggestion {
  label: string;
  street: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  lat: number;
  lon: number;
  /** No es lo que se ha escrito: calles parecidas («similar») o solo la zona o localidad («locality») */
  approx?: "similar" | "locality";
}

/** Fecha "YYYY-MM-DD" o "--MM-DD" (sin año, como en vCard). */
export const partialDate = z
  .string()
  .regex(/^(\d{4}-|--)\d{2}-\d{2}$/, "Formato YYYY-MM-DD o --MM-DD");

export const contactInputSchema = z.object({
  givenName: z.string().max(100).default(""),
  familyName: z.string().max(100).default(""),
  displayName: z.string().min(1).max(200),
  nickname: z.string().max(100).default(""),
  organization: z.string().max(200).default(""),
  /** Opcional: la empresa es a su vez un contacto de la agenda. */
  organizationContactId: z.string().uuid().nullable().default(null),
  jobTitle: z.string().max(200).default(""),
  birthday: partialDate.nullable().default(null),
  emails: z.array(labeledValue).max(20).default([]),
  phones: z.array(labeledValue).max(20).default([]),
  urls: z.array(labeledValue).max(20).default([]),
  addresses: z.array(address).max(10).default([]),
  notes: z.string().max(10000).default(""),
  /** Nombre que ve el móvil por CardDAV (y por tanto WhatsApp): nombre y apellidos, apodo o nombre a mostrar */
  mobileName: z.enum(["full", "nickname", "display"]).default("full"),
});
export type ContactInput = z.infer<typeof contactInputSchema>;
export const mobileNameLabels: Record<ContactInput["mobileName"], string> = {
  full: "Nombre y apellidos",
  nickname: "Apodo",
  display: "Nombre a mostrar",
};
export const contactPatchSchema = patchOf(contactInputSchema);

export interface ContactSummary {
  /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado (solo llega con el espacio abierto) */
  privateLevel?: number;
  id: string;
  displayName: string;
  givenName: string;
  familyName: string;
  nickname: string;
  organization: string;
  hasPhoto: boolean;
  /** Compatibilidad con las APK anteriores a la 1.6 (que la pintan): siempre «private» */
  visibility?: "private";
  ownerId: string;
  ownerName: string;
  isMine: boolean;
  canEdit: boolean;
  updatedAt: string;
  /** Fecha de alta (3.0.1: para ordenar la lista por «Fecha de creación»). */
  createdAt?: string;
  /** Tus etiquetas en este contacto (personales). */
  tags: TagLite[];
  /** Teléfono y email a mostrar en la lista (si se filtra por etiqueta, los de esa etiqueta). */
  phone?: string;
  email?: string;
  /** Webs y redes, para los iconos de la lista en la web. */
  webs?: { label: string; value: string }[];
  /** Estado de geolocalización de sus direcciones. */
  geo: GeoStatus;
  /** ¿Tiene cambios en el historial después de su creación? */
  hasHistory?: boolean;
  /** Favorito para ti (personal, como las etiquetas). */
  favorite?: boolean;
}

export interface Contact extends ContactSummary, ContactInput {
  createdAt: string;
  /** Tiene portada (imagen apaisada tras la cabecera; solo en Agendario). */
  hasCover?: boolean;
  /** Contacto enlazado como empresa (si lo hay y puedes verlo). */
  organizationContact: { id: string; displayName: string; hasPhoto: boolean } | null;
}

// ---------- Etiquetas (personales de cada usuario) ----------

/** Colores de etiqueta. «teal» se pinta en índigo (el color del tema) por compatibilidad; los 10 últimos llegaron en la 1.4. */
export const tagColors = ["slate", "red", "orange", "amber", "green", "teal", "sky", "blue", "violet", "pink", "navy", "lime", "forest", "turquoise", "cyan", "eggplant", "fuchsia", "maroon", "brown", "black"] as const;
/** Nombre en castellano de cada color. */
export const tagColorNames: Record<(typeof tagColors)[number], string> = {
  slate: "Gris", red: "Rojo", orange: "Naranja", amber: "Ámbar", green: "Verde", teal: "Índigo (tema)", sky: "Celeste", blue: "Azul", violet: "Violeta", pink: "Rosa",
  navy: "Azul marino", lime: "Lima", forest: "Verde bosque", turquoise: "Turquesa", cyan: "Cian", eggplant: "Berenjena", fuchsia: "Fucsia", maroon: "Granate", brown: "Marrón", black: "Negro",
};
export type TagColor = (typeof tagColors)[number];

export const tagInputSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z.enum(tagColors).default("teal"),
  parentId: z.string().uuid().nullable().optional(),
});
/** Nuevo orden y anidado de todas las etiquetas. */
export const tagOrderSchema = z.object({
  items: z.array(z.object({ id: z.string().uuid(), parentId: z.string().uuid().nullable(), position: z.number().int().min(0) })).max(1000),
});
export const tagPatchSchema = patchOf(tagInputSchema);
export type TagInput = z.infer<typeof tagInputSchema>;

export interface TagLite {
  id: string;
  name: string;
  color: TagColor;
}
export interface Tag extends TagLite {
  contactCount: number;
  parentId: string | null;
  position: number;
  /** Contactos con esta etiqueta o alguna de sus subetiquetas */
  totalCount: number;
}

export const contactTagsSchema = z.object({ tagIds: z.array(z.string().uuid()).max(100) });

/** Etiqueta de un dato concreto (teléfono, email o dirección). tagId null = sin etiqueta (por defecto). */
export const itemTagSchema = z.object({ tagId: z.string().uuid().nullable() });

// ---------- Importación ----------

export const duplicateModes = ["skip", "update", "duplicate"] as const;
export type DuplicateMode = (typeof duplicateModes)[number];

export const importRequestSchema = z.object({
  /** Cada elemento es el texto de un vCard (BEGIN:VCARD … END:VCARD). */
  cards: z.array(z.string().max(12_000_000)).min(1).max(500),
  tagIds: z.array(z.string().uuid()).max(20).default([]),
  /** Crea etiquetas a partir del campo CATEGORIES de cada vCard. */
  categoriesAsTags: z.boolean().default(true),
  onDuplicate: z.enum(duplicateModes).default("skip"),
});
export type ImportRequest = z.infer<typeof importRequestSchema>;

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  failed: { name: string; error: string }[];
}

// ---------- Duplicados ----------

export const duplicateReasons = ["email", "phone", "name", "similar_name"] as const;
export type DuplicateReason = (typeof duplicateReasons)[number];

export const duplicateReasonLabels: Record<DuplicateReason, string> = {
  email: "Mismo email",
  phone: "Mismo teléfono",
  name: "Mismo nombre",
  similar_name: "Nombre parecido",
};

export interface DuplicateContact extends ContactSummary {
  /** Cuántos datos tiene (para proponer el más completo como principal). */
  score: number;
  subtitle: string;
  jobTitle: string;
  birthday: string | null;
  phones: string[];
  emails: string[];
  addresses: string[];
  /** Ideas de regalo, regalos recibidos y fechas: se perderían si se borra sin combinar. */
  extras: number;
}

export interface DuplicateGroup {
  key: string;
  /** Los dos primeros son la pareja a revisar; el resto, otros contactos del mismo grupo. */
  contacts: DuplicateContact[];
  /** Motivos de todo el grupo. */
  reasons: DuplicateReason[];
  /** Motivos de la pareja que se muestra (los dos primeros contactos). */
  pairReasons: DuplicateReason[];
}

export const photoSources = ["keep", "remove", "none"] as const;

export const mergeRequestSchema = z.object({
  keepId: z.string().uuid(),
  removeId: z.string().uuid(),
  /** Valores finales del contacto que se conserva (los elige el usuario en el panel). */
  values: contactInputSchema,
  photoFrom: z.enum(photoSources).default("keep"),
});
export type MergeRequest = z.infer<typeof mergeRequestSchema>;

export const dismissSchema = z.object({ aId: z.string().uuid(), bId: z.string().uuid() });
export type MergePreview = Omit<MergeRequest, "keepId" | "removeId">;
export const autoMergeSchema = z.object({ keepId: z.string().uuid(), removeId: z.string().uuid() });

// ---------- Acciones en bloque ----------

const idList = z.array(z.string().uuid()).min(1).max(20000);
export const bulkIdsSchema = z.object({ ids: idList });
export const bulkTagSchema = z.object({ ids: idList, tagId: z.string().uuid(), op: z.enum(["add", "remove"]) });
export const exportSelectionSchema = z.object({
  ids: idList,
  gifts: z.boolean().default(false),
  /** Si se indica, de cada contacto se exportan solo los teléfonos/emails/direcciones de esa etiqueta. */
  tagId: z.string().uuid().optional(),
});

export interface BulkResult {
  affected: number;
  /** Contactos que no se han podido tocar (p. ej. borrar contactos que te han compartido). */
  skipped: number;
}

// ---------- Regalos (siempre personales de cada usuario) ----------

/**
 * «49,90», «1.299,00 €», «4.099,96», «49.90» → céntimos (o null si no parece un precio).
 * El último separador seguido de 1–2 cifras es el decimal; los demás, de miles.
 */
export function parsePrice(raw: string | number | null | undefined): number | null {
  if (raw == null) return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 && raw < 1_000_000 ? Math.round(raw * 100) : null;
  let t = raw.replace(/[^\d.,]/g, "").replace(/^[.,]+(?=\d{3})|[.,]+$/g, "");
  if (!t) return null;
  const dec = Math.max(t.lastIndexOf(","), t.lastIndexOf("."));
  if (dec >= 0 && t.length - dec - 1 <= 2) t = t.slice(0, dec).replace(/[.,]/g, "") + "." + t.slice(dec + 1);
  else t = t.replace(/[.,]/g, "");
  const n = Number(t);
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) : null;
}

/** ¿Es un enlace de Amazon (incluidos los cortos)? */
export function isAmazonUrl(raw: string) {
  try {
    return /(^|\.)(amazon\.(com|[a-z]{2}|com\.[a-z]{2}|co\.[a-z]{2})|amzn\.(eu|to|com|asia|in)|a\.co)$/i.test(new URL(raw).hostname);
  } catch {
    return false;
  }
}

/** Estado de una idea: pendiente → comprada (para un evento) → regalada. */
export const giftStatuses = ["idea", "bought", "given"] as const;
export type GiftStatus = (typeof giftStatuses)[number];

export const giftIdeaInputSchema = z.object({
  title: z.string().min(1).max(200),
  url: z.string().url().max(2000).nullable().default(null),
  notes: z.string().max(2000).default(""),
  priceCents: z.number().int().nonnegative().nullable().default(null),
  status: z.enum(giftStatuses).default("idea"),
  /** Compatibilidad: true = regalada */
  given: z.boolean().default(false),
  /** Fecha en que se regala o se va a regalar (la del evento elegido) */
  givenAt: z.string().date().nullable().default(null),
  occasion: z.enum(occasions).nullable().default(null),
  /** Evento para el que es: birthday · saint · date:<id> · custom */
  eventKey: z.string().max(80).nullable().default(null),
  /** Texto del evento («Cumpleaños 2027»…) */
  eventLabel: z.string().max(120).default(""),
  /** Fecha del evento (si se regaló otro día, givenAt es ese día). Nulo = la de givenAt */
  eventDate: z.string().date().nullable().optional(),
  /** Valoración al regalarlo: 0–10 medias estrellas (se muestra como 0–5 estrellas). Nulo = sin valorar */
  rating: z.number().int().min(0).max(10).nullable().optional(),
  /** Anotación al regalarlo */
  givenNote: z.string().max(2000).optional(),
});
export type GiftIdeaInput = z.infer<typeof giftIdeaInputSchema>;
export const giftIdeaPatchSchema = patchOf(giftIdeaInputSchema);

export interface GiftIdea extends GiftIdeaInput {
  /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado (solo llega con el espacio abierto) */
  privateLevel?: number;
  id: string;
  /** Nulo = idea sin asignar */
  contactId: string | null;
  createdAt: string;
  /** Versión de la miniatura (null = sin imagen) */
  imageKey?: string | null;
}

/** Pestaña Regalos → Ideas: una idea con su contacto (si lo tiene). */
export interface IdeaListItem extends GiftIdea {
  contactName: string | null;
  hasPhoto: boolean;
  photoVersion: string;
}

/** Pestaña Regalos → Regalados: lo ya regalado, con el contacto. */
export interface GivenGift extends GiftIdea {
  contactId: string;
  contactName: string;
  hasPhoto: boolean;
  photoVersion: string;
}

/** Pestaña Regalos: contactos con fechas de regalo, su próxima fecha y sus ideas. */
export interface GiftOverviewItem {
  contactId: string;
  contactName: string;
  hasPhoto: boolean;
  photoVersion: string;
  next: UpcomingEvent | null;
  ideas: GiftIdea[];
}

/** Lo que se saca de una página web para una idea de regalo. */
export interface LinkPreview {
  url: string;
  title: string | null;
  image: string | null;
  /** Precio en céntimos sacado de la página (si lo dice), para precargarlo */
  priceCents?: number | null;
}

/** Llamadas del registro del móvil (app Android). */
export const callImportSchema = z.object({
  calls: z
    .array(
      z.object({
        id: z.string().max(100),
        number: z.string().max(60),
        type: z.enum(["in", "out", "missed"]),
        at: z.string().datetime({ offset: true }),
        durationSec: z.number().int().min(0).max(86400),
      }),
    )
    .max(5000),
});
export type CallImport = z.infer<typeof callImportSchema>;
export interface CallImportResult {
  added: number;
  skipped: number;
  unmatched: number;
  /** Las llamadas guardadas (para el aviso «¿Quieres apuntar algo?» al colgar) */
  items?: { interactionId: string; contactId: string; contactName: string; type: "in" | "out" | "missed"; durationSec: number; at: string; number: string }[];
  /** Llamadas atendidas con números que no son contactos (para el aviso «¿Lo guardas?») */
  unknown?: { unknownCallId: string; number: string; type: "in" | "out"; durationSec: number; at: string }[];
}

/** Lo que muestra la tarjeta de Agendario al sonar o marcar una llamada (app Android) */
export interface CallLookup {
  contactId: string | null;
  name: string;
  subtitle: string;
  notes: { at: string; kind: string; text: string }[];
  reminders: { id: string; kind: ReminderKind; text: string; dueAt: string }[];
}

/** Llamada con un número que no es contacto, con o sin nota */
export interface UnknownCall {
  id: string;
  number: string;
  type: "in" | "out";
  occurredAt: string;
  durationSec: number;
  notes: string;
  attachments?: InteractionAttachment[];
}

// ---------- Recordatorios ----------

export const reminderKinds = ["call", "email", "message", "note", "other"] as const;
export type ReminderKind = (typeof reminderKinds)[number];
export const reminderKindLabels: Record<ReminderKind, string> = {
  call: "Llamar",
  email: "Enviar un correo",
  message: "Enviar un mensaje",
  note: "Anotar algo",
  other: "Otra cosa",
};
export const reminderKindIcons: Record<ReminderKind, string> = { call: "📞", email: "✉️", message: "💬", note: "📝", other: "⏰" };

export const reminderInputSchema = z.object({
  contactId: z.string().uuid().nullable().default(null),
  /** Otras personas del aviso, además de la principal (2.9.0) */
  otherContactIds: z.array(z.string().uuid()).max(50).default([]),
  /** La llamada (o apunte) desde la que se creó, si es el caso */
  interactionId: z.string().uuid().nullable().default(null),
  /** Proyecto al que pertenece (si es un pendiente de un proyecto) */
  projectId: z.string().uuid().nullable().default(null),
  kind: z.enum(reminderKinds),
  text: z.string().max(2000).default(""),
  dueAt: z.string().datetime({ offset: true }),
});
export const reminderPatchSchema = patchOf(reminderInputSchema).extend({ done: z.boolean().optional() });
export type ReminderInput = z.infer<typeof reminderInputSchema>;
export interface Reminder extends ReminderInput {
  id: string;
  doneAt: string | null;
  createdAt: string;
  contact: { id: string; displayName: string; hasPhoto: boolean; updatedAt: string } | null;
  /** Las demás personas del aviso, ya resueltas (2.9.0) */
  others?: { id: string; displayName: string; hasPhoto: boolean; updatedAt: string }[];
  /** La llamada a la que va enlazado (si sigue existiendo) */
  call?: { id: string; kind: string; occurredAt: string } | null;
  /** Enlazado con una tarea de Todoist */
  todoist?: boolean;
  /** La tarea de Todoist se borró: ya no está enlazado */
  todoistUnlinked?: boolean;
  /** false: la app del móvil no avisa (lo hace Todoist) */
  phoneAlert?: boolean;
}

// ---------- Citas y calendarios (2.2.0) ----------

/** Minutos de antelación que se pueden elegir para el aviso de una cita. */
export const appointmentReminderOptions = [0, 5, 10, 15, 30, 60, 120, 1440, 2880] as const;
export const appointmentReminderLabel = (min: number) => {
  if (min === 0) return "A la hora de la cita";
  const parts: string[] = [];
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  if (d) parts.push(`${d} ${d === 1 ? "día" : "días"}`);
  if (h) parts.push(`${h} ${h === 1 ? "hora" : "horas"}`);
  if (m) parts.push(`${m} ${m === 1 ? "minuto" : "minutos"}`);
  const last = parts.pop()!;
  return `${parts.length ? `${parts.join(", ")} y ${last}` : last} antes`;
};

export const appointmentInputSchema = z.object({
  title: z.string().trim().min(1, "Pon un título").max(200),
  /** Con «todo el día», las dos fechas son la medianoche UTC del primer día y la del día siguiente al último. */
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  allDay: z.boolean().default(false),
  locationText: z.string().max(500).default(""),
  locationLat: z.number().min(-90).max(90).nullable().default(null),
  locationLon: z.number().min(-180).max(180).nullable().default(null),
  notes: z.string().max(10000).default(""),
  /** Cómo fue la cita (texto libre, solo en Agendario) */
  result: z.string().max(10000).default(""),
  /** Proyecto al que va enlazada (solo en Agendario) */
  projectId: z.string().uuid().nullable().default(null),
  /** Minutos antes de la cita para avisar (alarma del calendario y notificación del móvil); nulo = sin aviso */
  reminderMin: z.number().int().min(0).max(60 * 24 * 30).nullable().default(null),
  contactIds: z.array(z.string().uuid()).max(50).default([]),
  /** Calendario donde se guarda (nulo = solo en Agendario) */
  calendar: z.object({ accountId: z.string().uuid(), url: z.string().url().max(1000), name: z.string().max(200).default("") }).nullable().default(null),
});
export const appointmentPatchSchema = patchOf(appointmentInputSchema);
export type AppointmentInput = z.infer<typeof appointmentInputSchema>;
/** Cómo fue una cita, de un toque (3.3.1) */
export const appointmentThumbs = ["up", "neutral", "down"] as const;
export type AppointmentThumb = (typeof appointmentThumbs)[number];
export interface Appointment extends Omit<AppointmentInput, "contactIds" | "calendar"> {
  /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado (solo llega con el espacio abierto) */
  privateLevel?: number;
  id: string;
  thumb?: AppointmentThumb | null;
  /** 3.5.0 · cancelada, con su motivo (no avisa) */
  cancelled: boolean;
  cancelReason: string;
  contacts: { id: string; displayName: string; hasPhoto: boolean; updatedAt: string }[];
  calendar: { accountId: string; accountName: string; url: string; name: string } | null;
  /** none: solo en Agendario · ok · pending: por enviar · error */
  sync: "none" | "ok" | "pending" | "error";
  syncError: string;
  attachments: InteractionAttachment[];
  createdAt: string;
  updatedAt: string;
}

export const calendarProviders = ["fastmail", "google", "caldav"] as const;
export type CalendarProvider = (typeof calendarProviders)[number];
export const calendarProviderLabels: Record<CalendarProvider, string> = { fastmail: "Fastmail", google: "Gmail (Google Calendar)", caldav: "Otro calendario (CalDAV)" };
export const calendarAccountInputSchema = z.object({
  provider: z.enum(calendarProviders),
  name: z.string().trim().min(1, "Pon un nombre").max(100),
  serverUrl: z.string().trim().max(500).default(""),
  username: z.string().trim().max(200).default(""),
  password: z.string().max(500).default(""),
  /** Reutilizar usuario y contraseña de una cuenta de Fastmail de Sincronización */
  syncAccountId: z.string().uuid().nullable().default(null),
  /** Google Calendar: cuenta de Gmail de Sincronización (id de la cuenta) */
  googleAccountId: z.string().max(40).nullable().default(null),
  /** Calendarios de la cuenta que no se usan (2.10.2) */
  hiddenUrls: z.array(z.string().max(2000)).max(200).default([]),
});
export const calendarAccountPatchSchema = patchOf(calendarAccountInputSchema).extend({ enabled: z.boolean().optional() });
export type CalendarAccountInput = z.infer<typeof calendarAccountInputSchema>;
export interface CalendarAccount {
  id: string;
  provider: CalendarProvider;
  name: string;
  serverUrl: string;
  username: string;
  syncAccountId: string | null;
  googleAccountId: string | null;
  /** Calendarios de los que se traen los eventos solos (2.9.0) */
  importUrls: string[];
  /** Calendarios que no se usan (2.10.2) */
  hiddenUrls: string[];
  enabled: boolean;
  lastSyncAt: string | null;
  lastStatus: string;
  lastError: string;
}

/** Un evento de un calendario que se puede traer a Agendario (2.9.0). */
export interface ImportCandidate {
  href: string;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  location: string;
  /** Contactos encontrados por el correo de los invitados */
  matched: { id: string; displayName: string }[];
  /** Contactos que se parecen a lo escrito en el título (hay que confirmarlos) */
  suggested: { id: string; displayName: string }[];
  /** Invitados sin contacto */
  unknownGuests: string[];
}
export interface ImportPreview {
  candidates: ImportCandidate[];
  /** Eventos que no se traen por repetirse cada cierto tiempo */
  skippedRecurring: number;
  /** Eventos que ya están en Agendario */
  alreadyHere: number;
}
export interface CalendarInfo {
  url: string;
  name: string;
  /** Solo en la lista completa (`?all=1`): el usuario lo ha dejado fuera */
  hidden?: boolean;
  /** Color del calendario en el servidor (#rrggbb), si lo da */
  color?: string;
}
/** Vista de calendario (3.1): un calendario de los conectados, con lo que el usuario ha elegido para él. */
export interface CalendarViewCalendar {
  /** `<cuenta>|<url>` */
  key: string;
  accountId: string;
  accountName: string;
  provider: CalendarAccount["provider"];
  url: string;
  name: string;
  /** Nombre que trae del servidor (el de «name» puede estar cambiado a mano) */
  serverName: string;
  /** Color que se pinta (el del servidor o el elegido a mano) */
  color: string;
  /** Color que viene del servidor, para poder volver a él */
  serverColor: string | null;
  show: boolean;
  /** Solo «Ocupado», sin título ni lugar */
  busyOnly: boolean;
}
export interface CalendarViewPref { show?: boolean; busyOnly?: boolean; color?: string; name?: string }
export interface CalendarViewEvent {
  id: string;
  calendarKey: string;
  title: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  location: string;
  /** El calendario lo marca como «disponible» (no ocupa) */
  free: boolean;
}
export interface CalendarViewEvents {
  events: CalendarViewEvent[];
  errors: { calendarKey: string; name: string; message: string }[];
}
export interface AppointmentAlarm {
  id: string;
  kind: "appointment";
  /** Título de la cita */
  text: string;
  /** Cuándo suena el aviso */
  dueAt: string;
  /** Cuándo empieza la cita */
  startAt: string;
  place: string;
  allDay: boolean;
  contactId: string;
  contactName: string;
  path: string;
}

// ---------- Todoist ----------

export interface TodoistStatus {
  connected: boolean;
  projectId: string | null;
  projectName: string | null;
  label: string;
  /** ¿Siguen sonando los avisos de Agendario en el móvil para los recordatorios enlazados? */
  phoneAlerts: boolean;
  publicUrl: string;
  lastSyncAt: string | null;
  lastError: string | null;
}
export const todoistSettingsSchema = z.object({
  token: z.string().min(10).max(200).optional(),
  projectId: z.string().max(100).nullable().optional(),
  label: z.string().max(60).optional(),
  phoneAlerts: z.boolean().optional(),
  publicUrl: z.string().max(300).optional(),
});

// ---------- Gmail (contactos de Agendario → Google Contactos) ----------

export interface GmailAccountStatus {
  /** Identificador de la cuenta dentro de Agendario («main» = la conectada antes de la 1.3.1) */
  id: string;
  /** Dirección de la cuenta de Google (puede faltar si nunca se llegó a conectar) */
  email: string | null;
  /** Tiene permiso de Google; si no, hay que volver a conectarla */
  connected: boolean;
  /** (2.10.1) Google ha retirado el permiso (token caducado o revocado): hay que volver a conectarla aunque conserve el token */
  needsReconnect?: boolean;
  /** Etiquetas que van a esta cuenta (sin contar las subetiquetas, que entran solas) */
  tagIds: string[];
  /** Contactos que están ahora en esta cuenta */
  linked: number;
  lastSyncAt: string | null;
  lastError: string | null;
  lastResult: { created: number; updated: number; deleted: number } | null;
  running: boolean;
  /** Última búsqueda de fotos en Google y cuántas se añadieron */
  photosAt: string | null;
  photosAdded: number | null;
  photosError: string | null;
  /** Tiene también el permiso del calendario (2.3.0); si no, hay que volver a conectarla para usarla como calendario de las citas */
  calendar: boolean;
}

export interface GmailStatus {
  /** El administrador ha puesto el ID y el secreto de la app de Google (Ajustes → Sincronización) */
  appConfigured: boolean;
  /** ID de cliente (público) para mostrarlo; el secreto nunca se devuelve */
  appClientId: string;
  /** Cuentas de Google del usuario (1.3.1) */
  accounts: GmailAccountStatus[];
  // Lo de abajo es la primera cuenta, para las APK de la 1.3.0 (que solo conocían una)
  connected: boolean;
  email: string | null;
  tagIds: string[];
  linked: number;
  lastSyncAt: string | null;
  lastError: string | null;
  lastResult: { created: number; updated: number; deleted: number } | null;
  running: boolean;
}
export const gmailAppSchema = z.object({
  clientId: z.string().trim().min(10).max(300),
  clientSecret: z.string().trim().min(6).max(300).optional(),
});
/** Etiquetas de una cuenta (sin `accountId`: la primera, como en la 1.3.0) */
export const gmailTagsSchema = z.object({ tagIds: z.array(z.string().uuid()).max(500), accountId: z.string().max(40).optional() });
/** A qué cuentas va una etiqueta */
export const gmailTagAccountsSchema = z.object({ accountIds: z.array(z.string().max(40)).max(50) });

export const giftReceivedInputSchema = z.object({
  description: z.string().min(1).max(300),
  receivedAt: z.string().date().nullable().default(null),
  occasion: z.enum(occasions).nullable().default(null),
  notes: z.string().max(2000).default(""),
  /** Valoración: 0–10 medias estrellas. Nulo = sin valorar */
  rating: z.number().int().min(0).max(10).nullable().optional(),
  /** Quién lo regaló (uno o varios contactos). Desde la ficha, si falta, ese contacto. */
  contactIds: z.array(z.string().uuid()).max(50).optional(),
});
export type GiftReceivedInput = z.infer<typeof giftReceivedInputSchema>;
export const giftReceivedPatchSchema = patchOf(giftReceivedInputSchema).extend({
  contactIds: z.array(z.string().uuid()).max(50).optional(),
  /** Personas que solo son un nombre (sin contacto), p. ej. desde una lista de deseos */
  fromNames: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
});

export interface GiftReceived {
  id: string;
  description: string;
  receivedAt: string | null;
  occasion: Occasion | null;
  notes: string;
  rating: number | null;
  /** Versión de la foto (null = sin foto) */
  imageKey: string | null;
  /** Primer contacto (compatibilidad) */
  contactId: string | null;
  /** Todos los que lo regalaron (solo los que puedes ver) */
  contacts: { id: string; displayName: string; hasPhoto: boolean; updatedAt: string }[];
  /** Personas que solo son un nombre (sin contacto en la agenda) */
  fromNames?: string[];
  createdAt: string;
}

// ---------- Fechas importantes ----------

export const importantDateInputSchema = z.object({
  label: z.string().min(1).max(100),
  type: z.enum(dateTypes).default("other"),
  date: partialDate,
  remindDaysBefore: z.number().int().min(0).max(90).default(7),
});
export type ImportantDateInput = z.infer<typeof importantDateInputSchema>;

export interface ImportantDate extends ImportantDateInput {
  /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado (solo llega con el espacio abierto) */
  privateLevel?: number;
  id: string;
  contactId: string;
}

// ---------- Relaciones ----------

export const relationshipInputSchema = z.object({
  relatedContactId: z.string().uuid(),
  type: z.enum(relationshipTypes),
});
export type RelationshipInput = z.infer<typeof relationshipInputSchema>;

export interface Relationship {
  id: string;
  type: RelationshipType;
  relatedContactId: string;
  relatedName: string;
}

// ---------- Ficha completa ----------

export interface ContactDetail extends Contact {
  importantDates: ImportantDate[];
  relationships: Relationship[];
  giftIdeas: GiftIdea[];
  giftsReceived: GiftReceived[];
  /** Tus notas para acertar con los regalos (personales; no vienen de servidores anteriores a la 1.9) */
  tastes?: Tastes;
  /** Tus etiquetas en cada dato (teléfono, email, dirección): id del dato → etiqueta. */
  itemTags: Record<string, TagLite>;
  /** Tus llamadas y apuntes con este contacto (privados). */
  interactions: Interaction[];
  /** Tus recordatorios pendientes con este contacto (privados). */
  reminders: Reminder[];
  /** Tus preferencias para este contacto (teléfono, email y app por defecto). */
  prefs: ContactPrefs;
  /** Número de cambios en el historial */
  historyCount: number;
  /** Si es una empresa: contactos que la tienen enlazada */
  employees: { id: string; displayName: string; jobTitle: string; hasPhoto: boolean; updatedAt: string; phone?: string; email?: string }[];
}

// ---------- Efemérides (fechas personales del usuario, sin contacto) ----------

export const personalEventInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  date: partialDate,
  emoji: z.string().max(16).nullable().optional(),
  /** Se recuerda cada año (aparece también en el calendario de Eventos) */
  yearly: z.boolean().default(true),
  description: z.string().max(500).nullable().optional(),
  /** Comentario personal extenso */
  comment: z.string().max(20000).nullable().optional(),
  url: z.string().max(2000).nullable().optional(),
  /** Contactos relacionados */
  contactIds: z.array(z.string().uuid()).max(50).default([]),
});
export type PersonalEventInput = z.infer<typeof personalEventInputSchema>;

export interface PersonalEvent {
  id: string;
  title: string;
  date: string;
  emoji: string | null;
  yearly: boolean;
  description: string | null;
  comment: string | null;
  url?: string | null;
  hasPhoto: boolean;
  /** Galería: fotos, PDF y otros archivos (2.9.0) */
  attachments: InteractionAttachment[];
  /** Contactos relacionados (solo los que el usuario puede ver) */
  contacts: { id: string; displayName: string; hasPhoto: boolean; updatedAt: string }[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Contraseñas de aplicación (CardDAV) ----------

export interface AppPassword {
  id: string;
  name: string;
  /** Primeros caracteres, para reconocerla */
  hint: string;
  lastUsedAt: string | null;
  createdAt: string;
}

// ---------- Calendario suscribible (.ics) ----------

export const calendarFeedSchema = z.object({
  events: z.boolean().default(true),
  personal: z.boolean().default(true),
});
export type CalendarFeedOptions = z.infer<typeof calendarFeedSchema>;
export interface CalendarFeed extends CalendarFeedOptions {
  /** Ruta privada del calendario (sin el servidor); null si no hay enlace creado */
  path: string | null;
}

// ---------- Próximas fechas ----------

export interface UpcomingEvent {
  contactId: string;
  contactName: string;
  hasPhoto: boolean;
  label: string;
  kind: "birthday" | DateType;
  /** birthday · saint (automático) · date:<id> */
  key: string;
  date: string; // ocurrencia YYYY-MM-DD
  daysLeft: number; // negativo si ya pasó
  turning: number | null; // años que cumple, si se conoce el año
  openGiftIdeas: number;
  /** Solo en cumpleaños, aniversarios y santos: none (rojo) · ideas (amarillo) · bought (verde) · given (verde, ya regalado) */
  gift: "none" | "ideas" | "bought" | "given" | null;
  /** Santo calculado por el nombre */
  auto?: boolean;
  /** Emoji elegido para el calendario */
  emoji?: string;
  /** Ideas compradas o regaladas para esta ocurrencia */
  gifts?: { id: string; title: string; status: GiftStatus }[];
  /** Se avisa a las 9:00 del mismo día para felicitar (cumpleaños y aniversarios por defecto; cualquier fecha si se marca) */
  felicitar?: boolean;
}

/** Regalos comprados, sin marcar como regalados, cuyo evento ya pasó. */
export interface PendingGift {
  id: string;
  title: string;
  contactId: string;
  contactName: string;
  eventLabel: string;
  givenAt: string | null;
}

/** Ocasión elegible al marcar un regalo como comprado. */
export interface GiftOccasion {
  key: string;
  label: string;
  date: string;
  occasion: Occasion;
}

export const giftEventKinds = ["birthday", "anniversary", "saint_day"] as const;

// ---------- Nombre de la app ----------

export const APP_NAME = "Agendario";

// ---------- Historial y papelera ----------

/** Días que se conservan el historial y los contactos de la papelera. */
export const HISTORY_DAYS = 60;

/** Campos del contacto que se guardan en el historial (y se pueden restaurar). */
export const historyFields = [
  "displayName",
  "givenName",
  "familyName",
  "nickname",
  "organization",
  "organizationContactId",
  "jobTitle",
  "birthday",
  "phones",
  "emails",
  "urls",
  "addresses",
  "notes",
  "photoKey",
] as const;
export type HistoryField = (typeof historyFields)[number];

export const historyFieldLabels: Record<HistoryField, string> = {
  displayName: "Nombre a mostrar",
  givenName: "Nombre",
  familyName: "Apellidos",
  nickname: "Apodo",
  organization: "Empresa",
  organizationContactId: "Empresa enlazada",
  jobTitle: "Cargo",
  birthday: "Cumpleaños",
  phones: "Teléfonos",
  emails: "Emails",
  urls: "Webs",
  addresses: "Direcciones",
  notes: "Notas",
  photoKey: "Foto",
};

/** Campos que no se restauran uno a uno (la foto no se guarda en el historial). */
export const nonRestorableFields: HistoryField[] = ["photoKey"];

export type HistoryAction = "create" | "update" | "delete" | "restore" | "merge";
export const historyActionLabels: Record<HistoryAction, string> = {
  create: "Creado",
  update: "Modificado",
  delete: "Borrado",
  restore: "Restaurado",
  merge: "Combinado",
};

export interface HistoryEntry {
  id: string;
  action: HistoryAction;
  userName: string | null;
  createdAt: string;
  changes: { field: HistoryField; before: unknown; after: unknown }[];
  snapshot: Partial<Record<HistoryField, unknown>>;
  meta: Record<string, unknown>;
}

export const historyRestoreSchema = z.object({
  /** Un campo concreto; si no se indica, se restaura la versión entera. */
  field: z.enum(historyFields).optional(),
  /** after = dejarlo como quedó tras ese cambio · before = deshacer ese cambio (volver al valor anterior) */
  side: z.enum(["after", "before"]).default("after"),
});

export interface TrashItem {
  id: string;
  displayName: string;
  organization: string;
  hasPhoto: boolean;
  deletedAt: string;
  /** Si se borró al combinarlo con otro contacto */
  mergedInto: { id: string; displayName: string } | null;
  purgeAt: string;
}

// ---------- Llamadas y apuntes ----------

export const interactionKinds = ["call_out", "call_in", "call_missed", "meeting", "message", "note"] as const;
export type InteractionKind = (typeof interactionKinds)[number];
export const interactionKindLabels: Record<InteractionKind, string> = {
  call_out: "Llamada saliente",
  call_in: "Llamada entrante",
  call_missed: "Llamada perdida",
  meeting: "Reunión / en persona",
  message: "Mensaje",
  note: "Apunte",
};
export const interactionKindIcons: Record<InteractionKind, string> = {
  call_out: "📞↗",
  call_in: "📞↙",
  call_missed: "📵",
  meeting: "🤝",
  message: "💬",
  note: "📝",
};

export const interactionInputSchema = z.object({
  kind: z.enum(interactionKinds),
  occurredAt: z.string().datetime({ offset: true }),
  durationMin: z.number().int().min(0).max(24 * 60).nullable().default(null),
  channel: z.string().max(200).default(""),
  notes: z.string().max(20000).default(""),
  /** Proyecto al que va enlazada la llamada o el apunte */
  projectId: z.string().uuid().nullable().default(null),
});
export type InteractionInput = z.infer<typeof interactionInputSchema>;
/** Archivo adjunto a una llamada o apunte (foto, PDF, documento, audio…). */
export interface InteractionAttachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  hasThumb: boolean;
  createdAt: string;
}
export interface Interaction extends InteractionInput {
  /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado (solo llega con el espacio abierto) */
  privateLevel?: number;
  id: string;
  contactId: string;
  createdAt: string;
  attachments: InteractionAttachment[];
}
/** Nota de «Últimas notas»: la anotación con el contacto al que pertenece. */
export interface RecentNote extends Interaction {
  contactName: string;
  contactHasPhoto: boolean;
  contactUpdatedAt: string;
}
export interface RecentNotesPage {
  items: RecentNote[];
  /** Para pedir la página siguiente (?before=…); null si no hay más */
  next: string | null;
}

/** Adjuntos: 25 MB por archivo y los tipos habituales. */
export const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = [
  "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif",
  "application/pdf",
  ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".odp",
  ".txt", ".csv", ".mp3", ".m4a", ".ogg", ".oga", ".opus",
].join(",");

// ---------- Acciones por defecto (llamar, mensaje, email) ----------

export const messagingApps = ["whatsapp", "whatsapp_business", "telegram", "signal", "sms"] as const;
export type MessagingApp = (typeof messagingApps)[number];
export const messagingAppLabels: Record<MessagingApp, string> = {
  whatsapp: "WhatsApp",
  whatsapp_business: "WhatsApp Business",
  telegram: "Telegram",
  signal: "Signal",
  sms: "SMS",
};

/** Preferencias generales de cada usuario. */
/** Temas de color (el principal sustituye al índigo) */
/** «dynamic» = colores del fondo de pantalla (Material You, solo en la app de Android; en la web, índigo) */
export const colorThemes = ["coral", "indigo", "ocean", "lagoon", "lavender", "clay", "graphite", "dynamic"] as const;
export type ColorTheme = (typeof colorThemes)[number];
export const colorThemeLabels: Record<ColorTheme, string> = {
  coral: "Coral",
  indigo: "Índigo", ocean: "Océano", lagoon: "Laguna", lavender: "Lavanda", clay: "Arcilla", graphite: "Grafito", dynamic: "Tu fondo de pantalla",
};
/** App con la que se escribe un correo */
export const emailApps = ["system", "gmail", "outlook", "fastmail", "proton"] as const;
export type EmailApp = (typeof emailApps)[number];
export const emailAppLabels: Record<EmailApp, string> = {
  system: "App de correo del sistema", gmail: "Gmail", outlook: "Outlook", fastmail: "Fastmail", proton: "Proton Mail",
};

export const userPrefsSchema = z.object({
  colorTheme: z.enum(colorThemes).default("indigo"),
  emailApp: z.enum(emailApps).default("system"),
  messagingApp: z.enum(messagingApps).default("whatsapp"),
  /** Prefijo que se añade a los números sin prefijo internacional */
  countryCode: z.string().regex(/^\d{1,4}$/).default("34"),
  /** Santos calculados por el nombre en Fechas */
  autoSaints: z.boolean().default(false),
  /** Servidor CardDAV: libretas que se publican (todos los contactos y/o por etiqueta) */
  carddav: z.object({ all: z.boolean().default(true), tagIds: z.array(z.string().uuid()).max(100).default([]) }).prefault({}),
  /** Etiquetas de teléfonos, emails y webs que se ofrecen en la lista */
  itemLabels: z
    .object({
      phones: z.array(z.string().max(40)).max(60).default(["Móvil", "Casa", "Trabajo"]),
      emails: z.array(z.string().max(40)).max(60).default(["Personal", "Trabajo"]),
      urls: z.array(z.string().max(40)).max(60).default(["Web", "Instagram", "LinkedIn"]),
    })
    .prefault({}),
});
export type UserPrefs = z.infer<typeof userPrefsSchema>;

/** Preferencias de un usuario para un contacto concreto (ids de los datos elegidos). */
/** 3.4 · Secciones de la ficha que se pueden reordenar (las de debajo de Direcciones). */
export const fichaSections = ["employees", "gifts", "relationships", "reminders", "dates", "events"] as const;
export type FichaSection = (typeof fichaSections)[number];
export const fichaLayoutSchema = z.array(z.object({ id: z.enum(fichaSections), full: z.boolean().default(false), col: z.number().int().min(0).max(1).default(0) })).max(fichaSections.length);
export type FichaLayout = z.infer<typeof fichaLayoutSchema>;

export const contactPrefsSchema = z.object({
  /** Distribución propia de la ficha de este contacto; sin ella, la de siempre */
  layout: fichaLayoutSchema.optional(),
  callPhoneId: z.string().max(64).nullable().default(null),
  messagePhoneId: z.string().max(64).nullable().default(null),
  emailId: z.string().max(64).nullable().default(null),
  messagingApp: z.enum(messagingApps).nullable().default(null),
  /** false = sin santo automático para este contacto */
  autoSaint: z.boolean().default(true),
  /** Ajustes de cada fecha (birthday · saint · date:<id>): si lleva regalo, su emoji en el calendario y si se avisa a las 9:00 para felicitar */
  events: z.record(z.string().max(80), z.object({ gift: z.boolean().optional(), emoji: z.string().max(16).optional(), felicitar: z.boolean().optional() })).prefault({}),
});
export type ContactPrefs = z.infer<typeof contactPrefsSchema>;

// ---------- Copias de seguridad ----------

export const backupDestTypes = ["local", "nfs", "smb", "drive"] as const;
export type BackupDestType = (typeof backupDestTypes)[number];
export const backupDestLabels: Record<BackupDestType, string> = {
  local: "Carpeta local (en el servidor de Agendario)",
  nfs: "NFS (NAS o servidor de archivos)",
  smb: "SMB / Samba (Windows, NAS)",
  drive: "Google Drive",
};
/** Destinos que se autorizan con el botón «Conectar» (código de dispositivo) */
export const oauthDestTypes: BackupDestType[] = ["drive"];
/** Destinos en los que hay que indicar la carpeta obligatoriamente */
export const folderRequiredTypes: BackupDestType[] = ["drive"];

export const backupDestSchema = z.object({
  type: z.enum(backupDestTypes).catch("local").default("local"),
  /** Carpeta dentro del destino */
  path: z.string().max(500).default(""),
  host: z.string().max(255).default(""),
  /** SMB: recurso compartido · NFS: ruta exportada */
  share: z.string().max(255).default(""),
  user: z.string().max(255).default(""),
  domain: z.string().max(255).default(""),
  /** NFS: usuario y grupo numéricos con los que se escribe */
  uid: z.number().int().min(0).max(4294967294).default(0),
  gid: z.number().int().min(0).max(4294967294).default(0),
  /** Al guardar o probar: nueva contraseña (vacía = conservar la actual) */
  password: z.string().max(500).optional(),
  hasPassword: z.boolean().optional(),
  /** OAuth: si ya está conectado (el token nunca sale del servidor) */
  connected: z.boolean().optional(),
  account: z.string().max(255).optional(),
});
export type BackupDest = z.infer<typeof backupDestSchema>;

export const backupConfigSchema = z.object({
  enabled: z.boolean().default(false),
  frequency: z.enum(["daily", "weekly", "monthly"]).default("daily"),
  hour: z.number().int().min(0).max(23).default(3),
  minute: z.number().int().min(0).max(59).default(30),
  /** 1 = lunes … 7 = domingo */
  weekday: z.number().int().min(1).max(7).default(1),
  monthDay: z.number().int().min(1).max(28).default(1),
  /** Número de copias que se conservan (las más recientes) */
  keepCount: z.number().int().min(1).max(1000).default(7),
  dest: backupDestSchema.prefault({}),
  /** Al guardar: nueva contraseña de cifrado (vacía = conservar) */
  encryptionPassword: z.string().min(8).max(500).optional(),
  hasEncryptionPassword: z.boolean().optional(),
});
export type BackupConfig = z.infer<typeof backupConfigSchema>;

/** Estado de la conexión con Google Drive (código de dispositivo) */
export interface OAuthStart {
  userCode: string;
  verificationUrl: string;
  expiresIn: number;
}
export interface OAuthStatus {
  state: "idle" | "pending" | "ok" | "error";
  message?: string;
}

export interface BackupRun {
  id: string;
  trigger: string;
  status: "running" | "ok" | "error";
  destination: string;
  file: string;
  sizeBytes: number | null;
  error: string;
  startedAt: string;
  finishedAt: string | null;
}

export interface BackupStatus {
  config: BackupConfig;
  nextRun: string | null;
  runs: BackupRun[];
  rclone: boolean;
  /** ¿Están registradas las apps de Google y Microsoft en esta instalación? */
  oauth: { drive: boolean };
  /** Nube con la que hay autorización ahora mismo */
  connected: { type: "drive"; account?: string } | null;
}

export interface BackupFile {
  name: string;
  size: number;
  modTime: string;
}

// ---------- Sincronización (CardDAV: Fastmail…) ----------

export const syncProviders = ["fastmail", "carddav"] as const;
export type SyncProvider = (typeof syncProviders)[number];
export const syncProviderLabels: Record<SyncProvider, string> = { fastmail: "Fastmail", carddav: "Otro servidor CardDAV" };
export const syncIntervals = [0, 5, 15, 30, 60, 180, 720] as const;

/** Datos para conectar (buscar libretas). */
export const syncConnectSchema = z.object({
  provider: z.enum(syncProviders),
  serverUrl: z.string().trim().max(500).default(""),
  username: z.string().trim().min(1, "Falta el usuario").max(300),
  /** Vacía al editar = se mantiene la guardada */
  password: z.string().max(300).default(""),
  accountId: z.string().uuid().optional(),
});

export const syncAccountInputSchema = syncConnectSchema.extend({
  name: z.string().trim().min(1).max(100),
  addressBookUrl: z.string().url(),
  addressBookName: z.string().max(200).default(""),
  tagIds: z.array(z.string().uuid()).min(1, "Elige al menos una etiqueta"),
  newTagId: z.string().uuid().nullable().default(null),
  intervalMin: z.number().int().min(0).max(1440).default(15),
  enabled: z.boolean().default(true),
});
export type SyncAccountInput = z.infer<typeof syncAccountInputSchema>;

export interface SyncSummary {
  uploaded: number;
  downloaded: number;
  created: number;
  updatedLocal: number;
  deletedRemote: number;
  deletedLocal: number;
  paired: number;
  conflicts: number;
  errors: number;
}

export interface SyncAccount {
  id: string;
  provider: SyncProvider;
  name: string;
  serverUrl: string;
  username: string;
  hasPassword: boolean;
  addressBookUrl: string;
  addressBookName: string;
  tagIds: string[];
  newTagId: string | null;
  intervalMin: number;
  enabled: boolean;
  initialized: boolean;
  running: boolean;
  lastSyncAt: string | null;
  /** ok · error · running · blocked:mass_remote · blocked:mass_local */
  lastStatus: string;
  lastError: string;
  lastSummary: SyncSummary | null;
  linkedCount: number;
}

export interface SyncPreview {
  remoteCount: number;
  localCount: number;
  pairs: { localId: string; localName: string; remoteName: string; addsTag: boolean }[];
  toUpload: string[];
  toDownload: string[];
}

export interface SyncLogEntry {
  id: string;
  runId: string;
  action: string;
  contactId: string | null;
  contactName: string;
  detail: string;
  at: string;
  /** Conflictos: se guardaron las dos versiones y se pueden revisar */
  hasVersions?: boolean;
}

/** Los datos de un contacto tal como estaban en cada sitio al chocar los cambios. */
export interface ConflictSide {
  displayName: string;
  givenName: string;
  familyName: string;
  nickname: string;
  organization: string;
  jobTitle: string;
  birthday: string | null;
  notes: string;
  phones: { label: string; value: string }[];
  emails: { label: string; value: string }[];
  addresses: Address[];
  urls: { label: string; value: string }[];
}
export interface SyncConflictVersions {
  id: string;
  contactId: string | null;
  contactName: string;
  at: string;
  service: string;
  /** La que se aplicó sola (la más reciente) */
  winner: "local" | "remote";
  local: ConflictSide;
  remote: ConflictSide;
  /** Si ya se eligió una a mano */
  kept: "local" | "remote" | null;
}


// ---------- Mis deseos y listas para regalarme (1.6.0) ----------

/** Un deseo de la lista personal (lo que me gustaría que me regalaran). */
export const wishInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  url: z.string().url().max(2000).nullable().default(null),
  /** Nota para los invitados (la ven en la lista) */
  notes: z.string().max(1000).default(""),
  /** Nota para mí (solo la ve el dueño) */
  privateNotes: z.string().max(2000).default(""),
  priceCents: z.number().int().nonnegative().max(100_000_000).nullable().default(null),
});
export const wishPatchSchema = patchOf(wishInputSchema);
export type WishInput = z.infer<typeof wishInputSchema>;

export interface Wish {
  id: string;
  title: string;
  url: string | null;
  notes: string;
  privateNotes: string;
  priceCents: number | null;
  imageKey: string | null;
  createdAt: string;
  /** Listas activas en las que está */
  lists: { id: string; title: string; emoji: string }[];
}

export const wishListKinds = ["occasion", "open"] as const;
export type WishListKind = (typeof wishListKinds)[number];

export const wishListInputSchema = z.object({
  kind: z.enum(wishListKinds).default("occasion"),
  title: z.string().trim().min(1).max(80),
  emoji: z.string().max(16).default("🎁"),
  /** Fecha de la ocasión (obligatoria en las ocasiones; la lista abierta no tiene) */
  eventDate: z.string().date().nullable().default(null),
  /** Revelar después de la fecha quién regaló cada cosa (pasa a Recibidos) */
  reveal: z.boolean().default(true),
  /** Lista con todos mis deseos (también los que añada después) */
  includeAll: z.boolean().default(false),
  wishIds: z.array(z.string().uuid()).max(300).default([]),
});
export const wishListPatchSchema = patchOf(wishListInputSchema.omit({ kind: true }));
export type WishListInput = z.infer<typeof wishListInputSchema>;

export type WishListStatus = "active" | "revealed" | "archived";

export interface WishListSummary {
  id: string;
  kind: WishListKind;
  title: string;
  emoji: string;
  eventDate: string | null;
  reveal: boolean;
  includeAll: boolean;
  status: WishListStatus;
  wishCount: number;
  guestCount: number;
  /** Sugerencias de invitados pendientes («¿Falta alguien?») */
  suggestionCount: number;
  /** Regalos revelados pendientes de ver */
  revealedCount: number;
}

export interface WishGuest {
  id: string;
  name: string;
  contact: { id: string; displayName: string; hasPhoto: boolean; updatedAt: string } | null;
  sentAt: string | null;
  openedAt: string | null;
}

export interface WishSuggestion {
  id: string;
  fromName: string;
  name: string;
  note: string;
  createdAt: string;
}

/** Un regalo revelado (después de la fecha, o al revelar una lista abierta). */
export interface WishRevealed {
  claimId: string;
  title: string;
  giftId: string | null;
  imageKey: string | null;
  people: { name: string; contactId: string | null }[];
  /** Nombres sin contacto que aún no has resuelto (enlazar, crear contacto o dejar así) */
  looseNames: string[];
}

export interface WishListDetail extends WishListSummary {
  wishIds: string[];
  guests: WishGuest[];
  suggestions: WishSuggestion[];
  revealed: WishRevealed[];
  /** Dirección pública para los enlaces (vacía = sin configurar: no se pueden mandar enlaces) */
  publicUrl: string;
}

export const wishGuestInputSchema = z.object({
  contactId: z.string().uuid().nullable().default(null),
  /** Nombre que verán los demás invitados (por defecto, el nombre de pila del contacto) */
  name: z.string().trim().min(1).max(60).optional(),
});
export const wishGuestPatchSchema = z.object({ name: z.string().trim().min(1).max(60) });

/** Dirección pública de las listas (Ajustes, solo admin) */
export const wishPublicUrlSchema = z.object({
  url: z.string().trim().max(200).refine((v) => v === "" || /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(v), "Pon solo la dirección, con https:// (p. ej. https://regalos.midominio.es)"),
});

// --- Página pública del invitado (sin cuenta) ---

export const wishClaimKinds = ["solo", "group"] as const;
export const wishClaimInputSchema = z.object({
  wishId: z.string().uuid(),
  kind: z.enum(wishClaimKinds).default("solo"),
  guestIds: z.array(z.string().uuid()).max(30).default([]),
  freeNames: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
});
export const wishClaimPatchSchema = z.object({
  guestIds: z.array(z.string().uuid()).max(30),
  freeNames: z.array(z.string().trim().min(1).max(40)).max(10),
});
export const wishSuggestionInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  note: z.string().trim().max(300).default(""),
});

export interface PublicWishPerson {
  guestId: string | null;
  name: string;
  status: "accepted" | "pending";
  me: boolean;
}

export interface PublicWishItem {
  id: string;
  title: string;
  url: string | null;
  notes: string;
  priceCents: number | null;
  hasImage: boolean;
  /** Elegido en otra lista del mismo dueño (sin nombres) */
  takenElsewhere: boolean;
  claim: null | {
    id: string;
    kind: "solo" | "group";
    createdByMe: boolean;
    people: PublicWishPerson[];
  };
}

export interface PublicWishState {
  list: { title: string; emoji: string; eventDate: string | null; kind: WishListKind; ownerName: string };
  me: { id: string; name: string };
  guests: { id: string; name: string; busy: string[] }[];
  items: PublicWishItem[];
}

/** Listas de otros abiertas desde la app («Añadir a mi Agendario») */
export const remoteWishListSchema = z.object({
  url: z.string().url().max(400),
  contactId: z.string().uuid().nullable(),
  title: z.string().max(120).default(""),
});
export type RemoteWishList = z.infer<typeof remoteWishListSchema>;

// ---------- Gustos (para acertar con los regalos; personales de cada usuario) ----------

export const tastesSchema = z.object({
  likes: z.string().max(5000).default(""),
  dislikes: z.string().max(5000).default(""),
  notes: z.string().max(5000).default(""),
  /** 3.4 · opcionales para que las apps anteriores, que no los envían, no los borren */
  color: z.string().max(100).optional(),
  sizes: z.array(z.object({ what: z.string().max(60), size: z.string().max(30) })).max(30).optional(),
});
export type TasteSize = { what: string; size: string };
export interface Tastes { likes: string; dislikes: string; notes: string; color: string; sizes: TasteSize[] }
export const emptyTastes: Tastes = { likes: "", dislikes: "", notes: "", color: "", sizes: [] };
export const tasteSizeSuggestions = ["Zapatos", "Pantalones", "Camisetas", "Camisas"];

// ---------- Compartir un contacto eligiendo los datos ----------

export const shareRequestSchema = z.object({ keys: z.array(z.string().max(80)).min(1).max(300) });

export interface ShareOption {
  /** Clave del dato: «name», «phone:<id>»… */
  key: string;
  label: string;
  value: string;
}
export interface ShareGroup {
  id: "basic" | "reach" | "other" | "private";
  title: string;
  options: ShareOption[];
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** «1980-03-12» → «12 de marzo de 1980» · «--03-12» → «12 de marzo» */
export function longDate(d: string) {
  const m = /^(?:(\d{4})-|--)(\d{2})-(\d{2})/.exec(d);
  if (!m) return d;
  return `${Number(m[3])} de ${MONTHS[Number(m[2]) - 1] ?? m[2]}${m[1] ? ` de ${m[1]}` : ""}`;
}

export const oneLineAddress = (a: Address) =>
  [a.street, [a.postalCode, a.city].filter(Boolean).join(" "), a.region !== a.city ? a.region : "", a.country].filter(Boolean).join(", ");

function giftsText(c: ContactDetail) {
  const lines: string[] = [];
  const price = (n: number | null | undefined) => (typeof n === "number" ? ` (${(n / 100).toFixed(2).replace(".", ",")} €)` : "");
  const states: [GiftStatus, string][] = [["idea", "Ideas"], ["bought", "Comprados"], ["given", "Regalados"]];
  for (const [st, title] of states) {
    const list = c.giftIdeas.filter((g) => (g.status ?? (g.given ? "given" : "idea")) === st);
    if (list.length) lines.push(`${title}:`, ...list.map((g) => `· ${g.title}${price(g.priceCents)}${g.url ? ` ${g.url}` : ""}`));
  }
  if (c.giftsReceived.length)
    lines.push("Recibidos:", ...c.giftsReceived.map((g) => `· ${g.description}${g.receivedAt ? ` (${longDate(g.receivedAt)})` : ""}`));
  return lines.join("\n");
}

function tastesText(t: Tastes | undefined) {
  if (!t) return "";
  const sizes = (t.sizes ?? []).filter((x) => x.size.trim()).map((x) => `${x.what.trim() || "Talla"} ${x.size.trim()}`).join(" · ");
  return [t.likes.trim() && `Le gusta: ${t.likes.trim()}`, t.dislikes.trim() && `No le gusta: ${t.dislikes.trim()}`, t.color?.trim() && `Color favorito: ${t.color.trim()}`, sizes && `Tallas: ${sizes}`, t.notes.trim() && t.notes.trim()]
    .filter(Boolean)
    .join("\n");
}

/** Todo lo que se puede compartir de una ficha, por bloques. */
export function shareGroups(c: ContactDetail): ShareGroup[] {
  const opt = (key: string, label: string, value: string | null | undefined): ShareOption[] => (value?.trim() ? [{ key, label, value: value.trim() }] : []);
  const items = <T extends { id?: string; label: string }>(prefix: string, list: T[], fallback: string, text: (x: T) => string) =>
    list.flatMap((x, i) => opt(`${prefix}:${x.id ?? i}`, x.label || fallback, text(x)));
  const interactions = c.interactions
    .filter((i) => i.notes.trim())
    .map((i) => `· ${longDate(i.occurredAt.slice(0, 10))} — ${interactionKindLabels[i.kind]}: ${i.notes.trim()}`)
    .join("\n");
  const groups: ShareGroup[] = [
    {
      id: "basic",
      title: "Datos básicos",
      options: [
        ...opt("name", "Nombre", c.displayName),
        // La portada acompaña a la foto: va en la ficha en PDF (la tarjeta .vcf no tiene portada)
        ...(c.hasPhoto || c.hasCover
          ? [{ key: "photo", label: c.hasPhoto && c.hasCover ? "Foto y portada" : c.hasPhoto ? "Foto" : "Portada", value: !c.hasCover ? "En el PDF y en la tarjeta" : c.hasPhoto ? "En el PDF; en la tarjeta solo la foto" : "En el PDF" }]
          : []),
        ...opt("nickname", "Apodo", c.nickname),
        ...opt("organization", "Empresa", c.organization),
        ...opt("jobTitle", "Cargo", c.jobTitle),
      ],
    },
    {
      id: "reach",
      title: "Teléfonos y correos",
      options: [...items("phone", c.phones, "Teléfono", (x) => x.value), ...items("email", c.emails, "Correo", (x) => x.value)],
    },
    {
      id: "other",
      title: "Otros",
      options: [
        ...items("address", c.addresses, "Dirección", oneLineAddress),
        ...items("url", c.urls, "Web", (x) => x.value),
        ...opt("birthday", "Cumpleaños", c.birthday ? longDate(c.birthday) : ""),
        ...c.importantDates.flatMap((d) => opt(`date:${d.id}`, d.label || dateTypeLabels[d.type], longDate(d.date))),
      ],
    },
    {
      id: "private",
      title: "Privado · solo si lo marcas",
      options: [
        ...opt("notes", "Notas", c.notes),
        ...opt("interactions", "Llamadas y apuntes", interactions),
        ...opt("gifts", "Regalos", giftsText(c)),
        ...opt("tastes", "Gustos", tastesText(c.tastes)),
      ],
    },
  ];
  return groups.filter((g) => g.options.length);
}

/** Lo marcado de entrada: nombre, teléfonos y correos. */
export const defaultShareKeys = (c: ContactDetail) =>
  shareGroups(c).flatMap((g) => g.options.map((o) => o.key)).filter((k) => k === "name" || k.startsWith("phone:") || k.startsWith("email:"));

/** El contacto como texto (para WhatsApp, copiar o el cuerpo de un correo). */
export function shareText(c: ContactDetail, keys: Iterable<string>) {
  const set = new Set(keys);
  const out: string[] = [];
  if (set.has("name")) out.push(c.displayName);
  for (const g of shareGroups(c)) {
    const lines = g.options
      .filter((o) => set.has(o.key) && o.key !== "name" && o.key !== "photo")
      .map((o) => (o.value.includes("\n") ? `${o.label}:\n${o.value}` : `${o.label}: ${o.value}`));
    if (lines.length) out.push(...(out.length ? [""] : []), ...lines);
  }
  return out.join("\n").trim();
}

// ---------- Compartir desde otras apps (2.3.1): Google Maps y perfiles de redes sociales ----------

/** Primer enlace de un texto compartido («Mira esto https://…»). */
export function firstUrlIn(s: string | null | undefined): string | null {
  return s?.match(/https?:\/\/[^\s<>"']+/i)?.[0].replace(/[).,;]+$/, "") ?? null;
}

export const socialNetworks = ["instagram", "facebook", "linkedin", "x", "tiktok"] as const;
export type SocialNetwork = (typeof socialNetworks)[number];
/** Etiqueta con la que se guarda la web del contacto */
export const socialLabels: Record<SocialNetwork, string> = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn", x: "X", tiktok: "TikTok" };

export interface SocialLink {
  network: SocialNetwork;
  /** Enlace limpio y en forma canónica (sin códigos de seguimiento) */
  url: string;
  /** Nombre de usuario (vacío si el enlace no es de un perfil) */
  username: string;
  /** ¿Es el enlace de un perfil? (los reels, publicaciones, etc. no lo son) */
  isProfile: boolean;
  /** Enlace corto que hay que seguir para saber a dónde lleva (vm.tiktok.com, fb.me…) */
  needsResolve?: boolean;
}

const hostIs = (host: string, ...names: string[]) => names.some((n) => host === n || host.endsWith(`.${n}`));

/**
 * Reconoce un enlace de Instagram, Facebook, LinkedIn, X o TikTok y lo deja limpio: sin lo que va detrás de «?» y «#»
 * (códigos de seguimiento: igsh, utm_*, fbclid, s, t, si, trk…), salvo lo que identifica el perfil (facebook.com/profile.php?id=…).
 */
export function socialLink(raw: string | null | undefined): SocialLink | null {
  let u: URL;
  try { u = new URL((raw ?? "").trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile|web|mbasic)\./, "");
  const seg = u.pathname.split("/").filter(Boolean).map((x) => decodeURIComponent(x));
  const first = (seg[0] ?? "").toLowerCase();

  if (hostIs(host, "instagram.com", "instagr.am")) {
    const parts = first === "_u" ? seg.slice(1) : seg;
    const user = parts[0] ?? "";
    const notProfile = !user || ["p", "reel", "reels", "tv", "stories", "explore", "accounts", "s", "direct", "share", "about", "web"].includes(user.toLowerCase()) || parts.length > 1 && !["tagged", "reels"].includes((parts[1] ?? "").toLowerCase());
    const clean = `https://www.instagram.com/${notProfile ? seg.join("/") : user}${notProfile ? "" : "/"}`;
    return { network: "instagram", url: notProfile ? `https://www.instagram.com/${seg.join("/")}${seg.length ? "/" : ""}` : clean, username: notProfile ? "" : user, isProfile: !notProfile };
  }
  if (hostIs(host, "facebook.com", "fb.com", "fb.me", "fb.watch")) {
    if (hostIs(host, "fb.me", "fb.watch") || first === "share") return { network: "facebook", url: u.origin + u.pathname, username: "", isProfile: false, needsResolve: true };
    if (first === "profile.php") {
      const id = u.searchParams.get("id") ?? "";
      return id ? { network: "facebook", url: `https://www.facebook.com/profile.php?id=${encodeURIComponent(id)}`, username: id, isProfile: true } : { network: "facebook", url: "https://www.facebook.com/", username: "", isProfile: false };
    }
    const notProfile = !first || ["sharer", "sharer.php", "watch", "groups", "events", "photo", "photo.php", "photos", "posts", "reel", "reels", "story.php", "permalink.php", "marketplace", "hashtag", "stories", "login", "dialog", "plugins", "l.php"].includes(first) || seg[1]?.toLowerCase() === "posts" || seg[1]?.toLowerCase() === "videos";
    if (notProfile) return { network: "facebook", url: `https://www.facebook.com/${seg.join("/")}`, username: "", isProfile: false };
    const keep = first === "people" ? seg.slice(0, 3) : first === "pages" ? seg.slice(0, 3) : seg.slice(0, 1);
    return { network: "facebook", url: `https://www.facebook.com/${keep.join("/")}${first === "people" || first === "pages" ? "/" : ""}`, username: keep[first === "people" || first === "pages" ? 1 : 0] ?? "", isProfile: true };
  }
  if (hostIs(host, "linkedin.com", "lnkd.in")) {
    if (host === "lnkd.in") return { network: "linkedin", url: u.origin + u.pathname, username: "", isProfile: false, needsResolve: true };
    if ((first === "in" || first === "company" || first === "school") && seg[1]) return { network: "linkedin", url: `https://www.linkedin.com/${first}/${seg[1]}/`, username: seg[1], isProfile: true };
    return { network: "linkedin", url: `https://www.linkedin.com/${seg.join("/")}`, username: "", isProfile: false };
  }
  if (hostIs(host, "x.com", "twitter.com", "t.co")) {
    if (host === "t.co") return { network: "x", url: u.origin + u.pathname, username: "", isProfile: false, needsResolve: true };
    const notProfile = !first || ["i", "home", "search", "explore", "hashtag", "share", "intent", "settings", "notifications", "messages", "compose", "login", "tos", "privacy"].includes(first) || seg[1]?.toLowerCase() === "status";
    return notProfile ? { network: "x", url: `https://x.com/${seg.join("/")}`, username: "", isProfile: false } : { network: "x", url: `https://x.com/${seg[0]}`, username: seg[0]!, isProfile: true };
  }
  if (hostIs(host, "tiktok.com")) {
    if (host === "vm.tiktok.com" || host === "vt.tiktok.com" || first === "t") return { network: "tiktok", url: u.origin + u.pathname, username: "", isProfile: false, needsResolve: true };
    if (first.startsWith("@")) {
      const user = seg[0]!.slice(1);
      return seg.length === 1 ? { network: "tiktok", url: `https://www.tiktok.com/@${user}`, username: user, isProfile: true } : { network: "tiktok", url: `https://www.tiktok.com/${seg.join("/")}`, username: "", isProfile: false };
    }
    return { network: "tiktok", url: `https://www.tiktok.com/${seg.join("/")}`, username: "", isProfile: false };
  }
  return null;
}

/** Cualquier otro enlace web, sin lo que va detrás de «?» que parezca seguimiento (utm_*, fbclid, gclid, igsh…). */
export function stripTracking(raw: string): string {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|igsh|igshid|mc_|ref$|si$|feature$)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return raw; }
}

export function isGoogleMapsHost(host: string) {
  const h = host.toLowerCase().replace(/^www\./, "");
  return h === "maps.app.goo.gl" || h === "goo.gl" || h === "maps.google.com" || /^(?:maps\.)?google\.[a-z.]{2,6}$/.test(h) || h === "g.co" || h === "share.google";
}
/** ¿Es un enlace (o un texto con un enlace) de Google Maps? */
export function isGoogleMapsLink(text: string | null | undefined): boolean {
  const url = firstUrlIn(text);
  if (!url) return false;
  try {
    const u = new URL(url);
    const h = u.hostname.toLowerCase().replace(/^www\./, "");
    if (h === "maps.app.goo.gl" || h === "maps.google.com") return true;
    if (h === "goo.gl") return u.pathname.startsWith("/maps");
    return isGoogleMapsHost(h) && (u.pathname.startsWith("/maps") || h === "g.co" || h === "share.google");
  } catch { return false; }
}

export interface MapsInfo { name: string; lat: number | null; lon: number | null; query: string }
/** Saca nombre y coordenadas del enlace largo de Google Maps (el corto hay que seguirlo antes). */
export function parseGoogleMapsUrl(raw: string): MapsInfo {
  let name = "";
  let lat: number | null = null;
  let lon: number | null = null;
  let query = "";
  try {
    const u = new URL(raw);
    const path = decodeURIComponent(u.pathname.replace(/\+/g, " "));
    const place = /\/maps\/place\/([^/@]+)/.exec(path);
    if (place) name = place[1]!.replace(/\s+/g, " ").trim();
    const data = raw;
    const d = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(data);
    const at = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(path);
    const q = u.searchParams.get("q") ?? u.searchParams.get("query") ?? u.searchParams.get("destination") ?? "";
    const ll = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(q) ?? /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(u.searchParams.get("ll") ?? "");
    const m = d ?? ll ?? at;
    if (m) { lat = Number(m[1]); lon = Number(m[2]); }
    if (q && !/^\s*-?\d+(?:\.\d+)?\s*,/.test(q)) query = q.trim();
    if (!name && query) name = query;
  } catch { /* enlace no válido */ }
  if (lat != null && (lat < -90 || lat > 90)) lat = null;
  if (lon != null && (lon < -180 || lon > 180)) lon = null;
  if (lat == null || lon == null) { lat = null; lon = null; }
  return { name, lat, lon, query };
}

/** ¿Qué es lo compartido? */
export function classifyShare(text: string | null | undefined, title?: string | null): "maps" | "social" | "other" {
  const t = [text, title].filter(Boolean).join(" ");
  if (isGoogleMapsLink(t)) return "maps";
  const url = firstUrlIn(t);
  if (url && socialLink(url)) return "social";
  return "other";
}

// ---------- Espacio en disco (2.3.1) ----------
export interface StorageItem { key: string; label: string; bytes: number }
export interface StorageStatus {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  freePct: number;
  /** Límite del aviso: porcentaje de espacio libre por debajo del cual salta la alerta */
  alertPct: number;
  alert: boolean;
  alertSince: string | null;
  items: StorageItem[];
  checkedAt: string;
}

// ---------- Proyectos (2.5.0) ----------

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, "Pon un nombre").max(120),
  description: z.string().max(2000).default(""),
  /** Color (los de las etiquetas) y emoji para reconocerlo de un vistazo */
  color: z.enum(tagColors).nullable().default(null),
  emoji: z.string().max(16).nullable().default(null),
  /** Participantes (solo al crear) */
  contactIds: z.array(z.string().uuid()).max(100).default([]),
});
export const projectPatchSchema = z.object({
  name: z.string().trim().min(1, "Pon un nombre").max(120).optional(),
  description: z.string().max(2000).optional(),
  closed: z.boolean().optional(),
  color: z.enum(tagColors).nullable().optional(),
  emoji: z.string().max(16).nullable().optional(),
});
export type ProjectInput = z.infer<typeof projectInputSchema>;
export const projectNoteInputSchema = z.object({
  text: z.string().trim().min(1, "Escribe la nota").max(20000),
  occurredAt: z.string().datetime({ offset: true }),
});
export type ProjectNoteInput = z.infer<typeof projectNoteInputSchema>;

export interface ProjectPerson {
  id: string;
  displayName: string;
  hasPhoto: boolean;
  updatedAt: string;
}
export interface Project {
  id: string;
  name: string;
  description: string;
  color: TagColor | null;
  emoji: string | null;
  closedAt: string | null;
  createdAt: string;
  participants: ProjectPerson[];
  /** Anotaciones de la bitácora (citas, llamadas, apuntes y notas sueltas) */
  entries: number;
  /** Fecha de lo último que ha pasado (nulo si aún no hay nada) */
  lastAt: string | null;
  /** Avisos sin hacer */
  pending: number;
}
export interface ProjectNote extends ProjectNoteInput {
  id: string;
  createdAt: string;
}
export interface ProjectDetail extends Project {
  notes: ProjectNote[];
  interactions: RecentNote[];
  appointments: Appointment[];
  reminders: Reminder[];
}

/** «Traer de Agendario Lite»: lo que hay en la copia, antes de importarla. */
export interface LiteImportSummary extends LiteImportResult {
  createdAt: string;
  /** De dónde viene: copia de la Lite o fichero de «Exportar mis datos» (2.10.0) */
  source?: "lite" | "datos";
  /** Contactos de la copia que ya se trajeron antes */
  alreadyHere: number;
}
/** Lo que se ha añadido. */
export interface LiteImportResult {
  contacts: number;
  tags: number;
  gifts: number;
  appointments: number;
  notes: number;
  reminders: number;
  events: number;
  projects: number;
}

// ---------- Sincronizar todo ahora (2.7.0) ----------

/** Resultado de una vía en «Sincronizar todo ahora». */
export interface SyncAllResult {
  channel: "contacts" | "gmail" | "calendar" | "todoist";
  name: string;
  ok: boolean;
  /** Qué ha pasado (o el motivo del fallo) */
  detail: string;
}
export * from "./citaTexto";
