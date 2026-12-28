import { sql } from "drizzle-orm";
import { smallint,
  type AnyPgColumn,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  dateTypes,
  occasions,
  relationshipTypes,
  tagColors,
  type Address,
  type LabeledValue,
} from "@agendario/shared";

export const occasionEnum = pgEnum("occasion", occasions);
export const dateTypeEnum = pgEnum("date_type", dateTypes);
export const tagColorEnum = pgEnum("tag_color", tagColors);
export const relationshipTypeEnum = pgEnum("relationship_type", relationshipTypes);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

// ---------- Usuarios y sesiones ----------

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    isAdmin: boolean("is_admin").notNull().default(false),
    /** Desactivado por el administrador: no puede entrar (sus contactos se conservan) */
    disabled: boolean("disabled").notNull().default(false),
    /** Contraseña provisional puesta por el administrador: se le pide cambiarla */
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    /** Foto de perfil propia (clave en photos/) */
    photoKey: text("photo_key"),
    /** Contacto que es «mi ficha»: si no hay foto propia, se usa la suya */
    meContactId: uuid("me_contact_id"),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_idx").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable("sessions", {
  // Se guarda el hash SHA-256 del token, nunca el token en claro.
  id: text("id").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Hash del token de imágenes de la app (solo permite leer fotos y descargas) */
  mediaId: text("media_id"),
}, (t) => [index("sessions_media_idx").on(t.mediaId), index("sessions_user_idx").on(t.userId)]);

/** Contraseñas de aplicación (DAVx⁵, Outlook…): solo valen para CardDAV, se pueden revocar una a una. */
export const appPasswords = pgTable(
  "app_passwords",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Hash argon2 de la contraseña (nunca se guarda en claro) */
    hash: text("hash").notNull(),
    /** Primeros caracteres, para reconocerla en la lista */
    hint: text("hint").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("app_passwords_user_idx").on(t.userId)],
);

// ---------- Contactos (cada uno es de su dueño) ----------

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado. Con el espacio cerrado el servidor no lo entrega ni lo sincroniza. */
    privateLevel: smallint("private_level").notNull().default(0),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    givenName: text("given_name").notNull().default(""),
    familyName: text("family_name").notNull().default(""),
    displayName: text("display_name").notNull(),
    nickname: text("nickname").notNull().default(""),
    organization: text("organization").notNull().default(""),
    // Opcional: la empresa enlazada a otro contacto de la agenda
    organizationContactId: uuid("organization_contact_id").references((): AnyPgColumn => contacts.id, { onDelete: "set null" }),
    jobTitle: text("job_title").notNull().default(""),
    birthday: text("birthday"), // YYYY-MM-DD o --MM-DD
    emails: jsonb("emails").$type<LabeledValue[]>().notNull().default([]),
    phones: jsonb("phones").$type<LabeledValue[]>().notNull().default([]),
    urls: jsonb("urls").$type<LabeledValue[]>().notNull().default([]),
    addresses: jsonb("addresses").$type<Address[]>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    photoKey: text("photo_key"), // nombre del fichero en /data/photos
    /** Portada (imagen apaisada tras la cabecera de la ficha). Solo en Agendario: no hay campo estándar. */
    coverKey: text("cover_key"),
    /** Nombre que el servidor CardDAV envía al móvil (lo que ve WhatsApp): full · nickname · display */
    mobileName: text("mobile_name").default("full"), // admite nulo (= full): copias de la 1.0 no lo traen
    // UID del vCard de origen (importación). Sirve para detectar duplicados al reimportar.
    vcardUid: text("vcard_uid"),
    // UIDs de los contactos fusionados en este (para no recrearlos al reimportar).
    mergedUids: jsonb("merged_uids").$type<string[]>().notNull().default([]),
    // Para la futura sincronización: se incrementa con cada cambio (ETag de CardDAV).
    revision: integer("revision").notNull().default(1),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("contacts_owner_idx").on(t.ownerId),
    index("contacts_name_idx").on(sql`lower(${t.displayName})`),
    index("contacts_owner_uid_idx").on(t.ownerId, t.vcardUid),
  ],
);

