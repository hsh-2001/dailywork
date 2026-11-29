import "server-only";

import db from "@/db/db";
import { otRecordTable } from "@/db/tables/ot_records";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { formatTime } from "@/utils/datetime";
import dayjs from "dayjs";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";

const escapeTelegramHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const formatStatusLabel = (status: string) =>
  status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

function formatRecordNotification(
  record: typeof otRecordTable.$inferSelect,
  action: "created" | "updated",
) {
  const duration = record.totalMinutes == null
    ? "In progress"
    : `${Math.floor(record.totalMinutes / 60)}h ${record.totalMinutes % 60}m`;
  const lines = [
    `<b>OVERTIME WORK LOG ${action === "created" ? "CREATED" : "UPDATED"}</b>`,
    "",
    `<b>Date:</b> ${escapeTelegramHtml(dayjs(record.workDate).format("ddd, MMM D, YYYY"))}`,
    `<b>Time:</b> ${escapeTelegramHtml(formatTime(record.startTime.toISOString()))} - ${record.endTime ? escapeTelegramHtml(formatTime(record.endTime.toISOString())) : "<i>In progress</i>"}`,
    `<b>Duration:</b> ${escapeTelegramHtml(duration)}`,
    `<b>Project:</b> ${escapeTelegramHtml(record.project || "—")}`,
    `<b>Task:</b> ${escapeTelegramHtml(record.task || "—")}`,
    `<b>Booking:</b> ${escapeTelegramHtml(formatStatusLabel(record.bookingStatus))}`,
    `<b>Submission:</b> ${escapeTelegramHtml(formatStatusLabel(record.submitStatus))}`,
  ];

  if (record.note) {
    lines.push("", "<b>Note</b>", escapeTelegramHtml(record.note));
  }
  lines.push("", "<i>OT Record</i>");
  return lines.join("\n");
}

export function notifyRecordChange(
  record: typeof otRecordTable.$inferSelect,
  action: "created" | "updated",
  userId: string,
) {
  const token = process.env.TELEGRAM_API_TOKEN;
  const apiCenter = process.env.API_CENTER;
  if (!token || !apiCenter) {
    console.error("Unable to send OT record notification: API_CENTER or TELEGRAM_API_TOKEN is not configured");
    return;
  }

  let endpoint: URL;
  try {
    const baseUrl = new URL(apiCenter);
    if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
      throw new Error("API_CENTER must be an HTTPS URL without embedded credentials.");
    }
    endpoint = new URL("/telegram/send", baseUrl);
  } catch (error) {
    console.error("Unable to send OT record notification: API_CENTER is invalid", error);
    return;
  }

  try {
    const { ctx } = getCloudflareContext();
    ctx.waitUntil((async () => {
      let userChatId: string | null;
      try {
        const [userTelegramSettings] = await db
          .select({ chatId: waterReminderSettingsTable.telegramChatId })
          .from(waterReminderSettingsTable)
          .where(eq(waterReminderSettingsTable.userId, userId))
          .limit(1);
        userChatId = userTelegramSettings?.chatId?.trim() || null;
      } catch (error) {
        console.error("Unable to load the user's Telegram destination for OT record notification", error);
        return;
      }
      // Use the destination saved in Settings → Telegram. The app-wide
      // destination is only a default for users who have not set their own.
      const chatId = userChatId || process.env.TELEGRAM_CHAT_ID?.trim();
      if (!chatId) {
        console.error("Unable to send OT record notification: no Telegram destination is configured");
        return;
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          chatId,
          text: formatRecordNotification(record, action),
          parse_mode: "HTML",
        }),
        signal: AbortSignal.timeout(10_000),
      });
      const responseBody = await response.text().catch(() => "");
      let responseData: { ok?: boolean; success?: boolean; description?: string; message?: string } | null = null;
      try {
        responseData = responseBody ? JSON.parse(responseBody) : null;
      } catch {
        // The sender may return a non-JSON error body.
      }
      if (!response.ok || responseData?.ok === false || responseData?.success === false) {
        console.error("Unable to send OT record notification", {
          status: response.status,
          statusText: response.statusText,
          error: responseData?.description ?? responseData?.message ?? undefined,
          responseBody: responseBody.slice(0, 1000) || undefined,
          requestId: response.headers.get("cf-ray") ?? response.headers.get("x-request-id") ?? undefined,
        });
      }
    })().catch((error: unknown) => {
      console.error("Unable to send OT record notification", error);
    }));
  } catch (error) {
    console.error("Unable to schedule OT record notification", error);
  }
}
