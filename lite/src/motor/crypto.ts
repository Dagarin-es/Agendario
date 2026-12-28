/** Lo poco que las rutas usan de node:crypto. */
export const randomUUID = () => crypto.randomUUID();
// Nombre al azar de los adjuntos
export const randomBytes = (n: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(n)));
// Solo lo usan los enlaces para invitados y los calendarios, que Lite no tiene
export const createHash = (_a: string): never => { throw new Error("No disponible en Lite"); };
// El espacio privado firma sus permisos; en Lite no existe y nunca se llama
export const createHmac = (_a: string, _k: string): never => { throw new Error("No disponible en Lite"); };
export const timingSafeEqual = (_a: unknown, _b: unknown): never => { throw new Error("No disponible en Lite"); };
