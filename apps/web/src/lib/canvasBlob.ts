/**
 * Lienzo → imagen, AL MOMENTO. `toBlob` y `convertToBlob` codifican en los «ratos libres» del navegador, y
 * en el WebView de Android esos ratos casi no llegan si la pantalla está quieta: cada foto tardaba segundos
 * (o hasta que se tocaba la pantalla). `toDataURL` codifica en el acto.
 */
export function canvasBlob(c: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality?: number): Blob {
  const data = c.toDataURL(type, quality);
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(",") + 1)), (ch) => ch.charCodeAt(0));
  return new Blob([bytes], { type });
}
