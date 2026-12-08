/** Sustituye a apps/server/src/db: la misma base de datos, pero dentro del móvil (PGlite). */
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "../../../apps/server/src/db/schema";
import plantilla from "../plantilla.bin?url";
import diario from "../../../apps/server/drizzle/meta/_journal.json";

const SQL = import.meta.glob("../../../apps/server/drizzle/*.sql", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/**
 * La base de un móvil que ya usaba la Lite no sale de la plantilla: al actualizar la app hay que aplicarle
 * las migraciones nuevas. Mismo diario y mismo criterio que usa el servidor (drizzle).
 */
async function migrar(client: PGlite) {
  const { rows } = await client.query<{ ultima: string | null }>("select max(created_at) as ultima from drizzle.__drizzle_migrations");
  const ultima = Number(rows[0]?.ultima ?? 0);
  for (const m of diario.entries) {
    if (m.when <= ultima) continue;
    const sql = SQL[`../../../apps/server/drizzle/${m.tag}.sql`];
    if (!sql) throw new Error(`Falta la actualización de la base de datos ${m.tag}`);
    await client.transaction(async (tx) => {
      for (const paso of sql.split("--> statement-breakpoint")) await tx.exec(paso);
      await tx.query("insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)", [m.tag, m.when]);
    });
  }
}

const NOMBRE = "agendario-lite";

async function abrir() {
  const existe = (await indexedDB.databases()).some((d) => d.name === `/pglite/${NOMBRE}`);
  const nueva = existe ? undefined : new Blob([await (await fetch(plantilla)).arrayBuffer()], { type: "application/x-gzip" });
  const client = new PGlite(`idb://${NOMBRE}`, nueva ? { loadDataDir: nueva } : {});
  await client.waitReady;
  await migrar(client);
  await client.syncToFs();
  return client;
}

export const client = await abrir();
const base = drizzle(client, { schema });
// El servidor usa postgres-js, donde execute() devuelve directamente las filas
const ejecutar = base.execute.bind(base);
base.execute = ((q: Parameters<typeof ejecutar>[0]) => ejecutar(q).then((r) => (r as { rows: unknown[] }).rows)) as unknown as typeof base.execute;

/**
 * Para trabajos largos (importar): en vez de volcar la base al almacenamiento después de cada consulta,
 * se vuelca una vez al terminar. Es varias veces más rápido y lo ya hecho queda igual de guardado.
 */
let enMarcha = 0;
const volcar = client.syncToFs.bind(client);
export async function enBloque(f: () => Promise<void>) {
  if (enMarcha++ === 0) client.syncToFs = async () => {};
  try {
    await f();
  } finally {
    if (--enMarcha === 0) {
      client.syncToFs = volcar;
      await volcar();
    }
  }
}

export const db = base;
export type DB = typeof db;
export { schema };
export async function runMigrations() {}
export async function closeDb() {
  await client.close();
}