export const importantDates = pgTable("important_dates", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado. */
  privateLevel: smallint("private_level").notNull().default(0),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  type: dateTypeEnum("type").notNull().default("other"),
  date: text("date").notNull(), // YYYY-MM-DD o --MM-DD
  remindDaysBefore: integer("remind_days_before").notNull().default(7),
});

/** Efemérides: fechas personales del usuario sin contacto (coche nuevo, un ascenso…). */
export const personalEvents = pgTable(
  "personal_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    date: text("date").notNull(), // YYYY-MM-DD o --MM-DD
    emoji: text("emoji"),
    /** Se recuerda cada año (aniversario) además de quedar como recuerdo */
    yearly: boolean("yearly").notNull().default(true),
    description: text("description"),
    /** Comentario personal extenso */
    comment: text("comment"),
    /** Enlace a una web (3.6.0) */
    url: text("url"),
    photoKey: text("photo_key"),
    /** Contactos relacionados con la efeméride (quien estuvo, a quien se lo debes…) */
    contactIds: jsonb("contact_ids").$type<string[]>().default([]), // admite nulo: copias de la 0.18 no lo traen
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("personal_events_user_idx").on(t.userId)],
);

export const relationships = pgTable(
  "relationships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    relatedContactId: uuid("related_contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    type: relationshipTypeEnum("type").notNull(),
  },
  (t) => [index("relationships_contact_idx").on(t.contactId)],
);

// ---------- Datos personales de cada usuario sobre un contacto ----------
// Nunca se comparten, aunque el contacto sí lo esté.

export const giftIdeas = pgTable(
  "gift_ideas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado. Con el espacio cerrado el servidor no lo entrega ni lo sincroniza. */
    privateLevel: smallint("private_level").notNull().default(0),
    /** Nulo = idea sin asignar a nadie (solo en estado «idea») */
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url"),
    notes: text("notes").notNull().default(""),
    priceCents: integer("price_cents"),
    given: boolean("given").notNull().default(false),
    givenAt: date("given_at"),
    occasion: occasionEnum("occasion"),
    /** idea · bought · given */
    status: text("status").notNull().default("idea"),
    /** Evento para el que es (birthday · saint · date:<id> · custom) */
    eventKey: text("event_key"),
    eventLabel: text("event_label").notNull().default(""),
    /** Fecha del evento (givenAt es la del regalo: al regalar puede ser otro día). Nulo = la de givenAt */
    eventDate: date("event_date"),
    /** Miniatura (clave en photos/): de la web del enlace o subida a mano */
    imageKey: text("image_key"),
    /** Valoración al regalarlo: 0–10 medias estrellas (5 estrellas con medias). Nulo = sin valorar */
    rating: smallint("rating"),
    /** Anotación al regalarlo (cómo fue, si gustó…) */
    givenNote: text("given_note").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("gift_ideas_contact_user_idx").on(t.contactId, t.userId)],
);

export const giftsReceived = pgTable(
  "gifts_received",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Primer contacto que lo regaló (compatibilidad); la lista completa está en gift_received_contacts */
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    receivedAt: date("received_at"),
    occasion: occasionEnum("occasion"),
    notes: text("notes").notNull().default(""),
    /** Valoración: 0–10 medias estrellas. Nulo = sin valorar */
    rating: smallint("rating"),
    /** Foto del regalo (clave en photos/) */
    imageKey: text("image_key"),
    /** Personas que solo son un nombre (sin contacto), p. ej. desde una lista de deseos */
    fromNames: jsonb("from_names").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("gifts_received_contact_user_idx").on(t.contactId, t.userId)],
);

