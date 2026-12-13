// Genera iconos adaptativos (con monocromo para iconos temáticos de Android 13+) y splash.
// Uso: node --experimental-strip-types apps/mobile/scripts/icons.mjs [--beta]  (desde la raíz del monorepo)
// Con --beta pone en todos los iconos una banda amarilla abajo que dice «BETA» (como la de Agendario Lite).
// Lo hace solo la compilación de GitHub Actions de las betas; los iconos del repositorio son los normales.
// Además del icono por defecto (índigo), genera uno por tema de color (ic_launcher_<tema>), que la app
// activa con un activity-alias al elegir el tema en Ajustes → Apariencia.
import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const res = join(here, "../android/app/src/main/res");
const BG = "#4338CA";
const BETA = process.argv.includes("--beta");
// Banda «BETA» amarilla en la parte inferior, a lo ancho de todo el icono (el dibujo se sube un poco para dejarle sitio).
// En el icono adaptable (viewBox 108) la zona visible es la central (18..90); la banda se recorta con la forma del launcher.
const bandText = (x, y, size, spacing, fill) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="DejaVu Sans,Arial" font-weight="bold" font-size="${size}" letter-spacing="${spacing}" fill="${fill}">BETA</text>`;
const ribbonFg = BETA ? `<rect x="0" y="71" width="108" height="40" fill="#FBBF24"/>${bandText(54, 83, 10, 1, "#3A1D12")}` : "";
const ribbonMono = BETA ? `<mask id="rb"><rect width="108" height="108" fill="#000"/><rect x="0" y="71" width="108" height="40" fill="#fff"/>${bandText(54, 83, 10, 1, "#000")}</mask><rect width="108" height="108" fill="#fff" mask="url(#rb)"/>` : "";
const ribbonLegacy = (round) => !BETA ? "" : `<rect x="0" y="70" width="96" height="30" fill="#FBBF24"/>${bandText(48, 85, 14, 1.3, "#3A1D12")}`;
const art = `
<rect x="22" y="16" width="44" height="64" rx="6" fill="#fff"/>
<rect x="66" y="20" width="12" height="14" rx="3" fill="#FCD34D"/>
<rect x="66" y="38" width="12" height="14" rx="3" fill="#A5B4FC"/>
<rect x="66" y="56" width="12" height="14" rx="3" fill="#F9A8D4"/>
<circle cx="44" cy="36" r="8" fill="${BG}"/>
<path d="M30 60 Q44 44 58 60 Z" fill="${BG}"/>
<path d="M50 78 L68 60 L73 65 L55 83 L48 85 Z" fill="#FCD34D" stroke="#312E81" stroke-width="1.8" stroke-linejoin="round"/>`;
const mono = `
<mask id="m"><rect width="96" height="96" fill="#fff"/><circle cx="44" cy="36" r="8" fill="#000"/><path d="M30 60 Q44 44 58 60 Z" fill="#000"/>
<path d="M50 78 L68 60 L73 65 L55 83 L48 85 Z" fill="#000" stroke="#000" stroke-width="5"/></mask>
<g fill="#fff"><rect x="22" y="16" width="44" height="64" rx="6" mask="url(#m)"/>
<rect x="66" y="20" width="12" height="14" rx="3"/><rect x="66" y="38" width="12" height="14" rx="3"/><rect x="66" y="56" width="12" height="14" rx="3" mask="url(#m)"/>
<path d="M50 78 L68 60 L73 65 L55 83 L48 85 Z"/></g>`;
const fg = (inner, scale = 0.78, ribbon = ribbonFg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(54 ${BETA && ribbon ? 47 : 54}) scale(${BETA && ribbon ? scale * 0.88 : scale}) translate(-50 -50.5)">${inner}</g>${ribbon}</svg>`;
const clip = (round) => `<clipPath id="k">${round ? `<circle cx="48" cy="48" r="48"/>` : `<rect width="96" height="96" rx="22"/>`}</clipPath>`;
const legacy = (round) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${clip(round)}<g clip-path="url(#k)">${round ? `<circle cx="48" cy="48" r="48" fill="${BG}"/>` : `<rect width="96" height="96" rx="22" fill="${BG}"/>`}<g transform="translate(48 ${BETA ? 41 : 48}) scale(${(round ? 0.82 : 0.92) * (BETA ? 0.84 : 1)}) translate(-50 -50.5)">${art}</g>${ribbonLegacy(round)}</g></svg>`;

const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const png = (svg, size, out) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png().toFile(out);

for (const [d, k] of Object.entries(dens)) {
  const dir = join(res, `mipmap-${d}`);
  mkdirSync(dir, { recursive: true });
  await png(legacy(false), 48 * k, join(dir, "ic_launcher.png"));
  await png(legacy(true), 48 * k, join(dir, "ic_launcher_round.png"));
  await png(fg(art), 108 * k, join(dir, "ic_launcher_foreground.png"));
  await png(fg(mono, 0.78, ribbonMono), 108 * k, join(dir, "ic_launcher_monochrome.png"));
  // Icono del splash de Android 12+ (240dp con el dibujo dentro del círculo de 160dp)
  await png(fg(art, 0.62, ""), 240 * k, join(dir, "ic_splash.png"));
}
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
writeFileSync(join(res, "mipmap-anydpi-v26/ic_launcher.xml"), adaptive);
writeFileSync(join(res, "mipmap-anydpi-v26/ic_launcher_round.xml"), adaptive);
writeFileSync(join(res, "values/ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);

// Splash clásico (Android < 12)
for (const dir of readdirSync(res).filter((d) => d.startsWith("drawable"))) {
  const f = join(res, dir, "splash.png");
  if (!existsSync(f)) continue;
  const { width, height } = await sharp(f).metadata();
  const s = Math.round(Math.min(width, height) * 0.38);
  const icon = await sharp(Buffer.from(legacy(false)), { density: 600 }).resize(s, s).png().toBuffer();
  await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite([{ input: icon, gravity: "center" }]).png().toFile(f);
}
// Un icono por tema
const { themeDefs, themeIconArt } = await import("../../../packages/shared/src/themes.ts");
const colors = [];
for (const [name, def] of Object.entries(themeDefs)) {
  const bg = def.palette[700];
  const tArt = themeIconArt(def);
  const tLegacy = (round) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${clip(round)}<g clip-path="url(#k)">${round ? `<circle cx="48" cy="48" r="48" fill="${bg}"/>` : `<rect width="96" height="96" rx="22" fill="${bg}"/>`}<g transform="translate(48 ${BETA ? 41 : 48}) scale(${(round ? 0.82 : 0.92) * (BETA ? 0.84 : 1)}) translate(-50 -50.5)">${tArt}</g>${ribbonLegacy(round)}</g></svg>`;
  for (const [d, k] of Object.entries(dens)) {
    const dir = join(res, `mipmap-${d}`);
    await png(tLegacy(false), 48 * k, join(dir, `ic_launcher_${name}.png`));
    await png(tLegacy(true), 48 * k, join(dir, `ic_launcher_${name}_round.png`));
    await png(fg(tArt), 108 * k, join(dir, `ic_launcher_${name}_foreground.png`));
  }
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_bg_${name}"/>
    <foreground android:drawable="@mipmap/ic_launcher_${name}_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
  writeFileSync(join(res, `mipmap-anydpi-v26/ic_launcher_${name}.xml`), xml);
  writeFileSync(join(res, `mipmap-anydpi-v26/ic_launcher_${name}_round.xml`), xml);
  colors.push(`    <color name="ic_bg_${name}">${bg}</color>`);
}
writeFileSync(join(res, "values/ic_theme_colors.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${colors.join("\n")}\n</resources>\n`);
console.log("iconos y splash generados");
