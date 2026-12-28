-- 2.9.0: calendarios de los que se traen los eventos a Agendario automáticamente
ALTER TABLE "calendar_accounts" ADD COLUMN IF NOT EXISTS "import_urls" text[] DEFAULT '{}'::text[] NOT NULL;
