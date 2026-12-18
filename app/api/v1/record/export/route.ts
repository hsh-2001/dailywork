import db from "@/db/db";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { getUserRecordPage } from "@/services/record.server";
import type { IRecordResponse } from "@/shares/dtos/record/recordResponse";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

type Filters = {
  dateFrom?: string;
  dateTo?: string;
  project?: string;
  bookingStatus?: string;
  submitStatus?: string;
};

const clean = (value: unknown) => String(value ?? "-").normalize("NFKD").replace(/[^\x20-\x7E]/g, "?").trim() || "-";
const duration = (minutes: number | null) => minutes == null ? "-" : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
const colors = {
  ink: rgb(0.12, 0.18, 0.27),
  muted: rgb(0.39, 0.45, 0.54),
  line: rgb(0.88, 0.90, 0.93),
  paper: rgb(1, 1, 1),
  canvas: rgb(0.96, 0.97, 0.98),
  navy: rgb(0.10, 0.17, 0.28),
  blue: rgb(0.20, 0.40, 0.72),
  paleBlue: rgb(0.91, 0.94, 0.98),
  green: rgb(0.12, 0.43, 0.31),
  paleGreen: rgb(0.88, 0.95, 0.91),
  amber: rgb(0.56, 0.35, 0.08),
  paleAmber: rgb(0.98, 0.94, 0.84),
};

function wrapText(value: unknown, font: PDFFont, size: number, maxWidth: number) {
  const words = clean(value).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    let remaining = word;
    while (remaining) {
      const candidate = line ? `${line} ${remaining}` : remaining;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        remaining = "";
      } else if (line) {
        lines.push(line);
        line = "";
      } else {
        // Split unusually long words so they remain inside the column.
        let end = remaining.length;
        while (end > 1 && font.widthOfTextAtSize(remaining.slice(0, end), size) > maxWidth) end--;
        lines.push(remaining.slice(0, end));
        remaining = remaining.slice(end);
      }
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["-"];
}

const filterDescription = (filters: Filters) => [
  filters.dateFrom && `From ${filters.dateFrom}`,
  filters.dateTo && `Through ${filters.dateTo}`,
  filters.project && `Project: ${filters.project}`,
  filters.bookingStatus && `Booking: ${filters.bookingStatus.replaceAll("_", " ")}`,
  filters.submitStatus && `Submission: ${filters.submitStatus.replaceAll("_", " ")}`,
].filter(Boolean).join("   |   ") || "All work logs";

function exportFilename(filters: Filters) {
  const dateRange = filters.dateFrom && filters.dateTo
    ? `${filters.dateFrom}-to-${filters.dateTo}`
    : filters.dateFrom
      ? `from-${filters.dateFrom}`
      : filters.dateTo
        ? `to-${filters.dateTo}`
        : null;
  return `ot-work-log${dateRange ? `-${dateRange}` : ""}.pdf`;
}

function statusStyle(value: string) {
  if (["BOOKED", "APPROVED", "SUBMITTED"].includes(value)) return { background: colors.paleGreen, text: colors.green };
  if (["CANCELLED", "REJECTED"].includes(value)) return { background: rgb(0.98, 0.89, 0.88), text: rgb(0.62, 0.20, 0.18) };
  return { background: colors.paleAmber, text: colors.amber };
}

