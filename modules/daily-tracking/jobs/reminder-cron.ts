import db from "@/db/db";
import { waterReminderSettingsTable } from "@/modules/daily-tracking/db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "@/modules/daily-tracking/db/tables/health_reminder_settings";
import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { customScheduleActionsTable } from "@/modules/daily-tracking/db/tables/custom_schedule_actions";
import { wellnessTrackingActionsTable } from "@/modules/daily-tracking/db/tables/wellness_tracking";
import { waterReminderActionsTable } from "@/modules/daily-tracking/db/tables/water_intake";
import { and, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { APP_TZ } from "@/utils/datetime";
import { getRandomMovementReminder } from "@/utils/movement-reminder-messages";
import { DEFAULT_EYE_REMINDER_MESSAGE } from "@/utils/eye-reminder-message";
import { buildWaterReminderMessage } from "@/utils/water-reminder-message";
import { invalidateCustomScheduleCache } from "@/lib/temp-cache";
import {
  claimD1ScheduleTrigger,
  cleanupExpiredD1ScheduleActions,
  deleteD1ScheduleAction,
  insertD1ScheduleAction,
  listAllD1CustomSchedules,
  markD1ScheduleOneTimeComplete,
  restoreD1ScheduleTrigger,
  getCustomScheduleStorage,
} from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import {
  claimD1HealthReminders,
  claimD1WaterReminders,
  cleanupD1ReminderActions,
  deleteD1WellnessReminderActions,
  deleteD1WaterReminderActions,
  initializeD1WaterReminders,
  insertD1WaterReminderActions,
  insertD1WellnessReminderActions,
  listD1DueEyeReminders,
  listD1DueMovementReminders,
  listD1DueWaterReminders,
  listD1TelegramSettings,
  restoreD1HealthReminders,
  restoreD1WaterReminders,
} from "@/modules/daily-tracking/services/reminder-d1.server";

type TelegramReplyMarkup = {
  inline_keyboard: Array<Array<{ text: string; callback_data: string }>>;
};

type CustomScheduleReminder = {
  id: number;
  userId: string;
  title: string;
  icon: string;
  description: string;
  scheduledTime: string;
  scheduleDate: string | null;
  repeatIntervalMinutes: number | null;
  repeatUntilTime: string | null;
  daysOfWeek: number[];
  doneButtonEnabled: boolean;
  lastTriggeredOn: string | null;
  lastTriggeredAt: string | null;
  telegramChatId: string | null;
  telegramEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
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

function wellnessTrackingMarkup(
  actionId: string,
  activity: "eye" | "movement",
  amount: number,
): TelegramReplyMarkup {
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

export async function runDueReminders(now = new Date(), env?: CloudflareEnv) {
  const isTelegramConfigured = Boolean(
    process.env.TELEGRAM_API_TOKEN && process.env.API_CENTER,
  );
  if (!isTelegramConfigured) {
    console.error(
      "Skipping scheduled Telegram reminders because Telegram is not configured",
    );
    return;
  }
  const scheduleStorage = getCustomScheduleStorage(env);
  const dueSettings = scheduleStorage.kind === "d1"
    ? await listD1DueWaterReminders(scheduleStorage.db, now, 100)
    : await db
    .select({
      userId: waterReminderSettingsTable.userId,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
      intervalMinutes: waterReminderSettingsTable.intervalMinutes,
      goalMl: waterReminderSettingsTable.goalMl,
      servingMl: waterReminderSettingsTable.servingMl,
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

  const uninitializedWater = dueSettings.filter((settings) => !settings.nextReminderAt);
  if (uninitializedWater.length) {
    if (scheduleStorage.kind === "d1") {
      await initializeD1WaterReminders(scheduleStorage.db, uninitializedWater, now);
    } else {
      const cases = uninitializedWater.map((settings) => sql`WHEN ${settings.userId} THEN ${new Date(now.getTime() + settings.intervalMinutes * 60_000)}`);
      await db.update(waterReminderSettingsTable).set({
        nextReminderAt: sql`CASE ${waterReminderSettingsTable.userId} ${sql.join(cases, sql` `)} END`,
        updatedAt: now,
      }).where(and(
        inArray(waterReminderSettingsTable.userId, uninitializedWater.map(({ userId }) => userId)),
        eq(waterReminderSettingsTable.enabled, true),
        eq(waterReminderSettingsTable.telegramEnabled, true),
        isNull(waterReminderSettingsTable.nextReminderAt),
      ));
    }
  }

  const waterToClaim = dueSettings.filter((settings) => settings.nextReminderAt && !isQuietTime(now, {
    enabled: settings.quietHoursEnabled,
    start: settings.quietHoursStart,
    end: settings.quietHoursEnd,
  }));
  if (waterToClaim.length) {
    let claimedRows: Array<{ userId: string }>;
    if (scheduleStorage.kind === "d1") {
      claimedRows = await claimD1WaterReminders(scheduleStorage.db, waterToClaim, now);
    } else {
      const claimCases = waterToClaim.map((settings) => sql`WHEN ${settings.userId} THEN ${new Date(now.getTime() + settings.intervalMinutes * 60_000)}`);
      const claimConditions = waterToClaim.map((settings) => and(
        eq(waterReminderSettingsTable.userId, settings.userId),
        eq(waterReminderSettingsTable.nextReminderAt, settings.nextReminderAt!),
        lte(waterReminderSettingsTable.nextReminderAt, now),
      ));
      claimedRows = await db.update(waterReminderSettingsTable).set({
        nextReminderAt: sql`CASE ${waterReminderSettingsTable.userId} ${sql.join(claimCases, sql` `)} ELSE ${waterReminderSettingsTable.nextReminderAt} END`,
        updatedAt: now,
      }).where(or(...claimConditions)).returning({ userId: waterReminderSettingsTable.userId });
    }
    const claimedUsers = new Set(claimedRows.map(({ userId }) => userId));
    const claimedSettings = waterToClaim.filter(({ userId }) => claimedUsers.has(userId));
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60_000);
    const actions = claimedSettings.map((settings) => ({
      id: crypto.randomUUID(), userId: settings.userId, amountMl: settings.servingMl, expiresAt,
    }));
    let actionsInserted = true;
    try {
      if (scheduleStorage.kind === "d1") {
        await insertD1WaterReminderActions(scheduleStorage.db, actions);
      } else if (actions.length) {
        await db.insert(waterReminderActionsTable).values(actions);
      }
    } catch (error) {
      console.error("Unable to create water reminder actions; keeping reminders due for retry", error);
      if (scheduleStorage.kind === "d1") {
        await deleteD1WaterReminderActions(scheduleStorage.db, actions.map(({ id }) => id)).catch((cleanupError) => {
          console.error("Unable to remove partially created water reminder actions", cleanupError);
        });
        await restoreD1WaterReminders(scheduleStorage.db, claimedSettings, now);
      } else {
        const resetCases = claimedSettings.map((settings) => sql`WHEN ${settings.userId} THEN ${settings.nextReminderAt}`);
        if (claimedSettings.length) await db.update(waterReminderSettingsTable).set({
          nextReminderAt: sql`CASE ${waterReminderSettingsTable.userId} ${sql.join(resetCases, sql` `)} ELSE ${waterReminderSettingsTable.nextReminderAt} END`,
          updatedAt: now,
        }).where(or(...claimedSettings.map((settings) => and(
          eq(waterReminderSettingsTable.userId, settings.userId),
          eq(waterReminderSettingsTable.nextReminderAt, new Date(now.getTime() + settings.intervalMinutes * 60_000)),
        ))));
      }
      actionsInserted = false;
    }

    if (actionsInserted) {
      const failedActions: string[] = [];
      const failedSettings: typeof claimedSettings = [];
      for (const [index, settings] of claimedSettings.entries()) {
        const actionId = actions[index].id;
        const markup: TelegramReplyMarkup = { inline_keyboard: [[
          { text: "✅ Yes, log it", callback_data: `water:yes:${actionId}` },
          { text: "Cancel", callback_data: `water:no:${actionId}` },
        ]] };
        const sent = await sendTelegramMessage(settings.telegramChatId, buildWaterReminderMessage(settings), "Water reminder", markup);
        if (!sent) {
          failedActions.push(actionId);
          failedSettings.push(settings);
        }
      }
      if (failedActions.length) {
        if (scheduleStorage.kind === "d1") {
          await deleteD1WaterReminderActions(scheduleStorage.db, failedActions).catch((error) => {
            console.error("Unable to delete unsent water reminder actions", error);
          });
          await restoreD1WaterReminders(scheduleStorage.db, failedSettings, now);
        } else {
          await db.delete(waterReminderActionsTable).where(inArray(waterReminderActionsTable.id, failedActions)).catch((error) => {
            console.error("Unable to delete unsent water reminder actions", error);
          });
          const resetCases = failedSettings.map((settings) => sql`WHEN ${settings.userId} THEN ${settings.nextReminderAt}`);
          await db.update(waterReminderSettingsTable).set({
            nextReminderAt: sql`CASE ${waterReminderSettingsTable.userId} ${sql.join(resetCases, sql` `)} ELSE ${waterReminderSettingsTable.nextReminderAt} END`,
            updatedAt: now,
          }).where(or(...failedSettings.map((settings) => and(
            eq(waterReminderSettingsTable.userId, settings.userId),
            eq(waterReminderSettingsTable.nextReminderAt, new Date(now.getTime() + settings.intervalMinutes * 60_000)),
          ))));
        }
      }
    }
  }

  const dueEyeReminders = scheduleStorage.kind === "d1"
    ? await listD1DueEyeReminders(scheduleStorage.db, now, 100)
    : await db
    .select({
      userId: healthReminderSettingsTable.userId,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
      intervalMinutes: healthReminderSettingsTable.eyeReminderIntervalMinutes,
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

  const eyeToClaim = dueEyeReminders.filter((settings) => settings.nextReminderAt && !isQuietTime(now, {
    enabled: settings.quietHoursEnabled,
    start: settings.quietHoursStart,
    end: settings.quietHoursEnd,
  }));
  let eyeClaimedRows: Array<{ userId: string }>;
  if (scheduleStorage.kind === "d1") {
    eyeClaimedRows = await claimD1HealthReminders(scheduleStorage.db, "eye", eyeToClaim, now);
  } else {
    eyeClaimedRows = eyeToClaim.length ? await db.update(healthReminderSettingsTable).set({
      nextEyeReminderAt: sql`CASE ${healthReminderSettingsTable.userId} ${sql.join(eyeToClaim.map((settings) => sql`WHEN ${settings.userId} THEN ${new Date(now.getTime() + settings.intervalMinutes * 60_000)}`), sql` `)} ELSE ${healthReminderSettingsTable.nextEyeReminderAt} END`,
      updatedAt: now,
    }).where(or(...eyeToClaim.map((settings) => and(
      eq(healthReminderSettingsTable.userId, settings.userId),
      eq(healthReminderSettingsTable.nextEyeReminderAt, settings.nextReminderAt!),
      lte(healthReminderSettingsTable.nextEyeReminderAt, now),
    )))).returning({ userId: healthReminderSettingsTable.userId }) : [];
  }
  const eyeClaimedUsers = new Set(eyeClaimedRows.map(({ userId }) => userId));
  const claimedEyes = eyeToClaim.filter(({ userId }) => eyeClaimedUsers.has(userId));
  const eyeActions = claimedEyes.map((settings) => ({ id: crypto.randomUUID(), userId: settings.userId, activity: "eye", amount: 1, expiresAt: new Date(now.getTime() + 24 * 60 * 60_000) }));
  let eyeActionsInserted = true;
  try {
    if (scheduleStorage.kind === "d1") {
      await insertD1WellnessReminderActions(scheduleStorage.db, eyeActions);
    } else if (eyeActions.length) {
      await db.insert(wellnessTrackingActionsTable).values(eyeActions);
    }
  } catch (error) {
    eyeActionsInserted = false;
    console.error("Unable to create eye reminder actions; sending reminders without tracking buttons", error);
    if (scheduleStorage.kind === "d1") {
      await deleteD1WellnessReminderActions(scheduleStorage.db, eyeActions.map(({ id }) => id)).catch((cleanupError) => {
        console.error("Unable to remove partially created eye reminder actions", cleanupError);
      });
    }
  }
  const eyeFailed: typeof eyeToClaim = [];
  for (const [index, settings] of claimedEyes.entries()) {
    const text = formatTelegramMessage(DEFAULT_EYE_REMINDER_MESSAGE);
    const replyMarkup = eyeActionsInserted ? wellnessTrackingMarkup(eyeActions[index].id, "eye", 1) : undefined;
    const sent = await sendTelegramMessage(
      settings.telegramChatId,
      text,
      "Eye break reminder",
      replyMarkup,
    );
    if (!sent) {
      eyeFailed.push(settings);
    }
  }
  if (eyeFailed.length) {
    if (scheduleStorage.kind === "d1") {
      await restoreD1HealthReminders(scheduleStorage.db, "eye", eyeFailed, now);
    } else {
      await db.update(healthReminderSettingsTable).set({
        nextEyeReminderAt: sql`CASE ${healthReminderSettingsTable.userId} ${sql.join(eyeFailed.map((settings) => sql`WHEN ${settings.userId} THEN ${settings.nextReminderAt}`), sql` `)} ELSE ${healthReminderSettingsTable.nextEyeReminderAt} END`,
        updatedAt: now,
      }).where(or(...eyeFailed.map((settings) => and(
        eq(healthReminderSettingsTable.userId, settings.userId),
        eq(healthReminderSettingsTable.nextEyeReminderAt, new Date(now.getTime() + settings.intervalMinutes * 60_000)),
      ))));
    }
  }

  const dueMovementReminders = scheduleStorage.kind === "d1"
    ? await listD1DueMovementReminders(scheduleStorage.db, now, 100)
    : await db
    .select({
      userId: healthReminderSettingsTable.userId,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
      quietHoursStart: waterReminderSettingsTable.quietHoursStart,
      quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
      intervalMinutes:
        healthReminderSettingsTable.movementReminderIntervalMinutes,
      movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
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

  const movementToClaim = dueMovementReminders.filter((settings) => settings.nextReminderAt && !isQuietTime(now, {
    enabled: settings.quietHoursEnabled,
    start: settings.quietHoursStart,
    end: settings.quietHoursEnd,
  }));
  let movementClaimedRows: Array<{ userId: string }>;
  if (scheduleStorage.kind === "d1") {
    movementClaimedRows = await claimD1HealthReminders(scheduleStorage.db, "movement", movementToClaim, now);
  } else {
    movementClaimedRows = movementToClaim.length ? await db.update(healthReminderSettingsTable).set({
      nextMovementReminderAt: sql`CASE ${healthReminderSettingsTable.userId} ${sql.join(movementToClaim.map((settings) => sql`WHEN ${settings.userId} THEN ${new Date(now.getTime() + settings.intervalMinutes * 60_000)}`), sql` `)} ELSE ${healthReminderSettingsTable.nextMovementReminderAt} END`,
      updatedAt: now,
    }).where(or(...movementToClaim.map((settings) => and(
      eq(healthReminderSettingsTable.userId, settings.userId),
      eq(healthReminderSettingsTable.nextMovementReminderAt, settings.nextReminderAt!),
      lte(healthReminderSettingsTable.nextMovementReminderAt, now),
    )))).returning({ userId: healthReminderSettingsTable.userId }) : [];
  }
  const movementClaimedUsers = new Set(movementClaimedRows.map(({ userId }) => userId));
  const claimedMovements = movementToClaim.filter(({ userId }) => movementClaimedUsers.has(userId));
  const movementActions = claimedMovements.map((settings) => ({ id: crypto.randomUUID(), userId: settings.userId, activity: "movement", amount: settings.movementQuickAddMinutes ?? 5, expiresAt: new Date(now.getTime() + 24 * 60 * 60_000) }));
  let movementActionsInserted = true;
  try {
    if (scheduleStorage.kind === "d1") {
      await insertD1WellnessReminderActions(scheduleStorage.db, movementActions);
    } else if (movementActions.length) {
      await db.insert(wellnessTrackingActionsTable).values(movementActions);
    }
  } catch (error) {
    movementActionsInserted = false;
    console.error("Unable to create movement reminder actions; sending reminders without tracking buttons", error);
    if (scheduleStorage.kind === "d1") {
      await deleteD1WellnessReminderActions(scheduleStorage.db, movementActions.map(({ id }) => id)).catch((cleanupError) => {
        console.error("Unable to remove partially created movement reminder actions", cleanupError);
      });
    }
  }
  const movementFailed: typeof movementToClaim = [];
  for (const [index, settings] of claimedMovements.entries()) {
    const movementMessage = getRandomMovementReminder();
    const text = formatTelegramMessage(movementMessage);
    const replyMarkup = movementActionsInserted ? wellnessTrackingMarkup(movementActions[index].id, "movement", settings.movementQuickAddMinutes ?? 5) : undefined;
    const sent = await sendTelegramMessage(
      settings.telegramChatId,
      text,
      "Movement reminder",
      replyMarkup,
    );
    if (!sent) {
      movementFailed.push(settings);
    }
  }
  if (movementFailed.length) {
    if (scheduleStorage.kind === "d1") {
      await restoreD1HealthReminders(scheduleStorage.db, "movement", movementFailed, now);
    } else {
      await db.update(healthReminderSettingsTable).set({
        nextMovementReminderAt: sql`CASE ${healthReminderSettingsTable.userId} ${sql.join(movementFailed.map((settings) => sql`WHEN ${settings.userId} THEN ${settings.nextReminderAt}`), sql` `)} ELSE ${healthReminderSettingsTable.nextMovementReminderAt} END`,
        updatedAt: now,
      }).where(or(...movementFailed.map((settings) => and(
        eq(healthReminderSettingsTable.userId, settings.userId),
        eq(healthReminderSettingsTable.nextMovementReminderAt, new Date(now.getTime() + settings.intervalMinutes * 60_000)),
      ))));
    }
  }

  // Expired actions are rejected by their handlers, so cleanup only needs to run hourly.
  if (now.getUTCMinutes() === 0) {
    try {
      if (scheduleStorage.kind === "d1") {
        await cleanupD1ReminderActions(scheduleStorage.db, now);
        await cleanupExpiredD1ScheduleActions(scheduleStorage.db, now);
      } else {
        await db
          .delete(waterReminderActionsTable)
          .where(lt(waterReminderActionsTable.expiresAt, now));
        await db
          .delete(customScheduleActionsTable)
          .where(lt(customScheduleActionsTable.expiresAt, now));
      }
    } catch (error) {
      // Reminder delivery should continue if callback-action cleanup is temporarily unavailable.
      console.error("Unable to clean up expired Telegram reminder actions", error);
    }
  }

  let customSchedules: CustomScheduleReminder[];
  if (scheduleStorage.kind === "d1") {
    const schedules = await listAllD1CustomSchedules(scheduleStorage.db);
    const userIds = [...new Set(schedules.map(({ userId }) => userId))];
    const telegramSettings = await listD1TelegramSettings(scheduleStorage.db, userIds);
    const settingsByUser = new Map(telegramSettings.map((settings) => [settings.userId, settings]));
    customSchedules = [];
    for (const schedule of schedules) {
      const settings = settingsByUser.get(schedule.userId);
      if (!settings) continue;
      customSchedules.push({
        ...schedule,
        telegramChatId: settings.telegramChatId,
        telegramEnabled: settings.telegramEnabled,
        quietHoursEnabled: settings.quietHoursEnabled,
        quietHoursStart: settings.quietHoursStart,
        quietHoursEnd: settings.quietHoursEnd,
      });
      if (customSchedules.length === 500) break;
    }
  } else {
    customSchedules = await db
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
  }

  const weekdayNumber: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };

  const changedScheduleUsers = new Set<string>();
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

    const claimed = scheduleStorage.kind === "d1"
      ? await claimD1ScheduleTrigger(
        scheduleStorage.db,
        schedule.id,
        schedule.lastTriggeredAt,
        schedule.lastTriggeredOn,
        schedule.repeatIntervalMinutes && occurrenceKey ? occurrenceKey : null,
        localDate,
        now,
      )
      : (await db
        .update(customSchedulesTable)
        .set({
          ...(schedule.repeatIntervalMinutes && occurrenceKey
            ? { lastTriggeredAt: occurrenceKey }
            : { lastTriggeredOn: localDate }),
          updatedAt: now,
        })
        .where(and(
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
        ))
        .returning({ id: customSchedulesTable.id }))[0];
    if (!claimed) continue;
    changedScheduleUsers.add(schedule.userId);

    const actionId = schedule.doneButtonEnabled ? crypto.randomUUID() : null;
    if (actionId) {
      const action = {
        id: actionId,
        customScheduleId: schedule.id,
        userId: schedule.userId,
        scheduledOn: localDate,
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60_000),
      };
      if (scheduleStorage.kind === "d1") {
        await insertD1ScheduleAction(scheduleStorage.db, action);
      } else {
        await db.insert(customScheduleActionsTable).values(action);
      }
    }

    const message = [
      `${schedule.icon || "🔔"} <b>${escapeTelegramHtml(schedule.title)}</b>`,
      ...(schedule.description
        ? ["", formatTelegramMessage(schedule.description)]
        : []),
      "",
      "<i>Daily reminder · Your Daily</i>",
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
      if (scheduleStorage.kind === "d1") {
        await markD1ScheduleOneTimeComplete(
          scheduleStorage.db,
          schedule.id,
          schedule.scheduleDate,
          localDate,
          now,
        );
      } else {
        await db
          .update(customSchedulesTable)
          .set({ enabled: false, updatedAt: now })
          .where(and(
            eq(customSchedulesTable.id, schedule.id),
            eq(customSchedulesTable.scheduleDate, schedule.scheduleDate),
            eq(customSchedulesTable.lastTriggeredOn, localDate),
          ));
      }
    } else if (!sent) {
      if (actionId) {
        if (scheduleStorage.kind === "d1") {
          await deleteD1ScheduleAction(scheduleStorage.db, actionId);
        } else {
          await db
            .delete(customScheduleActionsTable)
            .where(eq(customScheduleActionsTable.id, actionId));
        }
      }
      if (scheduleStorage.kind === "d1") {
        await restoreD1ScheduleTrigger(
          scheduleStorage.db,
          schedule.id,
          schedule.lastTriggeredAt,
          schedule.lastTriggeredOn,
          schedule.repeatIntervalMinutes && occurrenceKey ? occurrenceKey : null,
          localDate,
          now,
        );
      } else {
        await db
          .update(customSchedulesTable)
          .set({
            ...(schedule.repeatIntervalMinutes && occurrenceKey
              ? { lastTriggeredAt: schedule.lastTriggeredAt }
              : { lastTriggeredOn: schedule.lastTriggeredOn }),
            updatedAt: now,
          })
          .where(and(
            eq(customSchedulesTable.id, schedule.id),
            schedule.repeatIntervalMinutes && occurrenceKey
              ? eq(customSchedulesTable.lastTriggeredAt, occurrenceKey)
              : eq(customSchedulesTable.lastTriggeredOn, localDate),
          ));
      }
    }
  }
  await Promise.all([...changedScheduleUsers].map(invalidateCustomScheduleCache));
}
