-- 3.0.0-beta.9: el espacio privado pasa a «marcar y ocultar» (sin cifrado en el cliente)
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "private_level" smallint DEFAULT 0 NOT NULL;
ALTER TABLE "important_dates" ADD COLUMN IF NOT EXISTS "private_level" smallint DEFAULT 0 NOT NULL;
ALTER TABLE "gift_ideas" ADD COLUMN IF NOT EXISTS "private_level" smallint DEFAULT 0 NOT NULL;
ALTER TABLE "interactions" ADD COLUMN IF NOT EXISTS "private_level" smallint DEFAULT 0 NOT NULL;
ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "private_level" smallint DEFAULT 0 NOT NULL;
CREATE TABLE IF NOT EXISTS "private_keys" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "hash1" text NOT NULL,
  "hash2" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
