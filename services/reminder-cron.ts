import db from "../db/db";
import { waterReminderSettingsTable } from "../db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "../db/tables/health_reminder_settings";
import { customSchedulesTable } from "../db/tables/custom_schedules";
import { customScheduleActionsTable } from "../db/tables/custom_schedule_actions";
import { wellnessTrackingActionsTable } from "../db/tables/wellness_tracking";
import { waterReminderActionsTable } from "../db/tables/water_intake";
import { and, eq, isNull, lt, lte, or } from "drizzle-orm";
import { APP_TZ } from "@/utils/datetime";
import { getRandomMovementReminder } from "@/utils/movement-reminder-messages";
import { DEFAULT_EYE_REMINDER_MESSAGE } from "@/utils/eye-reminder-message";

type WaterReminderMessageSettings = {
  telegramChatId: string | null;
  intervalMinutes: number;
  goalMl: number;
  servingMl: number;
  reminderMessage: string;
};
type TelegramReplyMarkup = {
  inline_keyboard: Array<Array<{ text: string; callback_data: string }>>;
};

const escapeTelegramHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

function formatTelegramMessage(value: string) {
  const protectedBlocks: string[] = [];
  const protect = (html: string) => `\u0000${protectedBlocks.push(html) - 1}\u0000`;
  let formatted = value.replace(/```([a-zA-Z0-9_+-]{0,32})\n([\s\S]*?)```/g, (_match, language: string, content: string) => {
    return protect(`<pre><code${language ? ` class="language-${language}"` : ""}>${escapeTelegramHtml(content.replace(/\n$/, ""))}</code></pre>`);
  });

  formatted = escapeTelegramHtml(formatted)
    .replace(/`([^`\n]+)`/g, (_match, content: string) => protect(`<code>${content}</code>`))
    .replace(/!\[([^\]]+)\]\(tg:\/\/emoji\?id=(\d+)\)/g, (_match, emoji: string, id: string) => protect(`<tg-emoji emoji-id="${id}">${emoji}</tg-emoji>`))
    .replace(/\[([^\]]+)\]\(tg:\/\/user\?id=(\d+)\)/g, (_match, label: string, id: string) => protect(`<a href="tg://user?id=${id}">${label}</a>`))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_match, label: string, url: string) => protect(`<a href="${url}">${label}</a>`))
    .replace(/\|\|([\s\S]+?)\|\|/g, "<tg-spoiler>$1</tg-spoiler>")
    .replace(/__([\s\S]+?)__/g, "<u>$1</u>")
    .replace(/\*([\s\S]+?)\*/g, "<b>$1</b>")
    .replace(/_([\s\S]+?)_/g, "<i>$1</i>")
    .replace(/~([\s\S]+?)~/g, "<s>$1</s>");

  const lines = formatted.split("\n");
  const quoted: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const expandable = line.startsWith("&gt;&gt; ");
    const regular = expandable || line.startsWith("&gt; ");
    if (!regular) {
      quoted.push(line);
      continue;
    }
    const quoteLines: string[] = [];
    const prefix = expandable ? "&gt;&gt; " : "&gt; ";
    while (index < lines.length && lines[index].startsWith(prefix)) {
      quoteLines.push(lines[index].slice(prefix.length));
      index += 1;
    }
    index -= 1;
    quoted.push(`<blockquote${expandable ? " expandable" : ""}>${quoteLines.join("\n")}</blockquote>`);
  }
  formatted = quoted.join("\n");
  return formatted.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => protectedBlocks[Number(index)] ?? "");
}

type QuietHours = { enabled: boolean; start: string; end: string };

function isQuietTime(now: Date, quietHours: QuietHours, timeZone = APP_TZ) {
  if (!quietHours.enabled) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const localMinutes =
    Number(parts.find((part) => part.type === "hour")?.value ?? 0) * 60 +
    Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  const toMinutes = (value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
  };
  const start = toMinutes(quietHours.start);
  const end = toMinutes(quietHours.end);
  return start < end
    ? localMinutes >= start && localMinutes < end
    : localMinutes >= start || localMinutes < end;
}

function formatReminderInterval(minutes: number) {
  return minutes % 60 === 0
    ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}`
    : `${minutes} minutes`;
}