/** Quién hizo cada regalo recibido (uno o varios contactos). Al quedarse sin ninguno, un trigger borra el regalo. */
export const giftReceivedContacts = pgTable(
  "gift_received_contacts",
  {
    giftId: uuid("gift_id")
      .notNull()
      .references(() => giftsReceived.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.giftId, t.contactId] }), index("gift_received_contacts_contact_idx").on(t.contactId)],
);

// ---------- Etiquetas (personales) ----------

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: tagColorEnum("color").notNull().default("teal"),
    /** Etiqueta madre (subetiquetas, como carpetas) */
    parentId: uuid("parent_id").references((): AnyPgColumn => tags.id, { onDelete: "set null" }),
    /** Orden dentro de su nivel */
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("tags_user_name_idx").on(t.userId, sql`lower(${t.name})`)],
);

export const contactTags = pgTable(
  "contact_tags",
  {
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.contactId, t.tagId] }), index("contact_tags_tag_idx").on(t.tagId)],
);

// ---------- Duplicados descartados ("no son la misma persona") ----------

export const duplicateDismissals = pgTable(
  "duplicate_dismissals",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Siempre aId < bId para que la pareja sea única.
    aId: uuid("a_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    bId: uuid("b_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.aId, t.bId] })],
);

// ---------- Etiqueta de cada dato (teléfono, email, dirección) — personal ----------

export const contactItemTags = pgTable(
  "contact_item_tags",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    /** id del dato dentro de phones/emails/addresses */
    itemId: text("item_id").notNull(),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.contactId, t.itemId] }), index("contact_item_tags_tag_idx").on(t.tagId)],
);

// ---------- Historial de cambios de cada contacto (se conserva 60 días) ----------

export const contactHistory = pgTable(
  "contact_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    /** Quién hizo el cambio (null si fue automático) */
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    /** create · update · delete · restore · merge */
    action: text("action").notNull(),
    /** Campos cambiados: [{ field, before, after }] */
    changes: jsonb("changes").$type<{ field: string; before: unknown; after: unknown }[]>().notNull().default([]),
    /** Cómo quedó el contacto tras el cambio (o cómo estaba al borrarlo) */
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    /** Datos extra: origen (importación, combinación…), enlaces quitados al borrar, etc. */
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("contact_history_contact_idx").on(t.contactId, t.createdAt), index("contact_history_created_idx").on(t.createdAt)],
);

// ---------- Llamadas y apuntes de conversaciones (privados de cada usuario) ----------

export const interactions = pgTable(
  "interactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado. Con el espacio cerrado el servidor no lo entrega ni lo sincroniza. */
    privateLevel: smallint("private_level").notNull().default(0),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    /** call_out · call_in · call_missed · meeting · message · note */
    kind: text("kind").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    durationMin: integer("duration_min"),
    /** Teléfono o canal usado (opcional) */
    channel: text("channel").notNull().default(""),
    notes: text("notes").notNull().default(""),
    /** Id de la llamada en el registro del móvil (evita duplicados al importar) */
    externalId: text("external_id"),
    /** Proyecto al que va enlazado (2.5.0) */
    projectId: uuid("project_id").references((): AnyPgColumn => projects.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [index("interactions_contact_idx").on(t.userId, t.contactId, t.occurredAt), uniqueIndex("interactions_external_idx").on(t.userId, t.externalId)],
);

// ---------- Recordatorios (privados de cada usuario) ----------

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Opcional: un recordatorio puede no ser de ningún contacto */
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "cascade" }),
    /** Otras personas del aviso (2.9.0): la primera va en contactId; los borrados dejan de verse sin más */
    otherContactIds: uuid("other_contact_ids").array().notNull().default(sql`'{}'::uuid[]`),
    /** Opcional: la llamada (o apunte) desde la que se creó */
    interactionId: uuid("interaction_id").references((): AnyPgColumn => interactions.id, { onDelete: "set null" }),
    /** call · email · message · note · other */
    kind: text("kind").notNull(),
    /** Proyecto al que va enlazado (2.5.0) */
    projectId: uuid("project_id").references((): AnyPgColumn => projects.id, { onDelete: "set null" }),
    text: text("text").notNull().default(""),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    /** Tarea enlazada en Todoist (si el usuario lo tiene conectado) */
    todoistId: text("todoist_id"),
    todoistSyncedAt: timestamp("todoist_synced_at", { withTimezone: true }),
    /** La tarea se borró en Todoist: el recordatorio sigue aquí, sin enlace (admite nulo por copias de la 1.1) */
    todoistUnlinked: boolean("todoist_unlinked").default(false),
    ...timestamps,
  },
  (t) => [index("reminders_user_idx").on(t.userId, t.doneAt, t.dueAt)],
);

