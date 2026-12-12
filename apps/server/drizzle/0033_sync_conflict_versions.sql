-- 1.7.0: en los conflictos de sincronización se guardan las dos versiones (Agendario y el servicio) para poder revisarlas.
ALTER TABLE "sync_log" ADD COLUMN IF NOT EXISTS "versions" jsonb;