function getDailyTrackingUrl() {
  let trackingUrl =
    process.env.DAILY_TRACKING_URL ||
    "https://dailywork-one.pages.dev/daily-tracking/";
  try {
    const parsedUrl = new URL(trackingUrl);
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      throw new Error(
        "DAILY_TRACKING_URL must be an HTTPS URL without embedded credentials",
      );
    }
    trackingUrl = parsedUrl.toString();
  } catch (error) {
    console.error(
      "Invalid DAILY_TRACKING_URL; using the default Daily Tracking page",
      error,
    );
    trackingUrl = "https://dailywork-one.pages.dev/daily-tracking/";
  }
  return trackingUrl;
}

function formatWaterReminder(settings: WaterReminderMessageSettings) {
  const formatMl = (amount: number) => amount.toLocaleString("en-US");
  const trackingUrl = getDailyTrackingUrl();

  const messageTemplate = settings.reminderMessage;
  if (/\{(?:servingMl|goalMl|interval|trackingUrl)\}/.test(messageTemplate)) {
    return formatTelegramMessage(messageTemplate)
      .replaceAll("{servingMl}", formatMl(settings.servingMl))
      .replaceAll("{goalMl}", formatMl(settings.goalMl))
      .replaceAll(
        "{interval}",
        formatReminderInterval(settings.intervalMinutes),
      )
      .replaceAll("{trackingUrl}", escapeTelegramHtml(trackingUrl));
  }

  return [
    "💧 <b>ផឹកទឹក HYDRATION BREAK</b>",
    "",
    formatTelegramMessage(settings.reminderMessage),
    "",
    `🥤 <b>Drink now</b> · ${formatMl(settings.servingMl)} ml`,
    `🎯 <b>Daily target</b> · ${formatMl(settings.goalMl)} ml`,
    `⏰ <b>Next reminder</b> · in ${formatReminderInterval(settings.intervalMinutes)}`,
    "",
  ].join("\n");
}

async function buildWaterLogButton(
  userId: string,
  settings: WaterReminderMessageSettings,
) {
  const actionId = crypto.randomUUID();
  await db.insert(waterReminderActionsTable).values({
    id: actionId,
    userId,
    amountMl: settings.servingMl,
    expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
  });
  return {
    actionId,
    markup: {
      inline_keyboard: [
        [
          {
            text: "✅ Yes, log it",
            callback_data: `water:yes:${actionId}`,
          },
          {
            text: "Cancel",
            callback_data: `water:no:${actionId}`,
          },
        ],
      ],
    } satisfies TelegramReplyMarkup,
  };
}

async function buildWellnessTrackingButtons(
  userId: string,
  activity: "eye" | "movement",
  amount: number,
  now: Date,
): Promise<TelegramReplyMarkup | undefined> {
  const actionId = crypto.randomUUID();
  try {
    await db.insert(wellnessTrackingActionsTable).values({
      id: actionId,
      userId,
      activity,
      amount,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60_000),
    });
  } catch (error) {
    console.error(`Unable to create ${activity} reminder action; sending reminder without tracking buttons`, error);
    return undefined;
  }
  return {
    inline_keyboard: [[
      { text: activity === "movement" ? `✅ Done · ${amount} min` : "✅ Done", callback_data: `track:done:${actionId}` },
      { text: "Cancel", callback_data: `track:cancel:${actionId}` },
    ]],
  };
}

async function sendTelegramMessage(
  chatId: string | null,
  text: string,
  reminderType: string,
  replyMarkup?: TelegramReplyMarkup,
) {
  const destination = chatId || process.env.TELEGRAM_CHAT_ID;
  const token = process.env.TELEGRAM_API_TOKEN;
  const apiCenter = process.env.API_CENTER;
  if (!destination || !token || !apiCenter) {
    console.error(`${reminderType} is due, but Telegram is not configured`);
    return false;
  }

  let endpoint: URL;
  try {
    const baseUrl = new URL(apiCenter);
    if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
      throw new Error(
        "API_CENTER must be an HTTPS URL without embedded credentials",
      );
    }
    endpoint = new URL("/telegram/send", baseUrl);
  } catch (error) {
    console.error(
      `Unable to send ${reminderType}: API_CENTER is invalid`,
      error,
    );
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
        chatId: destination,
        text,
        parse_mode: "HTML",
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const responseBody = await response.text().catch(() => "");
    let responseData: {
      ok?: boolean;
      success?: boolean;
      description?: string;
      message?: string;
    } | null = null;
    try {
      responseData = responseBody ? JSON.parse(responseBody) : null;
    } catch {
      // The sender may return a non-JSON error body.
    }
    if (
      !response.ok ||
      responseData?.ok === false ||
      responseData?.success === false
    ) {
      console.error(`Unable to send ${reminderType} to Telegram`, {
        status: response.status,
        statusText: response.statusText,
        error: responseData?.description ?? responseData?.message ?? undefined,
        responseBody: responseBody.slice(0, 1000) || undefined,
        requestId:
          response.headers.get("cf-ray") ??
          response.headers.get("x-request-id") ??
          undefined,
      });
      return false;
    }
    return true;
  } catch (error) {
    console.error(`Unable to send ${reminderType} to Telegram`, error);
    return false;
  }
}

