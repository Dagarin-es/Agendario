import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import PDFDocument from "pdfkit";
import { interactionKindLabels, reminderKindLabels, type ProjectDetail } from "@agendario/shared";
import { FLOATING_TZ } from "./ical.js";

/** Informe en PDF de un proyecto: datos, participantes, pendientes y bitácora. */

const fontDir = join(dirname(createRequire(import.meta.url).resolve("dejavu-fonts-ttf/package.json")), "ttf");
const REGULAR = join(fontDir, "DejaVuSans.ttf");
const BOLD = join(fontDir, "DejaVuSans-Bold.ttf");
/** La fuente no tiene emojis: se quitan para que no salgan cuadros */
const clean = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu, "").replace(/\r/g, "");

const day = (iso: string, tz = FLOATING_TZ) => new Date(iso).toLocaleDateString("es-ES", { timeZone: tz, day: "numeric", month: "long", year: "numeric" });
const dayTime = (iso: string) => `${day(iso)}, ${new Date(iso).toLocaleTimeString("es-ES", { timeZone: FLOATING_TZ, hour: "2-digit", minute: "2-digit" })}`;

export const projectFileName = (name: string) => name.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 60) || "Proyecto";

interface Entry { at: number; head: string; title?: string; body: string[]; }

function entriesOf(pr: ProjectDetail): Entry[] {
  const now = Date.now();
  const out: Entry[] = [];
  for (const x of pr.appointments) {
    const when = x.allDay ? day(x.startsAt, "UTC") : dayTime(x.startsAt);
    out.push({
      at: new Date(x.startsAt).getTime(),
      head: `${when} · Cita${new Date(x.startsAt).getTime() > now ? " (próxima)" : ""}`,
      title: x.cancelled ? `${x.title} - CANCELADA` : x.title,
      body: [
        x.cancelled && x.cancelReason ? `Cancelada: ${x.cancelReason}` : "",
        x.contacts.length ? `Con: ${x.contacts.map((k) => k.displayName).join(", ")}` : "",
        x.locationText ? `Lugar: ${x.locationText}` : "",
        x.notes,
        x.result ? `Resultado: ${x.result}` : "",
      ],
    });
  }
  for (const x of pr.interactions) {
    out.push({
      at: new Date(x.occurredAt).getTime(),
      head: `${dayTime(x.occurredAt)} · ${interactionKindLabels[x.kind]}${x.durationMin ? ` (${x.durationMin} min)` : ""}`,
      title: x.contactName,
      body: [x.notes, x.attachments.length ? `Archivos: ${x.attachments.map((f) => f.name).join(", ")}` : ""],
    });
  }
  for (const x of pr.notes) out.push({ at: new Date(x.occurredAt).getTime(), head: `${dayTime(x.occurredAt)} · Nota del proyecto`, body: [x.text] });
  return out.sort((x, y) => y.at - x.at);
}

export function projectPdf(pr: ProjectDetail): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, font: REGULAR, bufferPages: true, info: { Title: projectFileName(pr.name), Creator: "Agendario" } });
    const chunks: Buffer[] = [];
    doc.on("data", (d: Buffer) => chunks.push(d));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = 48;
    const width = doc.page.width - left * 2;
    doc.font(BOLD).fontSize(20).fillColor("#312e81").text(clean(pr.name), left, 48, { width });
    doc.font(REGULAR).fontSize(10).fillColor("#64748b")
      .text(`${pr.closedAt ? `Cerrado el ${day(pr.closedAt)}` : "Abierto"} · Creado el ${day(pr.createdAt)} · Informe del ${day(new Date().toISOString())}`, { width });
    if (pr.description.trim()) doc.moveDown(0.6).fontSize(11).fillColor("#0f172a").text(clean(pr.description.trim()), { width });

    const section = (title: string) => {
      // Que un título no se quede solo al final de la página
      if (doc.y > doc.page.height - 140) doc.addPage();
      doc.moveDown(1.2);
      doc.font(BOLD).fontSize(13).fillColor("#4338ca").text(title, left, doc.y, { width });
      doc.moveTo(left, doc.y + 2).lineTo(left + width, doc.y + 2).lineWidth(0.7).strokeColor("#c7d2fe").stroke();
      doc.moveDown(0.6);
    };

    if (pr.participants.length) {
      section("Participantes");
      doc.font(REGULAR).fontSize(11).fillColor("#0f172a").text(clean(pr.participants.map((x) => x.displayName).join(" · ")), { width });
    }
    const open = pr.reminders.filter((x) => !x.doneAt);
    if (open.length) {
      section("Pendientes");
      for (const x of open) {
        doc.font(REGULAR).fontSize(11).fillColor("#0f172a")
          .text(clean(`• ${x.text.trim() || reminderKindLabels[x.kind]}${x.contact ? ` (${x.contact.displayName})` : ""} — ${dayTime(x.dueAt)}`), { width });
      }
    }
    section("Bitácora");
    const entries = entriesOf(pr);
    if (!entries.length) doc.font(REGULAR).fontSize(11).fillColor("#64748b").text("Todavía no hay nada anotado.", { width });
    for (const e of entries) {
      if (doc.y > doc.page.height - 110) doc.addPage();
      doc.font(REGULAR).fontSize(9).fillColor("#64748b").text(clean(e.head), left, doc.y, { width });
      if (e.title) doc.font(BOLD).fontSize(11).fillColor("#0f172a").text(clean(e.title), { width });
      const body = e.body.filter((x) => x.trim()).join("\n");
      if (body) doc.font(REGULAR).fontSize(10.5).fillColor("#1e293b").text(clean(body), { width });
      doc.moveDown(0.8);
    }

    // Número de página
    const range = doc.bufferedPageRange();
    for (let n = range.start; n < range.start + range.count; n++) {
      doc.switchToPage(n);
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // si no, escribir ahí abajo abriría una página nueva
      doc.font(REGULAR).fontSize(8).fillColor("#94a3b8").text(`${n + 1} / ${range.count}`, left, doc.page.height - 32, { width, align: "right", lineBreak: false });
      doc.page.margins.bottom = bottom;
    }
    doc.end();
  });
}
