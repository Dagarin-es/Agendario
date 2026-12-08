/** node:net y node:dns para lib/linkpreview: dentro del móvil solo se descartan las direcciones de la red local evidentes. */
export const isIP = (h: string) => (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) ? 4 : h.includes(":") ? 6 : 0);
export const lookup = async (host: string, _o?: unknown) => [{ address: /(^localhost$|\.local$|\.lan$|\.home$|^[^.]+$)/i.test(host) ? "127.0.0.1" : "1.1.1.1" }];
