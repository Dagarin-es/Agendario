/** pdfkit para el navegador, con las letras DejaVu incluidas en la app (no hay disco del que leerlas). */
import PDFKit from "pdfkit";
import regular from "../../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url";
import negrita from "../../../node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url";

const letras: Record<string, Uint8Array> = {};
const leer = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());

export async function cargarLetras() {
  letras["/letras/ttf/DejaVuSans.ttf"] ??= await leer(regular);
  letras["/letras/ttf/DejaVuSans-Bold.ttf"] ??= await leer(negrita);
}

export default class Documento extends (PDFKit as any) {
  font(src: any, ...resto: any[]) {
    const datos = typeof src === "string" ? letras[src] : undefined;
    if (datos && !(this as any)._registeredFonts[src]) (this as any).registerFont(src, datos);
    return super.font(src, ...resto);
  }
}
