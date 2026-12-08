/** Lo poco que las rutas usan de node:crypto. */
export const randomUUID = () => crypto.randomUUID();
// Solo los usan los enlaces para invitados, que Lite no tiene
export const randomBytes = (_n: number): never => { throw new Error("No disponible en Lite"); };
export const createHash = (_a: string): never => { throw new Error("No disponible en Lite"); };