export async function runDueReminders(now = new Date()) {
  const isTelegramConfigured = Boolean(
    process.env.TELEGRAM_API_TOKEN && process.env.API_CENTER,
  );
  if (!isTelegramConfigured) {
    console.error(
      "Skipping scheduled Telegram reminders because Telegram is not configured",
    );
    return;
  }

  try {
    await db
      .delete(waterReminderActionsTable)
      .where(lt(waterReminderActionsTable.expiresAt, now));
    await db
      .delete(customScheduleActionsTable)
      .where(lt(customScheduleActionsTable.expiresAt, now));
  } catch (error) {
    // Reminder delivery should continue if callback-action cleanup is temporarily unavailable.
    console.error("Unable to clean up expired Telegram reminder actions", error);
  }

  const dueSettings = await db
    .select({
      userId: waterReminderSettingsTable.userId,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
      intervalMinutes: waterReminderSettingsTable.intervalMinutes,
      goalMl: waterReminderSettingsTable.goalMl,
      servingMl: waterReminderSettingsTable.servingMl,
      reminderMessage: waterReminderSettingsTable.reminderMessage,
      nextReminderAt: waterReminderSettingsTable.nextReminderAt,
    })
    .from(waterReminderSettingsTable)
    .where(
      and(
        eq(waterReminderSettingsTable.enabled, true),
        eq(waterReminderSettingsTable.telegramEnabled, true),
        or(
          lte(waterReminderSettingsTable.nextReminderAt, now),
          isNull(waterReminderSettingsTable.nextReminderAt),
        ),
      ),
    )
    .limit(100);

  for (const settings of dueSettings) {
    if (!settings.nextReminderAt) {
      // Recover enabled schedules created before their due time was initialized.
      const nextReminderAt = new Date(
        now.getTime() + settings.intervalMinutes * 60_000,
      );
      const [initialized] = await db
        .update(waterReminderSettingsTable)
        .set({ nextReminderAt, updatedAt: now })
        .where(
          and(
            eq(waterReminderSettingsTable.userId, settings.userId),
            eq(waterReminderSettingsTable.enabled, true),
            eq(waterReminderSettingsTable.telegramEnabled, true),
            isNull(waterReminderSettingsTable.nextReminderAt),
          ),
        )
        .returning({ userId: waterReminderSettingsTable.userId });
      if (initialized) {
        console.info("Initialized a missing water reminder schedule", {
          nextReminderAt,
        });
      }
      continue;
    }
    if (
      isQuietTime(now, {
        enabled: settings.quietHoursEnabled,
        start: settings.quietHoursStart,
        end: settings.quietHoursEnd,
      })
    )
      continue;

    // Claim this occurrence before sending so overlapping invocations do not duplicate it.
    const claimedNextReminderAt = new Date(
      now.getTime() + settings.intervalMinutes * 60_000,
    );
    const [claimed] = await db
      .update(waterReminderSettingsTable)
      .set({
        nextReminderAt: claimedNextReminderAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(waterReminderSettingsTable.userId, settings.userId),
          eq(
            waterReminderSettingsTable.nextReminderAt,
            settings.nextReminderAt,
          ),
          lte(waterReminderSettingsTable.nextReminderAt, now),
        ),
      )
      .returning({ userId: waterReminderSettingsTable.userId });

    if (!claimed) continue;
    let waterAction: Awaited<ReturnType<typeof buildWaterLogButton>>;
    try {
      waterAction = await buildWaterLogButton(settings.userId, settings);
    } catch (error) {
      console.error(
        "Unable to create water reminder action; keeping the reminder due for retry",
        error,
      );
      await db
        .update(waterReminderSettingsTable)
        .set({ nextReminderAt: settings.nextReminderAt, updatedAt: now })
        .where(
          and(
            eq(waterReminderSettingsTable.userId, settings.userId),
            eq(
              waterReminderSettingsTable.nextReminderAt,
              claimedNextReminderAt,
            ),
          ),
        );
      continue;
    }
    const sent = await sendTelegramMessage(
      settings.telegramChatId,
      formatWaterReminder(settings),
      "Water reminder",
      waterAction.markup,
    );
    if (!sent) {
      await db
        .delete(waterReminderActionsTable)
        .where(eq(waterReminderActionsTable.id, waterAction.actionId))
        .catch((error) => {
          console.error("Unable to delete unsent water reminder action", error);
        });
      // Keep failed deliveries due so the next cron invocation can retry them.
      await db
        .update(waterReminderSettingsTable)
        .set({ nextReminderAt: settings.nextReminderAt, updatedAt: now })
        .where(
          and(
            eq(waterReminderSettingsTable.userId, settings.userId),
            eq(
              waterReminderSettingsTable.nextReminderAt,
              claimedNextReminderAt,
            ),
          ),
        );
    }
  }

  const dueEyeReminders = await db
    .select({
      userId: healthReminderSettingsTable.userId,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
      intervalMinutes: healthReminderSettingsTable.eyeReminderIntervalMinutes,
      reminderMessage: healthReminderSettingsTable.eyeReminderMessage,
      nextReminderAt: healthReminderSettingsTable.nextEyeReminderAt,
    })
    .from(healthReminderSettingsTable)
    .innerJoin(
      waterReminderSettingsTable,
      eq(healthReminderSettingsTable.userId, waterReminderSettingsTable.userId),
    )
    .where(
      and(
        eq(waterReminderSettingsTable.telegramEnabled, true),
        eq(healthReminderSettingsTable.eyeRemindersEnabled, true),
        lte(healthReminderSettingsTable.nextEyeReminderAt, now),
      ),
    )
    .limit(100);

  for (const settings of dueEyeReminders) {
    if (!settings.nextReminderAt) continue;
    if (
      isQuietTime(now, {
        enabled: settings.quietHoursEnabled,
        start: settings.quietHoursStart,
        end: settings.quietHoursEnd,
      })
    )
      continue;
    const claimedNextReminderAt = new Date(
      now.getTime() + settings.intervalMinutes * 60_000,
    );
    const [claimed] = await db
      .update(healthReminderSettingsTable)
      .set({ nextEyeReminderAt: claimedNextReminderAt, updatedAt: now })
      .where(
        and(
          eq(healthReminderSettingsTable.userId, settings.userId),
          eq(
            healthReminderSettingsTable.nextEyeReminderAt,
            settings.nextReminderAt,
          ),
          lte(healthReminderSettingsTable.nextEyeReminderAt, now),
        ),
      )
      .returning({ userId: healthReminderSettingsTable.userId });
    if (!claimed) continue;

    const text = formatTelegramMessage(
      settings.reminderMessage ||
        DEFAULT_EYE_REMINDER_MESSAGE,
    );
    const replyMarkup = await buildWellnessTrackingButtons(settings.userId, "eye", 1, now);
    const sent = await sendTelegramMessage(
      settings.telegramChatId,
      text,
      "Eye break reminder",
      replyMarkup,
    );
    if (!sent) {
      await db
        .update(healthReminderSettingsTable)
        .set({ nextEyeReminderAt: settings.nextReminderAt, updatedAt: now })
        .where(
          and(
            eq(healthReminderSettingsTable.userId, settings.userId),
            eq(
              healthReminderSettingsTable.nextEyeReminderAt,
              claimedNextReminderAt,
            ),
          ),
        );
    }
  }

  const dueMovementReminders = await db
    .select({
      userId: healthReminderSettingsTable.userId,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
      intervalMinutes:
        healthReminderSettingsTable.movementReminderIntervalMinutes,
      movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
      reminderMessage: healthReminderSettingsTable.movementReminderMessage,
      actionMessages: healthReminderSettingsTable.movementReminderActions,
      nextReminderAt: healthReminderSettingsTable.nextMovementReminderAt,
    })
    .from(healthReminderSettingsTable)
    .innerJoin(
      waterReminderSettingsTable,
      eq(healthReminderSettingsTable.userId, waterReminderSettingsTable.userId),
    )
    .where(
      and(
        eq(waterReminderSettingsTable.telegramEnabled, true),
        eq(healthReminderSettingsTable.movementRemindersEnabled, true),
        lte(healthReminderSettingsTable.nextMovementReminderAt, now),
      ),
    )
    .limit(100);

  for (const settings of dueMovementReminders) {
    if (!settings.nextReminderAt) continue;
    if (
      isQuietTime(now, {
        enabled: settings.quietHoursEnabled,
        start: settings.quietHoursStart,
        end: settings.quietHoursEnd,
      })
    )
      continue;
    const claimedNextReminderAt = new Date(
      now.getTime() + settings.intervalMinutes * 60_000,
    );
    const [claimed] = await db
      .update(healthReminderSettingsTable)
      .set({ nextMovementReminderAt: claimedNextReminderAt, updatedAt: now })
      .where(
        and(
          eq(healthReminderSettingsTable.userId, settings.userId),
          eq(
            healthReminderSettingsTable.nextMovementReminderAt,
            settings.nextReminderAt,
          ),
          lte(healthReminderSettingsTable.nextMovementReminderAt, now),
        ),
      )
      .returning({ userId: healthReminderSettingsTable.userId });
    if (!claimed) continue;

    const movementMessage = getRandomMovementReminder(
      settings.reminderMessage,
      settings.actionMessages,
    );
    const text = formatTelegramMessage(movementMessage);
    const replyMarkup = await buildWellnessTrackingButtons(settings.userId, "movement", settings.movementQuickAddMinutes, now);
    const sent = await sendTelegramMessage(
      settings.telegramChatId,
      text,
      "Movement reminder",
      replyMarkup,
    );
    if (!sent) {
      await db
        .update(healthReminderSettingsTable)
        .set({
          nextMovementReminderAt: settings.nextReminderAt,
          updatedAt: now,
        })
        .where(
          and(
            eq(healthReminderSettingsTable.userId, settings.userId),
            eq(
              healthReminderSettingsTable.nextMovementReminderAt,
              claimedNextReminderAt,
            ),
          ),
        );
    }
  }

  const customSchedules = await db
    .select({
      id: customSchedulesTable.id,
      userId: customSchedulesTable.userId,
      title: customSchedulesTable.title,
      icon: customSchedulesTable.icon,
      description: customSchedulesTable.description,
      scheduledTime: customSchedulesTable.scheduledTime,
      scheduleDate: customSchedulesTable.scheduleDate,
      repeatIntervalMinutes: customSchedulesTable.repeatIntervalMinutes,
      repeatUntilTime: customSchedulesTable.repeatUntilTime,
      daysOfWeek: customSchedulesTable.daysOfWeek,
      doneButtonEnabled: customSchedulesTable.doneButtonEnabled,
      lastTriggeredOn: customSchedulesTable.lastTriggeredOn,
      lastTriggeredAt: customSchedulesTable.lastTriggeredAt,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      telegramEnabled: waterReminderSettingsTable.telegramEnabled,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
    })
    .from(customSchedulesTable)
    .innerJoin(
      waterReminderSettingsTable,
      eq(customSchedulesTable.userId, waterReminderSettingsTable.userId),
    )
    .where(
      and(
        eq(customSchedulesTable.enabled, true),
        eq(customSchedulesTable.notificationEnabled, true),
        eq(waterReminderSettingsTable.telegramEnabled, true),
      ),
    )
    .limit(500);

  const weekdayNumber: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };

  for (const schedule of customSchedules) {
    if (!schedule.telegramChatId && !process.env.TELEGRAM_CHAT_ID) continue;
    const localParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: APP_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      localParts.find((value) => value.type === type)?.value ?? "";
    const localDate = `${part("year")}-${part("month")}-${part("day")}`;
    const localTime = `${part("hour")}:${part("minute")}`;
    const localWeekday = weekdayNumber[part("weekday")];
    const scheduleDayMatches = schedule.scheduleDate
      ? schedule.scheduleDate === localDate
      : Boolean(localWeekday && schedule.daysOfWeek.includes(localWeekday));
    let occurrenceKey: string | null = null;
    let dueOnThisMinute = false;
    if (schedule.repeatIntervalMinutes && schedule.repeatUntilTime) {
      const toMinutes = (time: string) => {
        const [hour, minute] = time.split(":").map(Number);
        return hour * 60 + minute;
      };
      const startMinute = toMinutes(schedule.scheduledTime);
      const endMinute = toMinutes(schedule.repeatUntilTime);
      const currentMinute = toMinutes(localTime);
      if (currentMinute >= startMinute && currentMinute <= endMinute) {
        const occurrenceMinute = startMinute +
          Math.floor((currentMinute - startMinute) / schedule.repeatIntervalMinutes) * schedule.repeatIntervalMinutes;
        const occurrenceTime = `${String(Math.floor(occurrenceMinute / 60)).padStart(2, "0")}:${String(occurrenceMinute % 60).padStart(2, "0")}`;
        occurrenceKey = `${localDate}T${occurrenceTime}`;
        dueOnThisMinute = schedule.lastTriggeredAt !== occurrenceKey;
      }
    } else {
      dueOnThisMinute = schedule.scheduledTime <= localTime && schedule.lastTriggeredOn !== localDate;
    }
    if (
      !scheduleDayMatches ||
      !dueOnThisMinute ||
      isQuietTime(
        now,
        {
          enabled: schedule.quietHoursEnabled,
          start: schedule.quietHoursStart,
          end: schedule.quietHoursEnd,
        },
        APP_TZ,
      )
    )
      continue;

    const claimConditions = [
      eq(customSchedulesTable.id, schedule.id),
      eq(customSchedulesTable.enabled, true),
      eq(customSchedulesTable.notificationEnabled, true),
      schedule.repeatIntervalMinutes && occurrenceKey
        ? schedule.lastTriggeredAt
          ? eq(customSchedulesTable.lastTriggeredAt, schedule.lastTriggeredAt)
          : isNull(customSchedulesTable.lastTriggeredAt)
        : schedule.lastTriggeredOn
          ? eq(customSchedulesTable.lastTriggeredOn, schedule.lastTriggeredOn)
          : isNull(customSchedulesTable.lastTriggeredOn),
    ];
    const [claimed] = await db
      .update(customSchedulesTable)
      .set({
        ...(schedule.repeatIntervalMinutes && occurrenceKey
          ? { lastTriggeredAt: occurrenceKey }
          : { lastTriggeredOn: localDate }),
        updatedAt: now,
      })
      .where(and(...claimConditions))
      .returning({ id: customSchedulesTable.id });
    if (!claimed) continue;

    const actionId = schedule.doneButtonEnabled ? crypto.randomUUID() : null;
    if (actionId) {
      await db.insert(customScheduleActionsTable).values({
        id: actionId,
        customScheduleId: schedule.id,
        userId: schedule.userId,
        scheduledOn: localDate,
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60_000),
      });
    }

    const message = [
      `${schedule.icon || "🔔"} <b>${escapeTelegramHtml(schedule.title)}</b>`,
      ...(schedule.description
        ? ["", formatTelegramMessage(schedule.description)]
        : []),
      "",
      "<i>Daily reminder · Daily Work</i>",
    ].join("\n");
    const sent = await sendTelegramMessage(
      schedule.telegramChatId,
      message,
      "Custom schedule reminder",
      actionId
        ? {
            inline_keyboard: [[
              { text: "✅ Done", callback_data: `schedule:done:${actionId}` },
              { text: "✖ Reject", callback_data: `schedule:reject:${actionId}` },
            ]],
          }
        : undefined,
    );
    if (sent && schedule.scheduleDate) {
      await db
        .update(customSchedulesTable)
        .set({ enabled: false, updatedAt: now })
        .where(
          and(
            eq(customSchedulesTable.id, schedule.id),
            eq(customSchedulesTable.scheduleDate, schedule.scheduleDate),
            eq(customSchedulesTable.lastTriggeredOn, localDate),
          ),
        );
    } else if (!sent) {
      if (actionId) {
        await db
          .delete(customScheduleActionsTable)
          .where(eq(customScheduleActionsTable.id, actionId));
      }
      await db
        .update(customSchedulesTable)
        .set({
          ...(schedule.repeatIntervalMinutes && occurrenceKey
            ? { lastTriggeredAt: schedule.lastTriggeredAt }
            : { lastTriggeredOn: schedule.lastTriggeredOn }),
          updatedAt: now,
        })
        .where(
          and(
            eq(customSchedulesTable.id, schedule.id),
            schedule.repeatIntervalMinutes && occurrenceKey
              ? eq(customSchedulesTable.lastTriggeredAt, occurrenceKey)
              : eq(customSchedulesTable.lastTriggeredOn, localDate),
          ),
        );
    }
  }
}
