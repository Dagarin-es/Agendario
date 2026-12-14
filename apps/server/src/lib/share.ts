import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import PDFDocument from "pdfkit";
import { shareGroups, shareText, type ContactDetail, type ShareGroup } from "@agendario/shared";
import { toVCard } from "./vcard.js";

/**
 * Compartir un contacto con los datos elegidos: ficha en PDF o tarjeta de contacto (.vcf).
 * Solo sale lo marcado: nada más del contacto viaja en el fichero.
 */

const fontDir = join(dirname(createRequire(import.meta.url).resolve("dejavu-fonts-ttf/package.json")), "ttf");
const REGULAR = join(fontDir, "DejaVuSans.ttf");
const BOLD = join(fontDir, "DejaVuSans-Bold.ttf");
/** La fuente no tiene emojis: se quitan para que no salgan cuadros */
const clean = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu, "").replace(/\r/g, "");

export function shareFileName(c: ContactDetail, keys: Set<string>) {
  const name = keys.has("name") ? c.displayName.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 60) : "";
  return name || "Contacto";
}

const chosen = (c: ContactDetail, keys: Set<string>): ShareGroup[] =>
  shareGroups(c)
    .map((g) => ({ ...g, options: g.options.filter((o) => keys.has(o.key) && o.key !== "name" && o.key !== "photo") }))
    .filter((g) => g.options.length);

export function sharePdf(c: ContactDetail, keys: Set<string>, photo: Buffer | null, cover: Buffer | null = null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, font: REGULAR, info: { Title: shareFileName(c, keys), Creator: "Agendario" } });
    const chunks: Buffer[] = [];
    doc.on("data", (d: Buffer) => chunks.push(d));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = 48;
    const width = doc.page.width - left * 2;
    // Cabecera: la portada del contacto (3:1) o, si no la tiene, una banda índigo
    const name = clean(keys.has("name") ? c.displayName : "Contacto");
    const band = cover ? Math.round(doc.page.width / 3) : 150;
    if (cover) {
      doc.save();
      doc.rect(0, 0, doc.page.width, band).clip();
      doc.image(cover, 0, 0, { cover: [doc.page.width, band], align: "center", valign: "center" });
      doc.restore();
    } else doc.rect(0, 0, doc.page.width, band).fill("#4338ca");
    // La foto (o la inicial) va centrada en la banda; con portada, montada sobre su borde inferior
    const cx = left + 42;
    const cy = cover ? band : 75;
    if (cover) doc.circle(cx, cy, 45).fill("#ffffff");
    if (photo) {
      doc.save();
      doc.circle(cx, cy, 42).clip();
      doc.image(photo, left, cy - 42, { cover: [84, 84], align: "center", valign: "center" });
      doc.restore();
    } else {
      doc.circle(cx, cy, 42).fill("#e0e7ff");
      doc.font(BOLD).fontSize(34).fillColor("#3730a3").text(clean(name).slice(0, 1).toUpperCase(), left, cy - 20, { width: 84, align: "center", lineBreak: false });
    }
    const tx = left + 104;
    const sub = [keys.has("jobTitle") ? c.jobTitle : "", keys.has("organization") ? c.organization : ""].filter(Boolean).join(" · ");
    doc.font(BOLD).fontSize(22).fillColor(cover ? "#0f172a" : "#ffffff");
    const h = Math.min(doc.heightOfString(name, { width: width - 104 }), 56);
    const top = cover ? band + 10 : 75 - (h + (sub ? 18 : 0)) / 2;
    doc.text(name, tx, top, { width: width - 104, height: 56, ellipsis: true });
    if (sub) doc.font(REGULAR).fontSize(12).fillColor(cover ? "#475569" : "#e0e7ff").text(clean(sub), tx, top + h + 4, { width: width - 104, height: 16, ellipsis: true });

    doc.x = left;
    doc.y = cover ? Math.max(band + 66, top + h + (sub ? 34 : 16)) : 178;
    for (const g of chosen(c, keys)) {
      const options = g.options.filter((o) => o.key !== "jobTitle" && o.key !== "organization");
      if (!options.length) continue;
      if (doc.y > doc.page.height - 130) doc.addPage();
      doc.font(BOLD).fontSize(10).fillColor("#4338ca").text((g.id === "private" ? "Privado" : g.title).toUpperCase(), left, doc.y, { width });
      doc.moveTo(left, doc.y + 3).lineTo(left + width, doc.y + 3).lineWidth(0.7).strokeColor("#c7d2fe").stroke();
      doc.y += 11;
      for (const o of options) {
        if (doc.y > doc.page.height - 100) doc.addPage();
        doc.font(REGULAR).fontSize(9).fillColor("#64748b").text(clean(o.label), left, doc.y, { width });
        const link = o.key.startsWith("phone:") ? `tel:${o.value.replace(/[^\d+]/g, "")}` : o.key.startsWith("email:") ? `mailto:${o.value}` : o.key.startsWith("url:") ? (/^https?:\/\//i.test(o.value) ? o.value : `https://${o.value}`) : null;
        doc.font(REGULAR).fontSize(12).fillColor("#0f172a").text(clean(o.value), left, doc.y + 1, { width, link, underline: false });
        doc.y += 9;
      }
      doc.y += 6;
    }
    if (doc.y > doc.page.height - 90) doc.addPage();
    doc.font(REGULAR).fontSize(8).fillColor("#94a3b8").text("Enviado con Agendario", left, doc.page.height - 70, { width, align: "center", lineBreak: false });
    doc.end();
  });
}

export function shareVcf(c: ContactDetail, keys: Set<string>, photo: Buffer | null) {
  const by = <T extends { id?: string }>(prefix: string, list: T[]) => list.filter((x, i) => keys.has(`${prefix}:${x.id ?? i}`));
  const named = keys.has("name");
  // Notas y lo privado marcado, juntos en la nota de la tarjeta (junto con las fechas, que no tienen campo propio)
  const extraKeys = new Set([...keys].filter((k) => k === "interactions" || k === "gifts" || k === "tastes" || k.startsWith("date:")));
  const notes = [keys.has("notes") ? c.notes.trim() : "", extraKeys.size ? shareText(c, extraKeys) : ""].filter(Boolean).join("\n\n");
  const phones = by("phone", c.phones);
  const emails = by("email", c.emails);
  const fallback = named ? c.displayName : (phones[0]?.value ?? emails[0]?.value ?? "Contacto");
  return toVCard({
    id: c.id,
    displayName: fallback,
    givenName: named ? c.givenName : "",
    familyName: named ? c.familyName : "",
    nickname: keys.has("nickname") ? c.nickname : "",
    organization: keys.has("organization") ? c.organization : "",
    jobTitle: keys.has("jobTitle") ? c.jobTitle : "",
    birthday: keys.has("birthday") ? c.birthday : null,
    phones,
    emails,
    urls: by("url", c.urls),
    addresses: by("address", c.addresses),
    notes,
    photoJpeg: photo,
    updatedAt: new Date(c.updatedAt),
  }, "3.0");
}
