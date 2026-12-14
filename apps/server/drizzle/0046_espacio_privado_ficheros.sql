-- 3.0.0-beta.5: datos grandes del espacio privado (ficha completa de un contacto, cifrada en el cliente)
CREATE TABLE "vault_blobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "data" text NOT NULL,
  "size" integer NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "vault_blobs_user_idx" ON "vault_blobs" USING btree ("user_id");
