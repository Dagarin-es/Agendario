-- 2.9.0: galería de fotos y archivos (PDF…) en las efemérides: reutiliza los adjuntos de las llamadas y citas
ALTER TABLE "interaction_attachments" ADD COLUMN IF NOT EXISTS "personal_event_id" uuid;--> statement-breakpoint
ALTER TABLE "interaction_attachments" ADD CONSTRAINT "interaction_attachments_personal_event_id_personal_events_id_fk" FOREIGN KEY ("personal_event_id") REFERENCES "public"."personal_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interaction_attachments_personal_event_idx" ON "interaction_attachments" USING btree ("personal_event_id");
