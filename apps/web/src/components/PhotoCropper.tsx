import { useEffect, useRef, useState } from "react";
import { Modal } from "./Dialogs";
import { canvasBlob } from "../lib/canvasBlob";

/**
 * Mira el borde de la imagen: color de fondo si es liso (null si es transparente o variado)
 * y si parece un logotipo (borde transparente o de un solo color).
 */
function borderOf(img: HTMLImageElement): { color: string | null; logo: boolean } {
  const N = 48;
  const c = document.createElement("canvas");
  c.width = N;
  c.height = N;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, N, N);
  const d = ctx.getImageData(0, 0, N, N).data;
  const px: number[][] = [];
  for (let i = 0; i < N; i++) {
    for (const [x, y] of [[i, 0], [i, N - 1], [0, i], [N - 1, i]] as const) {
      const p = (y * N + x) * 4;
      px.push([d[p]!, d[p + 1]!, d[p + 2]!, d[p + 3]!]);
    }
  }
  if (px.filter((p) => p[3]! < 20).length > px.length * 0.5) return { color: null, logo: true };
  const mid = [0, 1, 2].map((k) => px.map((p) => p[k]!).sort((a, b) => a - b)[px.length >> 1]!);
  const same = px.filter((p) => p[3]! > 235 && mid.every((v, k) => Math.abs(p[k]! - v) <= 12)).length;
  // El dibujo de un logotipo puede tocar los bordes: basta con que la mayor parte sea del mismo color
  return same > px.length * 0.65 ? { color: `rgb(${mid.join(" ")})`, logo: true } : { color: null, logo: false };
}

/**
 * Guías al encuadrar la portada: lo que en la ficha queda tapado o difuminado (botón de atrás, «Editar»,
 * la foto del contacto y la franja inferior). Medidas sobre la banda 3:1 del móvil, que es el caso más exigente:
 * lo que ahí queda libre también se ve en la web.
 */
function CoverGuides() {
  const zone = "absolute flex items-center justify-center border border-dashed border-[rgb(255_255_255)] bg-[rgb(0_0_0/.25)] text-[10px] font-semibold text-[rgb(255_255_255)] [text-shadow:0_1px_3px_rgb(0_0_0)]";
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <span className={`${zone} aspect-square rounded-full`} style={{ left: "3.4%", top: "7%", width: "10.7%" }}>←</span>
      <span className={`${zone} rounded-full`} style={{ right: "3.4%", top: "7%", width: "18%", height: "31%" }}>Editar</span>
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-end border-t border-dashed border-[rgb(255_255_255)] bg-gradient-to-b from-transparent to-[rgb(255_255_255/.7)] px-2.5 pb-1.5 text-[10px] font-semibold text-[rgb(255_255_255)] [text-shadow:0_1px_3px_rgb(0_0_0)]" style={{ height: "36%" }}>Aquí se difumina</span>
      <span className={`${zone} aspect-square rounded-full !items-start pt-2`} style={{ left: "3.9%", top: "72%", width: "23.3%" }}>Foto</span>
    </div>
  );
}

/**
 * Recortar una foto antes de subirla: arrastrar para encuadrar, acercar (rueda, pellizco o barra) y girar.
 * Por defecto en cuadrado con vista en círculo (foto de perfil; conserva la transparencia en PNG).
 * Con `aspect` (ancho/alto) recorta en rectángulo, p. ej. 3 para la portada (sale en JPEG).
 */
