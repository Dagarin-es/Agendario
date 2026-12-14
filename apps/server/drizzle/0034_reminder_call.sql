-- 1.7.0: un recordatorio puede ir enlazado a la llamada desde la que se creó (además del contacto).
ALTER TABLE "reminders" ADD COLUMN IF NOT EXISTS "interaction_id" uuid;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reminders" ADD CONSTRAINT "reminders_interaction_id_fk" FOREIGN KEY ("interaction_id") REFERENCES "interactions"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
