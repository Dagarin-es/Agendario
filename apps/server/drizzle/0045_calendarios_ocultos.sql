-- 2.10.2: calendarios de una cuenta que el usuario no quiere usar (no salen al elegir calendario ni al traer eventos)
ALTER TABLE "calendar_accounts" ADD COLUMN IF NOT EXISTS "hidden_urls" text[] DEFAULT '{}'::text[] NOT NULL;
