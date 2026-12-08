/**
 * Prepara la base de datos de partida de Lite: aplica las migraciones del servidor y guarda el resultado
 * en src/plantilla.bin. Así la app no crea las tablas en el móvil (tardaba cerca de un minuto).
 * El diario de migraciones queda dentro: una versión futura solo aplica las nuevas.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
const client = new PGlite();
await migrate(drizzle(client), { migrationsFolder: aqui("../../apps/server/drizzle") });
// El único usuario de Lite (el servidor espera que todo tenga dueño)
await client.query(
  "insert into users (id, email, name, password_hash, is_admin) values ('00000000-0000-4000-8000-000000000001', 'lite@agendario.local', 'Mi agenda', '-', false)",
);
const dump = await client.dumpDataDir("gzip");
writeFileSync(aqui("../src/plantilla.bin"), Buffer.from(await dump.arrayBuffer()));
console.log(`plantilla.bin: ${(dump.size / 1024 / 1024).toFixed(1)} MB`);
await client.close();
