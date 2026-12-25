-- 2.9.0: un aviso puede ser de varias personas (la primera sigue en contact_id; las demás aquí)
ALTER TABLE "reminders" ADD COLUMN IF NOT EXISTS "other_contact_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL;
