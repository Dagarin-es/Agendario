/**
 * Compila Agendario Lite: la interfaz de apps/web con el «servidor» dentro (lite/src/motor).
 * No cambia nada de cómo se compila Agendario completo.
 */
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const aqui = (p) => fileURLToPath(new URL(p, import.meta.url)).replace(/\/$/, "");
const SERVIDOR = aqui("../apps/server/src");
const SALIDA = aqui("dist");

/** Módulos del servidor que dentro del móvil se sustituyen por los de lite/src/motor. */
const CAMBIOS = {
  [`${SERVIDOR}/config.ts`]: "config",
  [`${SERVIDOR}/db/index.ts`]: "db",
  [`${SERVIDOR}/lib/auth.ts`]: "auth",
  [`${SERVIDOR}/lib/photos.ts`]: "photos",
  [`${SERVIDOR}/lib/caldav.ts`]: "caldav",
  [`${SERVIDOR}/lib/gcal.ts`]: "gcal",
  [`${SERVIDOR}/lib/carddav.ts`]: "carddav",
  [`${SERVIDOR}/lib/projects.ts`]: "projects",
  [`${SERVIDOR}/lib/siteicon.ts`]: "siteicon",
  [`${SERVIDOR}/lib/todoist.ts`]: "todoist",
  [`${SERVIDOR}/lib/liteImport.ts`]: "liteImport",
  [`${SERVIDOR}/lib/dataExport.ts`]: "dataExport",
  [`${SERVIDOR}/lib/mailer.ts`]: "mailer",
};

/** Las tablas de la copia de seguridad: la misma lista y el mismo orden que usa el servidor. */
const lista = /const TABLES = \[([\s\S]*?)\] as const;/.exec(readFileSync(`${SERVIDOR}/lib/backup.ts`, "utf8"));
if (!lista) throw new Error("No encuentro la lista de tablas en apps/server/src/lib/backup.ts");
const TABLAS = [...lista[1].replace(/\/\/.*$/gm, "").matchAll(/"(\w+)"/g)].map((m) => m[1]);

function motorLocal() {
  return {
    name: "agendario-lite",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (source === "node:crypto") return aqui("src/motor/crypto.ts");
      if (source === "node:async_hooks") return aqui("src/motor/hooks.ts");
      // Adjuntos: el código del servidor, guardando en el almacén del móvil y con el lienzo en vez de sharp
      if (importer === `${SERVIDOR}/lib/attachments.ts` || importer === `${SERVIDOR}/routes/notes.ts`) {
        if (source === "node:fs/promises") return aqui("src/motor/fs.ts");
        if (source === "node:path") return aqui("src/motor/rutas.ts");
        if (source === "sharp") return aqui("src/motor/sharp.ts");
      }
      // La ficha en PDF es la del servidor: solo cambian pdfkit y de dónde salen las letras
      if (importer === `${SERVIDOR}/lib/share.ts`) {
        if (source === "pdfkit") return aqui("src/motor/pdfkit.ts");
        if (source === "node:module" || source === "node:path") return aqui("src/motor/rutas.ts");
      }
      // Leer páginas de tiendas: el código del servidor, con la red del móvil y el lienzo en vez de sharp
      if (importer === `${SERVIDOR}/lib/linkpreview.ts`) {
        if (source === "node:dns/promises" || source === "node:net") return aqui("src/motor/redes.ts");
        if (source === "sharp") return aqui("src/motor/sharp.ts");
      }
      if (!importer || !source.startsWith(".")) return null;
      const r = await this.resolve(source, importer, { ...options, skipSelf: true });
      const cambio = r && CAMBIOS[r.id];
      return cambio ? aqui(`src/motor/${cambio}.ts`) : r;
    },
    transform(code, id) {
      // La web no deja pedir páginas de otros sitios: se piden con la red de Android
      if (id !== `${SERVIDOR}/lib/linkpreview.ts` && id !== `${SERVIDOR}/routes/geo.ts`) return null;
      return { code: `import { fetch } from ${JSON.stringify(aqui("src/motor/red.ts"))};\n${code}`, map: null };
    },
    // La página es la de la web, pero arranca por lite/src/main.ts
    transformIndexHtml: {
      order: "pre",
      handler: (html) => html.replace("/src/main.tsx", "../../lite/src/main.ts").replace("<title>Agendario</title>", "<title>Agendario Lite</title>"),
    },
    closeBundle() {
      for (const f of ["manual", "sw.js"]) rmSync(`${SALIDA}/${f}`, { recursive: true, force: true });
    },
  };
}

export default defineConfig(() => ({
  root: aqui("../apps/web"),
  plugins: [motorLocal(), react(), tailwindcss()],
  define: { "import.meta.env.VITE_APP": '"1"', "import.meta.env.VITE_LITE": '"1"', __TABLAS__: JSON.stringify(TABLAS) },
  resolve: {
    alias: [
      // Una sola copia de cada uno, la de lite/node_modules
      { find: /^drizzle-orm(\/.*)?$/, replacement: `${aqui("node_modules/drizzle-orm")}$1` },
      { find: /^@electric-sql\/pglite$/, replacement: aqui("node_modules/@electric-sql/pglite/dist/index.js") },
      { find: /^buffer$/, replacement: aqui("node_modules/buffer/index.js") },
    ],
  },
  build: { outDir: SALIDA, emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 2000 },
  worker: { format: "es" },
  server: { fs: { allow: [aqui("..")] } },
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
}));