// ---------- Llamadas con números que no son contactos (con nota pendiente de asignar) ----------

export const unknownCalls = pgTable(
  "unknown_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    number: text("number").notNull(),
    /** in · out */
    type: text("type").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    durationSec: integer("duration_sec").notNull().default(0),
    notes: text("notes").notNull().default(""),
    externalId: text("external_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("unknown_calls_user_idx").on(t.userId, t.occurredAt), uniqueIndex("unknown_calls_external_idx").on(t.userId, t.externalId)],
);

// ---------- Adjuntos de las llamadas y apuntes (privados, como la llamada) ----------

export const interactionAttachments = pgTable(
  "interaction_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** De una llamada/apunte… */
    interactionId: uuid("interaction_id").references(() => interactions.id, { onDelete: "cascade" }),
    /** …o de una llamada con un número que aún no es contacto (pasa a la llamada al crear el contacto) */
    unknownCallId: uuid("unknown_call_id").references(() => unknownCalls.id, { onDelete: "cascade" }),
    /** …o de una cita (2.2.1) */
    appointmentId: uuid("appointment_id").references(() => appointments.id, { onDelete: "cascade" }),
    /** …o de una efeméride (2.9.0, galería) */
    personalEventId: uuid("personal_event_id").references(() => personalEvents.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    /** Nombre del fichero en DATA_DIR/attachments */
    fileKey: text("file_key").notNull(),
    hasThumb: boolean("has_thumb").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("interaction_attachments_interaction_idx").on(t.interactionId), index("interaction_attachments_unknown_idx").on(t.unknownCallId), index("interaction_attachments_appointment_idx").on(t.appointmentId), index("interaction_attachments_personal_event_idx").on(t.personalEventId)],
);

// ---------- Sincronización de contactos con Gmail (solo Agendario → Google) ----------

/** Contacto de Agendario ↔ contacto creado por Agendario en Google Contactos (cada usuario, su cuenta). */
export const gmailLinks = pgTable(
  "gmail_links",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Cuenta de Google del usuario (las conectadas antes de la 1.3.1 son «main») */
    accountId: text("account_id").notNull().default("main"),
    contactId: uuid("contact_id").notNull(),
    /** «people/c123…» en la People API */
    resourceName: text("resource_name").notNull(),
    etag: text("etag").notNull().default(""),
    /** Huella de lo último que se envió (para no reenviar si no cambia) */
    hash: text("hash").notNull().default(""),
    photoKey: text("photo_key").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.accountId, t.contactId] })],
);

// ---------- Preferencias de cada usuario y por contacto ----------

export const userPrefs = pgTable("user_prefs", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  prefs: jsonb("prefs").$type<Record<string, unknown>>().notNull().default({}),
});

export const contactPrefs = pgTable(
  "contact_prefs",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    prefs: jsonb("prefs").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [primaryKey({ columns: [t.userId, t.contactId] })],
);

/** Favoritos (1.4.0): personales, como las etiquetas (cada usuario marca los suyos). */
export const contactFavorites = pgTable(
  "contact_favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.contactId] }), index("contact_favorites_contact_idx").on(t.contactId)],
);

