-- 3.0.0-beta.5: fichas de servicios externos que se ignoran mientras el contacto está en el espacio privado
CREATE TABLE "sync_ignored" (
  "account_id" uuid NOT NULL REFERENCES "sync_accounts"("id") ON DELETE CASCADE,
  "href" text NOT NULL,
  PRIMARY KEY ("account_id", "href")
);
