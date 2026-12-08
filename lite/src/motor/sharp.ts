/** Lo que lib/linkpreview usa de sharp: reducir una imagen a un JPEG pequeño para la vista previa. */
import { reducir } from "./photos";

export default function sharp(input: Uint8Array) {
  const pasos = {
    rotate: () => pasos,
    resize: (_o: unknown) => pasos,
    flatten: (_o: unknown) => pasos,
    jpeg: (_o: unknown) => pasos,
    toBuffer: () => reducir(input, 480),
  };
  return pasos;
}