/** Gustos (1.9.0): lo que le gusta, lo que no y notas para regalar. Personal de cada usuario. */
export const contactTastes = pgTable(
  "contact_tastes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    likes: text("likes").notNull().default(""),
    dislikes: text("dislikes").notNull().default(""),
    notes: text("notes").notNull().default(""),
    color: text("color").notNull().default(""),
    sizes: jsonb("sizes").$type<{ what: string; size: string }[]>().notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.contactId] }), index("contact_tastes_contact_idx").on(t.contactId)],
);

// ---------- Ajustes del servidor y copias de seguridad ----------

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const backupRuns = pgTable(
  "backup_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** auto · manual · restore-safety */
    trigger: text("trigger").notNull(),
    /** A qué copia pertenece («main» = la principal) */
    jobId: text("job_id").notNull().default("main"),
    /** running · ok · error */
    status: text("status").notNull(),
    destination: text("destination").notNull().default(""),
    file: text("file").notNull().default(""),
    sizeBytes: integer("size_bytes"),
    error: text("error").notNull().default(""),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("backup_runs_started_idx").on(t.startedAt)],
);

// ---------- Sincronización con servicios externos (CardDAV: Fastmail…) ----------

export const syncAccounts = pgTable(
  "sync_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** fastmail · carddav */
    provider: text("provider").notNull(),
    name: text("name").notNull(),
    serverUrl: text("server_url").notNull(),
    username: text("username").notNull(),
    password: text("password").notNull(),
    addressBookUrl: text("address_book_url").notNull(),
    addressBookName: text("address_book_name").notNull().default(""),
    /** Etiquetas que se sincronizan con este servicio */
    tagIds: jsonb("tag_ids").$type<string[]>().notNull().default([]),
    /** Etiqueta que reciben los contactos creados en el servicio */
    newTagId: uuid("new_tag_id").references(() => tags.id, { onDelete: "set null" }),
    /** Minutos entre sincronizaciones automáticas (0 = solo a mano) */
    intervalMin: integer("interval_min").notNull().default(15),
    enabled: boolean("enabled").notNull().default(true),
    /** ¿Se hizo ya la primera sincronización (con su vista previa)? */
    initialized: boolean("initialized").notNull().default(false),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    /** ok · error · running */
    lastStatus: text("last_status").notNull().default(""),
    lastError: text("last_error").notNull().default(""),
    lastSummary: jsonb("last_summary").$type<Record<string, number>>(),
    ...timestamps,
  },
  (t) => [index("sync_accounts_user_idx").on(t.userId)],
);

export const syncLinks = pgTable(
  "sync_links",
  {
    accountId: uuid("account_id")
      .notNull()
      .references(() => syncAccounts.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    href: text("href").notNull(),
    etag: text("etag").notNull().default(""),
    uid: text("uid").notNull(),
    /** Huella de lo que se envió/recibió la última vez desde Agendario */
    localHash: text("local_hash").notNull().default(""),
    /** Huella de la foto del servicio (para no volver a guardarla si no cambia) */
    remotePhotoHash: text("remote_photo_hash").notNull().default(""),
    /** Propiedades del vCard que Agendario no maneja (se conservan al reenviarlo) */
    extra: text("extra").notNull().default(""),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.contactId] }), uniqueIndex("sync_links_href_idx").on(t.accountId, t.href)],
);

