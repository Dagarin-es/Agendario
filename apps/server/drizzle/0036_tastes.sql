-- 1.9.0: gustos para acertar con los regalos (personales de cada usuario, textos libres)
CREATE TABLE "contact_tastes" (
	"user_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"likes" text DEFAULT '' NOT NULL,
	"dislikes" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_tastes_user_id_contact_id_pk" PRIMARY KEY("user_id","contact_id")
);
--> statement-breakpoint
ALTER TABLE "contact_tastes" ADD CONSTRAINT "contact_tastes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_tastes" ADD CONSTRAINT "contact_tastes_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_tastes_contact_idx" ON "contact_tastes" USING btree ("contact_id");