export function PhotoCropper({ file, onCancel, onDone, aspect = 1, title = "Encuadrar la foto" }: { file: File; onCancel: () => void; onDone: (f: File) => void; aspect?: number; title?: string }) {
  const round = aspect === 1;
  const OUTW = round ? 1024 : 1800;
  const OUTH = Math.round(OUTW / aspect);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);

  // Tras el selector de archivos la ventana del navegador puede no tener el foco y no repintar hasta un clic:
  // se fuerza un repintado al montar, al cargar la imagen y al volver el foco.
  const [, repaint] = useState(0);
  useEffect(() => {
    const tick = () => requestAnimationFrame(() => repaint((n) => n + 1));
    tick();
    window.addEventListener("focus", tick);
    return () => window.removeEventListener("focus", tick);
  }, []);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => { setImg(i); requestAnimationFrame(() => repaint((n) => n + 1)); };
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Tamaño de la imagen (girada) para que cubra el recorte con zoom 1
  const rotated = rot % 180 !== 0;
  const iw = img ? (rotated ? img.naturalHeight : img.naturalWidth) : 1;
  const ih = img ? (rotated ? img.naturalWidth : img.naturalHeight) : 1;
  const cover = (w: number) => Math.max(w / iw, w / aspect / ih) * zoom;
  // Foto de perfil: se puede alejar hasta que la imagen quepa entera dentro del círculo (logotipos apaisados)
  const minZoom = round && img ? Math.min(1, (Math.min(iw, ih) / Math.hypot(iw, ih)) * 0.95) : 1;
  const limit = (z: number) => Math.min(5, Math.max(minZoom, z));
  // Con transparencia o fondo liso es un logotipo: se rellena con su color y empieza entero
  const [fill, setFill] = useState<string | null>(null);
  useEffect(() => {
    if (!img || !round) return;
    const look = borderOf(img);
    setFill(look.color);
    const fit = Math.min(img.naturalWidth, img.naturalHeight) / Math.hypot(img.naturalWidth, img.naturalHeight);
    const ratio = img.naturalWidth / img.naturalHeight;
    if (look.logo && (ratio > 1.4 || ratio < 0.55)) setZoom(fit * 0.95);
  }, [img, round]);

  const clampOff = (o: { x: number; y: number }, w: number) => {
    const s = cover(w);
    // Si la imagen es menor que el recorte, se puede mover dentro de él
    const mx = Math.abs(iw * s - w) / 2;
    const my = Math.abs(ih * s - w / aspect) / 2;
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  };
  const side = () => box.current?.clientWidth ?? 300;
  useEffect(() => setOff((o) => clampOff(o, side())), [zoom, rot, img]); // eslint-disable-line react-hooks/exhaustive-deps

  const down = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), z: zoom };
    }
  };
  const move = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      setZoom(limit(pinch.current.z * (d / pinch.current.d)));
    } else if (pointers.current.size === 1) {
      setOff((o) => clampOff({ x: o.x + e.clientX - prev.x, y: o.y + e.clientY - prev.y }, side()));
    }
  };
  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const save = async () => {
    if (!img) return;
    setBusy(true);
    const c = document.createElement("canvas");
    c.width = OUTW;
    c.height = OUTH;
    const ctx = c.getContext("2d")!;
    const k = OUTW / side();
    const s = cover(OUTW);
    // Fondo liso del logotipo: rellena el hueco para que no quede una franja de otro color
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, OUTW, OUTH);
    }
    ctx.translate(OUTW / 2 + off.x * k, OUTH / 2 + off.y * k);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, (-img.naturalWidth * s) / 2, (-img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    const blob = round ? canvasBlob(c, "image/png") : canvasBlob(c, "image/jpeg", 0.9);
    setBusy(false);
    onDone(new File([blob], round ? "foto.png" : "portada.jpg", { type: blob.type }));
  };

  const sz = side();
  const s = cover(sz);
  return (
    <Modal title={title} onClose={onCancel} animate={false}>
      <div className="space-y-4 p-4">
        <div
          ref={box}
          className={`relative mx-auto w-full touch-none select-none overflow-hidden rounded-2xl ${round ? "max-w-[360px]" : "max-w-[560px]"}`}
          style={{ aspectRatio: String(aspect), background: fill ?? "repeating-conic-gradient(#e2e8f0 0% 25%, #f8fafc 0% 50%) 50% / 20px 20px", cursor: "grab" }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onWheel={(e) => setZoom((z) => limit(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)))}
        >
          {img && (
            <img
              src={img.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
              style={{
                width: img.naturalWidth * s,
                height: img.naturalHeight * s,
                transform: `translate(-50%, -50%) translate(${off.x}px, ${off.y}px) rotate(${rot}deg)`,
              }}
            />
          )}
          {/* Así se verá: círculo (foto de perfil) o el rectángulo entero (portada) */}
          {aspect === 3 && <CoverGuides />}
          {round && <div className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/80" style={{ boxShadow: "0 0 0 9999px rgb(15 23 42 / .45)" }} />}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500" aria-hidden="true">🔍</span>
          <input type="range" min={minZoom} max={5} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1" aria-label="Acercar" />
          <button type="button" className="btn-ghost border border-slate-200 px-3 text-sm" onClick={() => setRot((r) => (r + 90) % 360)}>↻ Girar</button>
        </div>
        <p className="text-xs text-slate-500">Arrastra para encuadrar; acerca{round ? " o aleja" : ""} con la barra, la rueda del ratón o pellizcando.{aspect === 3 && " Las zonas marcadas quedan tapadas o difuminadas en la ficha: no dejes ahí nada importante."}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>Cancelar</button>
          <button type="button" className="btn-primary" disabled={!img || busy} onClick={() => void save()}>{busy ? "Preparando…" : round ? "Usar foto" : "Usar imagen"}</button>
        </div>
      </div>
    </Modal>
  );
}