/** Historial de sincronizaciones: qué se hizo con cada contacto en cada pasada. */
export const syncLog = pgTable(
  "sync_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => syncAccounts.id, { onDelete: "cascade" }),
    runId: uuid("run_id").notNull(),
    /** run · created · updated · paired · uploaded_new · uploaded · deleted_remote · deleted_local · conflict · error */
    action: text("action").notNull(),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    contactName: text("contact_name").notNull().default(""),
    detail: text("detail").notNull().default(""),
    /** Conflictos: las dos versiones del contacto, por si se quiere revisar (se borran con el registro a los 60 días) */
    versions: jsonb("versions").$type<{ winner: "local" | "remote"; service: string; local: Record<string, unknown>; remote: Record<string, unknown>; keptAt?: string; kept?: "local" | "remote" }>(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sync_log_account_at_idx").on(t.accountId, t.at)],
);

/** Servidor CardDAV: nombre del fichero (.vcf) con el que el móvil creó cada contacto. */
export const davResources = pgTable(
  "dav_resources",
  {
    contactId: uuid("contact_id")
      .primaryKey()
      .references(() => contacts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [index("dav_resources_name_idx").on(t.name)],
);

/** Sincronización: grupos del servicio ↔ subetiquetas de la etiqueta sincronizada. */
export const syncGroupLinks = pgTable(
  "sync_group_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => syncAccounts.id, { onDelete: "cascade" }),
    /** null = la subetiqueta se borró en Agendario (hay que borrar el grupo del servicio) */
    tagId: uuid("tag_id").references(() => tags.id, { onDelete: "set null" }),
    href: text("href").notNull(),
    uid: text("uid").notNull(),
    etag: text("etag").notNull().default(""),
    name: text("name").notNull().default(""),
    /** Miembros (ids de contacto) tras la última sincronización: base para combinar cambios de los dos lados */
    members: jsonb("members").$type<string[]>().notNull().default([]),
  },
  (t) => [uniqueIndex("sync_group_links_href_idx").on(t.accountId, t.href)],
);


// ---------- Mis deseos y listas para regalarme (1.6.0) ----------

/** Lo que el usuario quiere que le regalen (lista personal y permanente). */
export const wishes = pgTable(
  "wishes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url"),
    /** Nota para los invitados (sale en la página de la lista) */
    notes: text("notes").notNull().default(""),
    /** Nota para mí: solo la ve el dueño */
    privateNotes: text("private_notes").notNull().default(""),
    priceCents: integer("price_cents"),
    imageKey: text("image_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("wishes_user_idx").on(t.userId)],
);

/** Ocasiones («Navidad 2026») y la lista siempre abierta. */
export const wishLists = pgTable(
  "wish_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("occasion"),
    title: text("title").notNull(),
    emoji: text("emoji").notNull().default("🎁"),
    eventDate: date("event_date"),
    reveal: boolean("reveal").notNull().default(true),
    includeAll: boolean("include_all").notNull().default(false),
    /** active · revealed · archived */
    status: text("status").notNull().default("active"),
    revealedAt: timestamp("revealed_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("wish_lists_user_idx").on(t.userId)],
);

export const wishListItems = pgTable(
  "wish_list_items",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => wishLists.id, { onDelete: "cascade" }),
    wishId: uuid("wish_id")
      .notNull()
      .references(() => wishes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.listId, t.wishId] })],
);

