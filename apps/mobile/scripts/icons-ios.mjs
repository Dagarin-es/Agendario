// Genera el icono, uno por cada tema de color (la app lo pone al elegir el tema en Ajustes → Apariencia) y la pantalla de inicio de la app de iPad (los de Android los hace icons.mjs).
// Uso: node --experimental-strip-types apps/mobile/scripts/icons-ios.mjs  (desde la raíz del monorepo)
// iOS redondea el icono él mismo: va cuadrado, a sangre y sin transparencia.
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { themeDefs, themeIconArt, themeIconSvg } from "../../../packages/shared/src/themes.ts";

const assets = join(dirname(fileURLToPath(import.meta.url)), "../ios/App/App/Assets.xcassets");
const theme = themeDefs.indigo;
const BG = theme.palette[700];

const icon = (t, out) => {
  const bg = t.palette[700];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${bg}"/><g transform="translate(48 48) scale(0.92) translate(-50 -50.5)">${themeIconArt(t)}</g></svg>`;
  return sharp(Buffer.from(svg), { density: 1200 }).resize(1024, 1024).flatten({ background: bg }).png().toFile(out);
};
await icon(theme, join(assets, "AppIcon.appiconset/AppIcon-512@2x.png"));
// Los nombres («Icono-<tema>») los usa SistemaPlugin.swift
for (const [name, def] of Object.entries(themeDefs)) {
  if (def === theme) continue;
  const dir = join(assets, `Icono-${name}.appiconset`);
  mkdirSync(dir, { recursive: true });
  await icon(def, join(dir, "icono.png"));
  writeFileSync(join(dir, "Contents.json"), JSON.stringify({ images: [{ filename: "icono.png", idiom: "universal", platform: "ios", size: "1024x1024" }], info: { author: "xcode", version: 1 } }, null, 2) + "\n");
}

// Una sola imagen cuadrada que cubre la pantalla en cualquier orientación, con el dibujo en el centro
const size = 2732;
const art = await sharp(Buffer.from(themeIconSvg(theme)), { density: 1200 }).resize(460, 460).png().toBuffer();
await sharp({ create: { width: size, height: size, channels: 3, background: BG } })
  .composite([{ input: art, gravity: "center" }]).png({ compressionLevel: 9 }).toFile(join(assets, "Splash.imageset/splash.png"));
console.log("iconos y pantalla de inicio de iOS generados");
