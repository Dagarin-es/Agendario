/** Lo que apps/server/src/lib/share usa de node:module y node:path para encontrar las letras del PDF. */
export const createRequire = (_url: string) => ({ resolve: (_m: string) => "/letras/package.json" });
export const dirname = (p: string) => p.slice(0, p.lastIndexOf("/"));
export const join = (...p: string[]) => p.join("/");
export const extname = (p: string) => /\.[^./]*$/.exec(p)?.[0] ?? "";