/** Invitados: cada uno con su enlace personal (en la base de datos solo la huella del código). */
export const wishGuests = pgTable(
  "wish_guests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .notNull()
      .references(() => wishLists.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    /** Nombre que ven los demás invitados */
    name: text("name").notNull(),
    tokenHash: text("token_hash"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("wish_guests_token_idx").on(t.tokenHash), index("wish_guests_list_idx").on(t.listId)],
);

/** Quién regala cada deseo. Un deseo solo se puede elegir una vez (en cualquier lista). */
export const wishClaims = pgTable(
  "wish_claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .notNull()
      .references(() => wishLists.id, { onDelete: "cascade" }),
    wishId: uuid("wish_id").references(() => wishes.id, { onDelete: "set null" }),
    /** Título guardado (el deseo se borra al revelarlo y pasa a Recibidos) */
    title: text("title").notNull(),
    createdBy: uuid("created_by").references(() => wishGuests.id, { onDelete: "set null" }),
    /** solo · group */
    kind: text("kind").notNull().default("solo"),
    revealedAt: timestamp("revealed_at", { withTimezone: true }),
    receivedGiftId: uuid("received_gift_id").references(() => giftsReceived.id, { onDelete: "set null" }),
    imageKey: text("image_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("wish_claims_wish_idx").on(t.wishId), index("wish_claims_list_idx").on(t.listId)],
);

export const wishClaimPeople = pgTable(
  "wish_claim_people",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    claimId: uuid("claim_id")
      .notNull()
      .references(() => wishClaims.id, { onDelete: "cascade" }),
    guestId: uuid("guest_id").references(() => wishGuests.id, { onDelete: "cascade" }),
    /** Persona sin enlace, escrita a mano por un invitado */
    freeName: text("free_name"),
    /** accepted · pending */
    status: text("status").notNull().default("pending"),
  },
  (t) => [index("wish_claim_people_claim_idx").on(t.claimId), index("wish_claim_people_guest_idx").on(t.guestId)],
);

/** «¿Falta alguien?»: un invitado sugiere invitar a otra persona. */
export const wishSuggestions = pgTable(
  "wish_suggestions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .notNull()
      .references(() => wishLists.id, { onDelete: "cascade" }),
    guestId: uuid("guest_id").references(() => wishGuests.id, { onDelete: "set null" }),
    fromName: text("from_name").notNull().default(""),
    name: text("name").notNull(),
    note: text("note").notNull().default(""),
    /** new · done */
    status: text("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("wish_suggestions_list_idx").on(t.listId)],
);

// ---------- Citas y calendarios (2.2.0) ----------

/** Cuentas de calendario (CalDAV) donde se guardan las citas. */
export const calendarAccounts = pgTable(
  "calendar_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** fastmail · caldav · google */
    provider: text("provider").notNull(),
    name: text("name").notNull(),
    serverUrl: text("server_url").notNull().default(""),
    username: text("username").notNull().default(""),
    password: text("password").notNull().default(""),
    /** Si se reutilizan las credenciales de una cuenta de Fastmail de Sincronización */
    syncAccountId: uuid("sync_account_id").references(() => syncAccounts.id, { onDelete: "set null" }),
    /** Cuenta de Gmail (de Sincronización) que da acceso al Google Calendar (provider «google») */
    googleAccountId: text("google_account_id"),
    /** Calendarios de los que se traen los eventos a Agendario sin preguntar (2.9.0) */
    importUrls: text("import_urls").array().notNull().default(sql`'{}'::text[]`),
    /** Calendarios que el usuario no quiere usar (2.10.2) */
    hiddenUrls: text("hidden_urls").array().notNull().default(sql`'{}'::text[]`),
    enabled: boolean("enabled").notNull().default(true),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    lastStatus: text("last_status").notNull().default(""),
    lastError: text("last_error").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("calendar_accounts_user_idx").on(t.userId)],
);

/** Citas (personales de cada usuario) con su lugar, sus personas y, si procede, su evento en un calendario. */
export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Espacio privado (3.0): 0 normal · 1 privado · 2 más privado. Con el espacio cerrado el servidor no lo entrega ni lo sincroniza. */
    privateLevel: smallint("private_level").notNull().default(0),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    allDay: boolean("all_day").notNull().default(false),
    locationText: text("location_text").notNull().default(""),
    locationLat: doublePrecision("location_lat"),
    locationLon: doublePrecision("location_lon"),
    notes: text("notes").notNull().default(""),
    /** Cómo fue la cita (texto libre; solo en Agendario, no va al calendario) */
    result: text("result").notNull().default(""),
    /** Valoración de un toque: up · neutral · down (3.3.1). Como el resultado, no va al calendario */
    thumb: text("thumb"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason").notNull().default(""),
    /** Proyecto al que va enlazado (2.5.0) */
    projectId: uuid("project_id").references((): AnyPgColumn => projects.id, { onDelete: "set null" }),
    reminderMin: integer("reminder_min"),
    /** Calendario elegido (donde debe estar) */
    calendarAccountId: uuid("calendar_account_id").references(() => calendarAccounts.id, { onDelete: "set null" }),
    calendarUrl: text("calendar_url").notNull().default(""),
    calendarName: text("calendar_name").notNull().default(""),
    /** Dónde está ahora en el servidor (para moverla de calendario o borrarla) */
    remoteAccountId: uuid("remote_account_id").references(() => calendarAccounts.id, { onDelete: "set null" }),
    remoteCalendarUrl: text("remote_calendar_url").notNull().default(""),
    remoteHref: text("remote_href").notNull().default(""),
    remoteEtag: text("remote_etag").notNull().default(""),
    /** Último evento (iCalendar) visto en el servidor: se edita sobre él para no perder lo que añadas en Fastmail */
    remoteIcs: text("remote_ics").notNull().default(""),
    uid: text("uid").notNull(),
    /** Huella de lo último enviado o recibido (si cambia, hay algo por enviar) */
    syncedHash: text("synced_hash").notNull().default(""),
    /** none · ok · pending · error */
    syncStatus: text("sync_status").notNull().default("none"),
    syncError: text("sync_error").notNull().default(""),
    /** Borrada en Agendario pero aún presente en el calendario (se quita del servidor y luego de aquí) */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("appointments_user_idx").on(t.userId, t.startsAt), uniqueIndex("appointments_uid_idx").on(t.userId, t.uid)],
);

