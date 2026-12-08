// Icono de Lite: la libreta de Agendario en coral sobre chocolate, con una banda ámbar «LITE» en la esquina.
// Uso (desde la raíz del repositorio): node lite/scripts/iconos.mjs
import sharp from "sharp";
import { mkdirSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const res = join(dirname(fileURLToPath(import.meta.url)), "../android/app/src/main/res");
const BG = "#4A2114";
const HOJA = "#FB7A59";
const CLARA = "#FFF8F1";
const art = `
<rect x="22" y="16" width="44" height="64" rx="6" fill="${HOJA}"/>
<rect x="66" y="20" width="12" height="14" rx="3" fill="#FBBF24"/>
<rect x="66" y="38" width="12" height="14" rx="3" fill="#FFCBB3"/>
<rect x="66" y="56" width="12" height="14" rx="3" fill="${CLARA}"/>
<circle cx="44" cy="36" r="8" fill="${CLARA}"/>
<path d="M30 60 Q44 44 58 60 Z" fill="${CLARA}"/>
<path d="M50 78 L68 60 L73 65 L55 83 L48 85 Z" fill="#FBBF24" stroke="#2A1209" stroke-width="1.8" stroke-linejoin="round"/>`;
const banda = (d) => `<g transform="translate(48 48) rotate(-45)"><rect x="-80" y="${-d - 9}" width="160" height="18" fill="#FBBF24"/>
<text x="0" y="${-d + 4.8}" text-anchor="middle" font-family="DejaVu Sans,Arial" font-weight="bold" font-size="13" letter-spacing="1.3" fill="#3A1D12">LITE</text></g>`;
const dibujo = (round) =>
  (round ? `<g transform="translate(48 48) scale(.82) translate(-49 -50)">${art}</g>` : art) + banda(round ? 33 : 38);
const svg = (box, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}">${inner}</svg>`;
const legacy = (round) => {
  const forma = round ? `<circle cx="48" cy="48" r="48"` : `<rect width="96" height="96" rx="22"`;
  return svg(96, `<clipPath id="c">${forma}/></clipPath><g clip-path="url(#c)">${forma} fill="${BG}"/>${dibujo(round)}</g>`);
};
// Icono adaptativo: lo visible son los 72 centrales de 108
const primerPlano = svg(108, `<g transform="translate(18 18) scale(.75)">${dibujo(true)}</g>`);
const mono = svg(108, `<g transform="translate(54 54) scale(.62) translate(-50 -50.5)">
<mask id="m"><rect width="96" height="96" fill="#fff"/><circle cx="44" cy="36" r="8" fill="#000"/><path d="M30 60 Q44 44 58 60 Z" fill="#000"/>
<path d="M50 78 L68 60 L73 65 L55 83 L48 85 Z" fill="#000" stroke="#000" stroke-width="5"/></mask>
<g fill="#fff"><rect x="22" y="16" width="44" height="64" rx="6" mask="url(#m)"/>
<rect x="66" y="20" width="12" height="14" rx="3"/><rect x="66" y="38" width="12" height="14" rx="3"/><rect x="66" y="56" width="12" height="14" rx="3" mask="url(#m)"/>
<path d="M50 78 L68 60 L73 65 L55 83 L48 85 Z"/></g></g>`);
// Pantalla de arranque (Android 12+): solo la libreta, sin banda (el sistema la recorta en círculo)
const arranque = svg(108, `<g transform="translate(54 54) scale(.62) translate(-50 -50.5)">${art}</g>`);

// El mismo dibujo, para verlo dentro de la app (cuadrado en «Acerca de», redondo en el botón del menú)
const web = join(dirname(fileURLToPath(import.meta.url)), "../../apps/web/src/assets");
mkdirSync(web, { recursive: true });
writeFileSync(join(web, "lite-icono.svg"), legacy(false));
writeFileSync(join(web, "lite-icono-redondo.svg"), legacy(true).replaceAll('id="c"', 'id="r"').replaceAll("url(#c)", "url(#r)"));

const png = (s, size, out) => sharp(Buffer.from(s), { density: 600 }).resize(size, size).png().toFile(out);
for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = join(res, `mipmap-${d}`);
  mkdirSync(dir, { recursive: true });
  await png(legacy(false), 48 * k, join(dir, "ic_launcher.png"));
  await png(legacy(true), 48 * k, join(dir, "ic_launcher_round.png"));
  await png(primerPlano, 108 * k, join(dir, "ic_launcher_foreground.png"));
  await png(mono, 108 * k, join(dir, "ic_launcher_monochrome.png"));
  await png(arranque, 240 * k, join(dir, "ic_splash.png"));
}
const adaptativo = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
mkdirSync(join(res, "mipmap-anydpi-v26"), { recursive: true });
writeFileSync(join(res, "mipmap-anydpi-v26/ic_launcher.xml"), adaptativo);
writeFileSync(join(res, "mipmap-anydpi-v26/ic_launcher_round.xml"), adaptativo);
writeFileSync(join(res, "values/ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);

for (const dir of readdirSync(res).filter((d) => d.startsWith("drawable"))) {
  const f = join(res, dir, "splash.png");
  if (!existsSync(f)) continue;
  const { width, height } = await sharp(f).metadata();
  const s = Math.round(Math.min(width, height) * 0.38);
  const icon = await sharp(Buffer.from(legacy(false)), { density: 600 }).resize(s, s).png().toBuffer();
  const out = await sharp({ create: { width, height, channels: 4, background: BG } }).composite([{ input: icon, gravity: "center" }]).png().toBuffer();
  writeFileSync(f, out);
}
