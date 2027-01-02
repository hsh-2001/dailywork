import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { getUserRecordPage } from "@/modules/overtime/services/record.server";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import { getWaterTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import type { NextRequest } from "next/server";

type Filters = {
  dateFrom?: string;
  dateTo?: string;
  project?: string;
  bookingStatus?: string;
  submitStatus?: string;
};

function csvCell(value: string) {
  const safeValue = /^[\s]*[=+@-]/u.test(value) ? `'${value}` : value;
  return `"${safeValue.replaceAll('"', '""')}"`;
}

const duration = (minutes: number | null) => minutes == null ? "-" : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
const clockTime = (value: string | null) => value ? new Date(value).toISOString().slice(11, 16) : "Open";

function exportFilename(filters: Filters) {
  const dateRange = filters.dateFrom && filters.dateTo
    ? `${filters.dateFrom}-to-${filters.dateTo}`
    : filters.dateFrom
      ? `from-${filters.dateFrom}`
      : filters.dateTo
        ? `to-${filters.dateTo}`
        : null;
  return `ot-record${dateRange ? `-${dateRange}` : ""}.csv`;
}

function createCsv(records: IRecordResponse[]) {
  const rows = [
    ["Date", "Time", "Duration", "Projects", "Task", "Note", "Booking status", "Submission status"],
    ...records.map((record) => [
      record.workDate,
      `${clockTime(record.startTime)} - ${clockTime(record.endTime)}`,
      duration(record.totalMinutes),
      (record.projects?.length ? record.projects : record.project ? [record.project] : []).join(", ") || "-",
      record.task ?? "",
      record.note ?? "",
      record.bookingStatus.replaceAll("_", " "),
      record.submitStatus.replaceAll("_", " "),
    ]),
  ];
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "overtime", "view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const parsedBody = await readJsonBody(request);
    const body = parsedBody.ok && typeof parsedBody.value === "object" && parsedBody.value !== null
      ? parsedBody.value as { filters?: Filters; sendToTelegram?: boolean }
      : null;
    const filters = body?.filters ?? {};
    if ((filters.dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)) ||
      (filters.dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)) ||
      (filters.dateFrom && Number.isNaN(Date.parse(`${filters.dateFrom}T00:00:00Z`))) ||
      (filters.dateTo && Number.isNaN(Date.parse(`${filters.dateTo}T00:00:00Z`))) ||
      (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) ||
      (filters.bookingStatus && !["PENDING", "BOOKED", "CANCELLED"].includes(filters.bookingStatus)) ||
      (filters.submitStatus && !["NOT_SUBMITTED", "SUBMITTED", "APPROVED", "REJECTED"].includes(filters.submitStatus))) {
      return ApiResponse.failed("Invalid OT Record filters", "INVALID_INPUT", 400);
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
    if (records.length === 0) return ApiResponse.failed("There are no OT Records to export for these filters.", "NO_RECORDS", 404);

    const csv = createCsv(records);
    const filename = exportFilename(applied);
    if (body?.sendToTelegram) {
      const settings = await getWaterTrackingConfig(user.id);
      const chatId = settings.telegramChatId?.trim();
      const apiToken = process.env.TELEGRAM_API_TOKEN;
      const apiCenter = process.env.API_CENTER;
      if (!settings.telegramEnabled || !chatId) return ApiResponse.failed("Enable Telegram delivery and save a chat destination in Telegram settings first.", "TELEGRAM_NOT_CONFIGURED", 503);
      if (!apiToken || !apiCenter) return ApiResponse.failed("Telegram CSV delivery is not configured on the server.", "TELEGRAM_NOT_CONFIGURED", 503);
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
      form.set("document", new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
      form.set("caption", `OT Record CSV (${records.length} filtered entries)`);
      const telegramResponse = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}` },
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      const result = await telegramResponse.json().catch(() => null) as { ok?: boolean; error?: string; details?: string } | null;
      if (!telegramResponse.ok || !result?.ok) {
        console.error("Unable to send OT Record CSV through API Center", { status: telegramResponse.status, error: result?.error, details: result?.details });
        const detail = result?.details || result?.error;
        return ApiResponse.failed(detail ? `Telegram could not send the CSV: ${detail}` : "Telegram could not send the CSV. Check the bot and destination settings.", "TELEGRAM_SEND_FAILED", 502);
      }
      return ApiResponse.success({ sent: true });
    }
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Unable to export OT Records", error);
    return ApiResponse.failed("Unable to export OT Records", "EXPORT_FAILED", 500);
  }
}
