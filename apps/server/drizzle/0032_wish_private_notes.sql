-- 1.7.0: nota privada de cada deseo (solo la ve el dueño; nunca sale en la página de la lista).
ALTER TABLE "wishes" ADD COLUMN IF NOT EXISTS "private_notes" text DEFAULT '' NOT NULL;