async function makePdf(records: IRecordResponse[], filters: Filters) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("OT Work Log");
  pdf.setSubject("Filtered overtime work log export");
  pdf.setCreator("Daily Work");
  pdf.setProducer("Daily Work");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [842, 595];
  const margin = 36;
  const tableWidth = pageSize[0] - margin * 2;
  const columns = [
    { label: "DATE", width: 72 }, { label: "TIME", width: 86 }, { label: "DURATION", width: 68 },
    { label: "PROJECT", width: 122 }, { label: "TASK / NOTE", width: 205 },
    { label: "BOOKING", width: 91 }, { label: "SUBMISSION", width: 126 },
  ];
  const rows = records.map((record) => {
    const values = [
      [clean(record.workDate)],
      [record.endTime ? `${new Date(record.startTime).toISOString().slice(11, 16)} - ${new Date(record.endTime).toISOString().slice(11, 16)}` : `${new Date(record.startTime).toISOString().slice(11, 16)} - Open`],
      [duration(record.totalMinutes)],
      wrapText((record.projects?.length ? record.projects : record.project ? [record.project] : []).join(", "), regular, 8.5, columns[3].width - 14),
      wrapText([record.task, record.note && `Note: ${record.note}`].filter(Boolean).join("  |  ") || "-", regular, 8.5, columns[4].width - 14),
      [record.bookingStatus.replaceAll("_", " ")],
      [record.submitStatus.replaceAll("_", " ")],
    ];
    const contentLines = Math.max(...values.map((value) => value.length));
    // Keep each visual segment within a page while preserving every wrapped line.
    const linesPerSegment = 22;
    const segments = Array.from({ length: Math.ceil(contentLines / linesPerSegment) }, (_, segmentIndex) => ({
      values: values.map((valueLines) => valueLines.slice(segmentIndex * linesPerSegment, (segmentIndex + 1) * linesPerSegment)),
      height: Math.max(34, Math.min(linesPerSegment, contentLines - segmentIndex * linesPerSegment) * 11 + 15),
      record,
    }));
    return segments;
  });
  const segments = rows.flat();
  const rowsPerPages: typeof segments[] = [];
  let pageRows: typeof segments = [];
  let usedHeight = 0;
  let pageIndex = 0;
  for (const row of segments) {
    const pageCapacity = pageIndex === 0 ? 278 : 430;
    if (pageRows.length && usedHeight + row.height > pageCapacity) {
      rowsPerPages.push(pageRows);
      pageRows = [];
      usedHeight = 0;
      pageIndex += 1;
    }
    pageRows.push(row);
    usedHeight += row.height;
  }
  if (pageRows.length || rowsPerPages.length === 0) rowsPerPages.push(pageRows);

  const totalMinutes = records.reduce((total, record) => total + (record.totalMinutes ?? 0), 0);
  const description = filterDescription(filters);
  const tableHeaderHeight = 25;
  const drawPageHeader = (page: PDFPage, pageIndex: number) => {
    const [width, height] = pageSize;
    let tableTop: number;
    if (pageIndex === 0) {
      tableTop = 344;
      page.drawRectangle({ x: 0, y: height - 92, width, height: 92, color: colors.navy });
      page.drawRectangle({ x: margin, y: height - 59, width: 31, height: 31, color: colors.blue });
      page.drawText("DW", { x: margin + 5, y: height - 49, size: 11, font: bold, color: colors.paper });
      page.drawText("OVERTIME WORK LOG", { x: margin + 43, y: height - 43, size: 17, font: bold, color: colors.paper });
      page.drawText("Filtered hours and work entries", { x: margin + 43, y: height - 63, size: 9, font: regular, color: rgb(0.81, 0.85, 0.90) });
      page.drawText(`${records.length} ${records.length === 1 ? "ENTRY" : "ENTRIES"}`, { x: width - 154, y: height - 40, size: 8, font: bold, color: rgb(0.81, 0.85, 0.90) });
      page.drawText(`PAGE 1 OF ${rowsPerPages.length}`, { x: width - 154, y: height - 59, size: 8, font: bold, color: colors.paper });

      const cardY = height - 157;
      const cardWidth = (tableWidth - 20) / 3;
      const cards = [
        { label: "TOTAL HOURS", value: duration(totalMinutes), accent: colors.blue },
        { label: "WORK ENTRIES", value: records.length.toLocaleString("en-US"), accent: colors.green },
        { label: "REPORT DATE", value: new Date().toISOString().slice(0, 10), accent: colors.amber },
      ];
      cards.forEach((card, index) => {
        const x = margin + index * (cardWidth + 10);
        page.drawRectangle({ x, y: cardY, width: cardWidth, height: 48, color: colors.canvas, borderColor: colors.line, borderWidth: 0.7 });
        page.drawRectangle({ x, y: cardY, width: 3, height: 48, color: card.accent });
        page.drawText(card.label, { x: x + 13, y: cardY + 29, size: 7, font: bold, color: colors.muted });
        page.drawText(card.value, { x: x + 13, y: cardY + 10, size: 13, font: bold, color: colors.ink });
      });
      page.drawText("FILTERS", { x: margin, y: height - 183, size: 7, font: bold, color: colors.muted });
      const filterLines = wrapText(description, regular, 8, tableWidth).slice(0, 2);
      filterLines.forEach((line, index) => page.drawText(line, { x: margin, y: height - 198 - index * 11, size: 8, font: regular, color: colors.ink }));
    } else {
      tableTop = height - 82;
      page.drawRectangle({ x: 0, y: height - 58, width, height: 58, color: colors.navy });
      page.drawText("OT WORK LOG  |  CONTINUED", { x: margin, y: height - 36, size: 11, font: bold, color: colors.paper });
      page.drawText(`${records.length} ENTRIES  |  PAGE ${pageIndex + 1} OF ${rowsPerPages.length}`, { x: width - 230, y: height - 36, size: 8, font: bold, color: rgb(0.81, 0.85, 0.90) });
    }
    page.drawRectangle({ x: margin, y: tableTop - tableHeaderHeight, width: tableWidth, height: tableHeaderHeight, color: colors.paleBlue });
    let columnX = margin;
    for (const column of columns) {
      page.drawText(column.label, { x: columnX + 7, y: tableTop - 16, size: 7, font: bold, color: colors.blue });
      columnX += column.width;
    }
    return tableTop;
  };

  rowsPerPages.forEach((pageRows, pageIndex) => {
    const page = pdf.addPage(pageSize);
    page.drawRectangle({ x: 0, y: 0, width: pageSize[0], height: pageSize[1], color: colors.paper });
    const tableTop = drawPageHeader(page, pageIndex);
    let top = tableTop - tableHeaderHeight;
    pageRows.forEach(({ values, height }, rowIndex) => {
      const bottom = top - height;
      page.drawRectangle({ x: margin, y: bottom, width: tableWidth, height, color: rowIndex % 2 === 0 ? colors.paper : colors.canvas, borderColor: colors.line, borderWidth: 0.45 });
      let columnX = margin;
      values.forEach((valueLines, columnIndex) => {
        const column = columns[columnIndex];
        const isStatus = columnIndex === 5 || columnIndex === 6;
        valueLines.forEach((line, lineIndex) => {
          const style = isStatus ? statusStyle(pageRows[rowIndex].record[columnIndex === 5 ? "bookingStatus" : "submitStatus"]) : null;
          const font = columnIndex === 2 ? bold : regular;
          const y = top - 14 - lineIndex * 10;
          if (style && lineIndex === 0) {
            const textWidth = Math.min(font.widthOfTextAtSize(line, 7) + 10, column.width - 8);
            page.drawRectangle({ x: columnX + 5, y: y - 3, width: textWidth, height: 14, color: style.background });
            page.drawText(line, { x: columnX + 10, y, size: 7, font, color: style.text, maxWidth: column.width - 14 });
          } else {
            page.drawText(line, { x: columnX + 7, y, size: columnIndex === 2 ? 8.5 : 8, font, color: colors.ink, maxWidth: column.width - 12 });
          }
        });
        columnX += column.width;
      });
      top = bottom;
    });
    page.drawLine({ start: { x: margin, y: 31 }, end: { x: pageSize[0] - margin, y: 31 }, thickness: 0.7, color: colors.line });
    page.drawText("Daily Work  |  OT Work Log", { x: margin, y: 17, size: 7, font: regular, color: colors.muted });
    page.drawText(`${records.length.toLocaleString("en-US")} entries  |  ${duration(totalMinutes)} total`, { x: pageSize[0] - margin - 170, y: 17, size: 7, font: regular, color: colors.muted });
  });
  return pdf.save();
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const body = await request.json().catch(() => null) as { filters?: Filters; sendToTelegram?: boolean } | null;
    const filters = body?.filters ?? {};
    if ((filters.dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) ||
      (filters.dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) ||
      (filters.dateFrom && Number.isNaN(Date.parse(`${filters.dateFrom}T00:00:00Z`))) ||
      (filters.dateTo && Number.isNaN(Date.parse(`${filters.dateTo}T00:00:00Z`))) ||
      (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) ||
      (filters.bookingStatus && !["PENDING", "BOOKED", "CANCELLED"].includes(filters.bookingStatus)) ||
      (filters.submitStatus && !["NOT_SUBMITTED", "SUBMITTED", "APPROVED", "REJECTED"].includes(filters.submitStatus))) {
      return ApiResponse.failed("Invalid work log filters", "INVALID_INPUT", 400);
    }
    const applied = {
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      project: filters.project?.trim() || undefined,
      bookingStatus: filters.bookingStatus,
      submitStatus: filters.submitStatus,
    };
    const records: IRecordResponse[] = [];
    for (let page = 1; page <= 1000; page++) {
      const result = await getUserRecordPage(user.id, { ...applied, page, pageSize: 100 });
      records.push(...result.data);
      if (result.data.length < 100) break;
    }
    const pdf = await makePdf(records, applied);
    const pdfBuffer = Uint8Array.from(pdf).buffer;
    const filename = exportFilename(applied);
    if (body?.sendToTelegram) {
      const [settings] = await db.select({ chatId: waterReminderSettingsTable.telegramChatId, enabled: waterReminderSettingsTable.telegramEnabled })
        .from(waterReminderSettingsTable).where(eq(waterReminderSettingsTable.userId, user.id)).limit(1);
      const chatId = settings?.chatId?.trim();
      const apiToken = process.env.TELEGRAM_API_TOKEN;
      const apiCenter = process.env.API_CENTER;
      if (!settings?.enabled || !chatId) return ApiResponse.failed("Enable Telegram delivery and save a chat destination in Telegram settings first.", "TELEGRAM_NOT_CONFIGURED", 503);
      if (!apiToken || !apiCenter) return ApiResponse.failed("Telegram PDF delivery is not configured on the server.", "TELEGRAM_NOT_CONFIGURED", 503);
      let endpoint: URL;
      try {
        const baseUrl = new URL(apiCenter);
        if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) throw new Error("Invalid API Center URL");
        endpoint = new URL("/telegram/send-document", baseUrl);
      } catch {
        return ApiResponse.failed("The server Telegram endpoint is invalid.", "INVALID_TELEGRAM_ENDPOINT", 500);
      }
      const form = new FormData();
      form.set("chatId", chatId);
      form.set("document", new Blob([pdfBuffer], { type: "application/pdf" }), filename);
      form.set("caption", `OT work log PDF (${records.length} filtered entries)`);
      const telegramResponse = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      const result = await telegramResponse.json().catch(() => null) as { ok?: boolean; error?: string; details?: string } | null;
      if (!telegramResponse.ok || !result?.ok) {
        console.error("Unable to send OT work log PDF through API Center", { status: telegramResponse.status, error: result?.error, details: result?.details });
        const detail = result?.details || result?.error;
        return ApiResponse.failed(detail ? `Telegram could not send the PDF: ${detail}` : "Telegram could not send the PDF. Check the bot and destination settings.", "TELEGRAM_SEND_FAILED", 502);
      }
      return ApiResponse.success({ sent: true });
    }
    return new Response(pdfBuffer, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Unable to export OT work logs", error);
    return ApiResponse.failed("Unable to export work logs", "EXPORT_FAILED", 500);
  }
}
