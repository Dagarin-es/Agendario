-- 2.3.0: cuentas de calendario de Google (usan una cuenta de Gmail de Sincronización)
ALTER TABLE "calendar_accounts" ADD COLUMN IF NOT EXISTS "google_account_id" text;
