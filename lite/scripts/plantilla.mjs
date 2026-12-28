/**
 * Prepara la base de datos de partida de Lite: aplica las migraciones del servidor y guarda el resultado
 * en src/plantilla.bin. Así la app no crea las tablas en el móvil (tardaba cerca de un minuto).
 * El diario de migraciones queda dentro: una versión futura solo aplica las nuevas.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url));
const client = new PGlite();
// A mano y no con el migrador de drizzle: algunas migraciones traen varias órdenes en un mismo bloque,
// que PostgreSQL admite en el servidor pero PGlite no en una consulta preparada (con exec() sí).
await client.exec('create schema if not exists drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)');
for (const m of readMigrationFiles({ migrationsFolder: aqui("../../apps/server/drizzle") })) {
  for (const paso of m.sql) await client.exec(paso);
  await client.query("insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)", [m.hash, m.folderMillis]);
}
// El único usuario de Lite (el servidor espera que todo tenga dueño)
await client.query(
  "insert into users (id, email, name, password_hash, is_admin) values ('00000000-0000-4000-8000-000000000001', 'lite@agendario.local', 'Mi agenda', '-', false)",
);
const dump = await client.dumpDataDir("gzip");
writeFileSync(aqui("../src/plantilla.bin"), Buffer.from(await dump.arrayBuffer()));
console.log(`plantilla.bin: ${(dump.size / 1024 / 1024).toFixed(1)} MB`);
await client.close();
