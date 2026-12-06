-- 2.2.0: citas con personas y lugar, y cuentas de calendario (CalDAV) donde se guardan
CREATE TABLE "calendar_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"name" text NOT NULL,
	"server_url" text DEFAULT '' NOT NULL,
	"username" text DEFAULT '' NOT NULL,
	"password" text DEFAULT '' NOT NULL,
	"sync_account_id" uuid,
	"enabled" boolean DEFAULT true NOT NULL,
	"last_sync_at" timestamp with time zone,
	"last_status" text DEFAULT '' NOT NULL,
	"last_error" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"all_day" boolean DEFAULT false NOT NULL,
	"location_text" text DEFAULT '' NOT NULL,
	"location_lat" double precision,
	"location_lon" double precision,
	"notes" text DEFAULT '' NOT NULL,
	"reminder_min" integer,
	"calendar_account_id" uuid,
	"calendar_url" text DEFAULT '' NOT NULL,
	"calendar_name" text DEFAULT '' NOT NULL,
	"remote_account_id" uuid,
	"remote_calendar_url" text DEFAULT '' NOT NULL,
	"remote_href" text DEFAULT '' NOT NULL,
	"remote_etag" text DEFAULT '' NOT NULL,
	"remote_ics" text DEFAULT '' NOT NULL,
	"uid" text NOT NULL,
	"synced_hash" text DEFAULT '' NOT NULL,
	"sync_status" text DEFAULT 'none' NOT NULL,
	"sync_error" text DEFAULT '' NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "appointment_contacts" (
	"appointment_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	CONSTRAINT "appointment_contacts_appointment_id_contact_id_pk" PRIMARY KEY("appointment_id","contact_id")
);
--> statement-breakpoint
ALTER TABLE "calendar_accounts" ADD CONSTRAINT "calendar_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_accounts" ADD CONSTRAINT "calendar_accounts_sync_account_id_sync_accounts_id_fk" FOREIGN KEY ("sync_account_id") REFERENCES "public"."sync_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_calendar_account_id_calendar_accounts_id_fk" FOREIGN KEY ("calendar_account_id") REFERENCES "public"."calendar_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_remote_account_id_calendar_accounts_id_fk" FOREIGN KEY ("remote_account_id") REFERENCES "public"."calendar_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_contacts" ADD CONSTRAINT "appointment_contacts_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_contacts" ADD CONSTRAINT "appointment_contacts_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "calendar_accounts_user_idx" ON "calendar_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "appointments_user_idx" ON "appointments" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_uid_idx" ON "appointments" USING btree ("user_id","uid");--> statement-breakpoint
CREATE INDEX "appointment_contacts_contact_idx" ON "appointment_contacts" USING btree ("contact_id");
