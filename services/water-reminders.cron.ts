import db from "../db/db";
import { waterReminderSettingsTable } from "../db/tables/water_reminder_settings";
import { and, eq, lte } from "drizzle-orm";

type WaterReminderMessageSettings = {
  intervalMinutes: number;
  goalMl: number;
  servingMl: number;
  reminderMessage: string;
};

function formatReminderInterval(minutes: number) {
  return minutes % 60 === 0
    ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}`
    : `${minutes} minutes`;
}

function formatWaterReminder(settings: WaterReminderMessageSettings) {
  const formatMl = (amount: number) => amount.toLocaleString("en-US");
  const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  let trackingUrl = process.env.DAILY_TRACKING_URL || "https://dailywork-one.pages.dev/daily-tracking/";
  try {
    const parsedUrl = new URL(trackingUrl);
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
      throw new Error("DAILY_TRACKING_URL must be an HTTPS URL without embedded credentials");
    }
    trackingUrl = parsedUrl.toString();
  } catch (error) {
    console.error("Invalid DAILY_TRACKING_URL; using the default Daily Tracking page", error);
    trackingUrl = "https://dailywork-one.pages.dev/daily-tracking/";
  }
  return [
    "💧 <b>HYDRATION BREAK</b>",
    "",
    escapeHtml(settings.reminderMessage),
    "",
    `🥤 <b>Drink now</b> · ${formatMl(settings.servingMl)} ml`,
    `🎯 <b>Daily target</b> · ${formatMl(settings.goalMl)} ml`,
    `⏰ <b>Next reminder</b> · in ${formatReminderInterval(settings.intervalMinutes)}`,
    "",
  ].join("\n");
}

async function sendTelegramReminder(settings: WaterReminderMessageSettings) {
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const token = process.env.TELEGRAM_API_TOKEN;
  const apiCenter = process.env.API_CENTER;
  if (!chatId || !token || !apiCenter) {
    console.error("Water reminders are due, but Telegram is not configured");
    return false;
  }

  let endpoint: URL;
  try {
    const baseUrl = new URL(apiCenter);
    if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
      throw new Error("API_CENTER must be an HTTPS URL without embedded credentials");
    }
    endpoint = new URL("/telegram/send", baseUrl);
  } catch (error) {
    console.error("Unable to send water reminder: API_CENTER is invalid", error);
    return false;
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId,
        text: formatWaterReminder(settings),
        parse_mode: "HTML",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("Unable to send water reminder to Telegram", {
        status: response.status,
        statusText: response.statusText,
        requestId: response.headers.get("cf-ray") ?? response.headers.get("x-request-id") ?? undefined,
      });
      return false;
    }
    return true;
  } catch (error) {
    console.error("Unable to send water reminder to Telegram", error);
    return false;
  }
}

export async function runDueWaterReminders(now = new Date()) {
  const isTelegramConfigured = Boolean(
    process.env.TELEGRAM_CHAT_ID && process.env.TELEGRAM_API_TOKEN && process.env.API_CENTER,
  );
  if (!isTelegramConfigured) {
    console.error("Skipping scheduled water reminders because Telegram is not configured");
    return;
  }

  const dueSettings = await db
    .select({
      userId: waterReminderSettingsTable.userId,
      intervalMinutes: waterReminderSettingsTable.intervalMinutes,
      goalMl: waterReminderSettingsTable.goalMl,
      servingMl: waterReminderSettingsTable.servingMl,
      reminderMessage: waterReminderSettingsTable.reminderMessage,
      nextReminderAt: waterReminderSettingsTable.nextReminderAt,
    })
    .from(waterReminderSettingsTable)
    .where(and(
      eq(waterReminderSettingsTable.enabled, true),
      eq(waterReminderSettingsTable.telegramEnabled, true),
      lte(waterReminderSettingsTable.nextReminderAt, now),
    ))
    .limit(100);

  for (const settings of dueSettings) {
    if (!settings.nextReminderAt) continue;

    // Claim this occurrence before sending so overlapping invocations do not duplicate it.
    const claimedNextReminderAt = new Date(now.getTime() + settings.intervalMinutes * 60_000);
    const [claimed] = await db
      .update(waterReminderSettingsTable)
      .set({
        nextReminderAt: claimedNextReminderAt,
        updatedAt: now,
      })
      .where(and(
        eq(waterReminderSettingsTable.userId, settings.userId),
        eq(waterReminderSettingsTable.nextReminderAt, settings.nextReminderAt),
        lte(waterReminderSettingsTable.nextReminderAt, now),
      ))
      .returning({ userId: waterReminderSettingsTable.userId });

    if (!claimed) continue;
    const sent = await sendTelegramReminder(settings);
    if (!sent) {
      // Keep failed deliveries due so the next cron invocation can retry them.
      await db
        .update(waterReminderSettingsTable)
        .set({ nextReminderAt: settings.nextReminderAt, updatedAt: now })
        .where(and(
          eq(waterReminderSettingsTable.userId, settings.userId),
          eq(waterReminderSettingsTable.nextReminderAt, claimedNextReminderAt),
        ));
    }
  }
}