/** Personas (contactos) de cada cita. */
export const appointmentContacts = pgTable(
  "appointment_contacts",
  {
    appointmentId: uuid("appointment_id")
      .notNull()
      .references(() => appointments.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.appointmentId, t.contactId] }), index("appointment_contacts_contact_idx").on(t.contactId)],
);

// ---------- Proyectos (2.5.0): bitácora de seguimiento, privada de cada usuario ----------

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    color: text("color"),
    emoji: text("emoji"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("projects_user_idx").on(t.userId)],
);

export const projectContacts = pgTable(
  "project_contacts",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.contactId] }), index("project_contacts_contact_idx").on(t.contactId)],
);

/** Notas sueltas de un proyecto (sin persona). */
export const projectNotes = pgTable(
  "project_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    text: text("text").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("project_notes_project_idx").on(t.projectId, t.occurredAt)],
);

// ---------- Espacio privado cifrado (beta 3.0) ----------
// El servidor solo guarda bytes cifrados en el navegador/app: nunca ve claves ni contenido.

/** Baúl de claves de cada usuario (tamaño fijo; las casillas sin usar son datos aleatorios). */
export const vaults = pgTable("vaults", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  blob: text("blob").notNull(),
  /** Sube con cada cambio: evita pisar el baúl desde dos dispositivos a la vez */
  version: integer("version").notNull().default(1),
  ...timestamps,
});

/** Elementos privados: solo texto cifrado (el contacto, el tipo y el nivel van dentro). */
export const vaultItems = pgTable(
  "vault_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blob: text("blob").notNull(),
    ...timestamps,
  },
  (t) => [index("vault_items_user_idx").on(t.userId)],
);

/** Datos grandes del espacio privado (la ficha completa de un contacto: fotos, adjuntos…), cifrados en el cliente. Texto base64. */
export const vaultBlobs = pgTable(
  "vault_blobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    data: text("data").notNull(),
    size: integer("size").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("vault_blobs_user_idx").on(t.userId)],
);

/** Fichas de Fastmail/CardDAV que Agendario debe ignorar: son de contactos que están en el espacio privado (beta 3.0). */
export const syncIgnored = pgTable(
  "sync_ignored",
  {
    accountId: uuid("account_id")
      .notNull()
      .references(() => syncAccounts.id, { onDelete: "cascade" }),
    href: text("href").notNull(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.href] })],
);

/** Claves del espacio privado (3.0): solo huellas (argon2). La 2 existe siempre (aleatoria si no hay segunda clave) para no delatarla. */
export const privateKeys = pgTable("private_keys", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  hash1: text("hash1").notNull(),
  hash2: text("hash2").notNull(),
  ...timestamps,
});
