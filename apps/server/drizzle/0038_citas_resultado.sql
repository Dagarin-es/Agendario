-- 2.2.1: resultado de la cita (texto libre) y archivos adjuntos a las citas
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "result" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "interaction_attachments" ADD COLUMN IF NOT EXISTS "appointment_id" uuid;--> statement-breakpoint
ALTER TABLE "interaction_attachments" ADD CONSTRAINT "interaction_attachments_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interaction_attachments_appointment_idx" ON "interaction_attachments" USING btree ("appointment_id");
