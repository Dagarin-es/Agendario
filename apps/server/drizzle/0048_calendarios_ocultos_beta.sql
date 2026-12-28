-- 3.0.0-beta.7: la 0045 de main (calendarios ocultos) lleva una fecha anterior a las migraciones de la beta, y una base de la beta ya con esas aplicadas la saltaría. Se repite aquí, sin efecto si la columna ya existe.
ALTER TABLE "calendar_accounts" ADD COLUMN IF NOT EXISTS "hidden_urls" text[] DEFAULT '{}'::text[] NOT NULL;
