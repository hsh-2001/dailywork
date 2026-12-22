import db from "@/db/db";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "@/db/tables/health_reminder_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { APP_TZ } from "@/utils/datetime";
import { DEFAULT_MOVEMENT_REMINDER_ACTIONS, normalizeMovementReminderActions } from "@/utils/movement-reminder-messages";
import { DEFAULT_EYE_REMINDER_MESSAGE } from "@/utils/eye-reminder-message";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";

const defaults = {
  enabled: false,
  telegramEnabled: false,
  telegramChatId: "",
  quietHoursEnabled: true,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  timeZone: APP_TZ,
  intervalMinutes: 60,
  goalMl: 2000,
  servingMl: 250,
  dailyResetAt: "00:00",
  reminderMessage: "A quick reminder to pause and drink some water.",
  eyeBreakGoal: 8,
  eyeDailyResetAt: "00:00",
  eyeRemindersEnabled: false,
  eyeReminderIntervalMinutes: 20,
  eyeReminderMessage: DEFAULT_EYE_REMINDER_MESSAGE,
  movementGoalMinutes: 30,
  movementQuickAddMinutes: 5,
  movementLargeAddMinutes: 10,
  movementUndoMinutes: 5,
  movementDailyResetAt: "00:00",
  movementRemindersEnabled: false,
  movementReminderIntervalMinutes: 60,
  movementReminderMessage: DEFAULT_MOVEMENT_REMINDER_ACTIONS[0].message,
  movementReminderActions: DEFAULT_MOVEMENT_REMINDER_ACTIONS,
};

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);

    const cached = await cacheUserData(user.id, "water-settings", "current", async () => {
      const [[waterSettings], [healthSettings]] = await Promise.all([
      db
        .select({
          enabled: waterReminderSettingsTable.enabled,
          telegramEnabled: waterReminderSettingsTable.telegramEnabled,
          telegramChatId: waterReminderSettingsTable.telegramChatId,
          quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
          quietHoursStart: waterReminderSettingsTable.quietHoursStart,
          quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
          timeZone: waterReminderSettingsTable.timeZone,
          intervalMinutes: waterReminderSettingsTable.intervalMinutes,
          dailyResetAt: waterReminderSettingsTable.dailyResetAt,
          goalMl: waterReminderSettingsTable.goalMl,
          servingMl: waterReminderSettingsTable.servingMl,
          reminderMessage: waterReminderSettingsTable.reminderMessage,
        })
        .from(waterReminderSettingsTable)
        .where(eq(waterReminderSettingsTable.userId, user.id))
        .limit(1),
      db
        .select({
          eyeBreakGoal: healthReminderSettingsTable.eyeBreakGoal,
          eyeDailyResetAt: healthReminderSettingsTable.eyeDailyResetAt,
          eyeRemindersEnabled: healthReminderSettingsTable.eyeRemindersEnabled,
          eyeReminderIntervalMinutes: healthReminderSettingsTable.eyeReminderIntervalMinutes,
          eyeReminderMessage: healthReminderSettingsTable.eyeReminderMessage,
          movementGoalMinutes: healthReminderSettingsTable.movementGoalMinutes,
          movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
          movementLargeAddMinutes: healthReminderSettingsTable.movementLargeAddMinutes,
          movementUndoMinutes: healthReminderSettingsTable.movementUndoMinutes,
          movementDailyResetAt: healthReminderSettingsTable.movementDailyResetAt,
          movementRemindersEnabled: healthReminderSettingsTable.movementRemindersEnabled,
          movementReminderIntervalMinutes: healthReminderSettingsTable.movementReminderIntervalMinutes,
          movementReminderMessage: healthReminderSettingsTable.movementReminderMessage,
          movementReminderActions: healthReminderSettingsTable.movementReminderActions,
        })
        .from(healthReminderSettingsTable)
        .where(eq(healthReminderSettingsTable.userId, user.id))
        .limit(1),
      ]);

      return {
        settings: {
          ...defaults,
          ...waterSettings,
          ...healthSettings,
          movementReminderActions: normalizeMovementReminderActions(healthSettings?.movementReminderActions),
          eyeReminderMessage: healthSettings?.eyeReminderMessage || defaults.eyeReminderMessage,
          telegramChatId: waterSettings?.telegramChatId ?? "",
        },
        configured: Boolean(waterSettings || healthSettings),
      };
    });
    return ApiResponse.success(cached);
  } catch (error) {
    console.error("Unable to load water reminder settings", error);
    return ApiResponse.failed("Unable to load water reminder settings", "DB_ERROR", 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return ApiResponse.failed("Water reminder settings are required", "INVALID_INPUT", 400);
    }
    const values = body as Record<string, unknown>;
    const { enabled, telegramEnabled, intervalMinutes, goalMl, servingMl } = values;
    const [[existingSettings], [existingHealthSettings]] = await Promise.all([
      db
        .select({
          enabled: waterReminderSettingsTable.enabled,
          telegramEnabled: waterReminderSettingsTable.telegramEnabled,
          quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
          quietHoursStart: waterReminderSettingsTable.quietHoursStart,
          quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
          timeZone: waterReminderSettingsTable.timeZone,
          intervalMinutes: waterReminderSettingsTable.intervalMinutes,
          dailyResetAt: waterReminderSettingsTable.dailyResetAt,
          nextReminderAt: waterReminderSettingsTable.nextReminderAt,
          reminderMessage: waterReminderSettingsTable.reminderMessage,
        })
        .from(waterReminderSettingsTable)
        .where(eq(waterReminderSettingsTable.userId, user.id))
        .limit(1),
      db
        .select({
          eyeBreakGoal: healthReminderSettingsTable.eyeBreakGoal,
          eyeDailyResetAt: healthReminderSettingsTable.eyeDailyResetAt,
          eyeRemindersEnabled: healthReminderSettingsTable.eyeRemindersEnabled,
          eyeReminderIntervalMinutes: healthReminderSettingsTable.eyeReminderIntervalMinutes,
          eyeReminderMessage: healthReminderSettingsTable.eyeReminderMessage,
          nextEyeReminderAt: healthReminderSettingsTable.nextEyeReminderAt,
          movementGoalMinutes: healthReminderSettingsTable.movementGoalMinutes,
          movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
          movementLargeAddMinutes: healthReminderSettingsTable.movementLargeAddMinutes,
          movementUndoMinutes: healthReminderSettingsTable.movementUndoMinutes,
          movementDailyResetAt: healthReminderSettingsTable.movementDailyResetAt,
          movementRemindersEnabled: healthReminderSettingsTable.movementRemindersEnabled,
          movementReminderIntervalMinutes: healthReminderSettingsTable.movementReminderIntervalMinutes,
          movementReminderMessage: healthReminderSettingsTable.movementReminderMessage,
          movementReminderActions: healthReminderSettingsTable.movementReminderActions,
          nextMovementReminderAt: healthReminderSettingsTable.nextMovementReminderAt,
        })
        .from(healthReminderSettingsTable)
        .where(eq(healthReminderSettingsTable.userId, user.id))
        .limit(1),
    ]);
    const eyeBreakGoal = values.eyeBreakGoal ?? existingHealthSettings?.eyeBreakGoal ?? defaults.eyeBreakGoal;
    const eyeDailyResetAt = values.eyeDailyResetAt ?? existingHealthSettings?.eyeDailyResetAt ?? defaults.eyeDailyResetAt;
    const eyeRemindersEnabled = values.eyeRemindersEnabled ?? existingHealthSettings?.eyeRemindersEnabled ?? defaults.eyeRemindersEnabled;
    const eyeReminderIntervalMinutes = values.eyeReminderIntervalMinutes ?? existingHealthSettings?.eyeReminderIntervalMinutes ?? defaults.eyeReminderIntervalMinutes;
    const eyeReminderMessage = typeof values.eyeReminderMessage === "string" && values.eyeReminderMessage.trim()
      ? values.eyeReminderMessage.trim()
      : existingHealthSettings?.eyeReminderMessage || defaults.eyeReminderMessage;
    const movementGoalMinutes = values.movementGoalMinutes ?? existingHealthSettings?.movementGoalMinutes ?? defaults.movementGoalMinutes;
    const movementQuickAddMinutes = values.movementQuickAddMinutes ?? existingHealthSettings?.movementQuickAddMinutes ?? defaults.movementQuickAddMinutes;
    const movementLargeAddMinutes = values.movementLargeAddMinutes ?? existingHealthSettings?.movementLargeAddMinutes ?? defaults.movementLargeAddMinutes;
    const movementUndoMinutes = values.movementUndoMinutes ?? existingHealthSettings?.movementUndoMinutes ?? defaults.movementUndoMinutes;
    const movementDailyResetAt = values.movementDailyResetAt ?? existingHealthSettings?.movementDailyResetAt ?? defaults.movementDailyResetAt;
    const movementRemindersEnabled = values.movementRemindersEnabled ?? existingHealthSettings?.movementRemindersEnabled ?? defaults.movementRemindersEnabled;
    const movementReminderIntervalMinutes = values.movementReminderIntervalMinutes ?? existingHealthSettings?.movementReminderIntervalMinutes ?? defaults.movementReminderIntervalMinutes;
    const movementReminderMessage = typeof values.movementReminderMessage === "string"
      ? values.movementReminderMessage.trim() || defaults.movementReminderMessage
      : existingHealthSettings?.movementReminderMessage ?? defaults.movementReminderMessage;
    const movementReminderActions = normalizeMovementReminderActions(
      values.movementReminderActions ?? existingHealthSettings?.movementReminderActions ?? defaults.movementReminderActions,
    );
    const telegramChatId = typeof values.telegramChatId === "string" ? values.telegramChatId.trim() : "";
    const reminderMessage = typeof values.reminderMessage === "string" && values.reminderMessage.trim()
      ? values.reminderMessage.trim()
      : existingSettings?.reminderMessage ?? defaults.reminderMessage;
    const quietHoursEnabled = typeof values.quietHoursEnabled === "boolean" ? values.quietHoursEnabled : existingSettings?.quietHoursEnabled ?? defaults.quietHoursEnabled;
    const quietHoursStart = typeof values.quietHoursStart === "string" ? values.quietHoursStart : existingSettings?.quietHoursStart ?? defaults.quietHoursStart;
    const quietHoursEnd = typeof values.quietHoursEnd === "string" ? values.quietHoursEnd : existingSettings?.quietHoursEnd ?? defaults.quietHoursEnd;
    const dailyResetAt = values.dailyResetAt ?? existingSettings?.dailyResetAt ?? defaults.dailyResetAt;
    const timeZone = APP_TZ;
    const validClockTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (
      typeof enabled !== "boolean" ||
      typeof telegramEnabled !== "boolean" ||
      typeof quietHoursEnabled !== "boolean" ||
      !validClockTime(quietHoursStart) || !validClockTime(quietHoursEnd) || quietHoursStart === quietHoursEnd ||
      !validClockTime(dailyResetAt) || !validClockTime(eyeDailyResetAt) || !validClockTime(movementDailyResetAt) ||
      telegramChatId.length > 255 ||
      (telegramChatId !== "" && !/^(?:-?\d+|@[A-Za-z0-9_]{5,32})$/.test(telegramChatId)) ||
      typeof intervalMinutes !== "number" || !Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 240 ||
      typeof goalMl !== "number" || !Number.isInteger(goalMl) || goalMl < 250 || goalMl > 6000 ||
      typeof servingMl !== "number" || !Number.isInteger(servingMl) || servingMl < 100 || servingMl > 1000
      || reminderMessage.length > 500 ||
      typeof eyeBreakGoal !== "number" || !Number.isInteger(eyeBreakGoal) || eyeBreakGoal < 1 || eyeBreakGoal > 24 ||
      typeof eyeRemindersEnabled !== "boolean" ||
      typeof eyeReminderIntervalMinutes !== "number" || !Number.isInteger(eyeReminderIntervalMinutes) || eyeReminderIntervalMinutes < 1 || eyeReminderIntervalMinutes > 240 ||
      eyeReminderMessage.length > 500 ||
      typeof movementGoalMinutes !== "number" || !Number.isInteger(movementGoalMinutes) || movementGoalMinutes < 5 || movementGoalMinutes > 300 ||
      typeof movementQuickAddMinutes !== "number" || !Number.isInteger(movementQuickAddMinutes) || movementQuickAddMinutes < 1 || movementQuickAddMinutes > 120 ||
      typeof movementLargeAddMinutes !== "number" || !Number.isInteger(movementLargeAddMinutes) || movementLargeAddMinutes < 1 || movementLargeAddMinutes > 120 ||
      typeof movementUndoMinutes !== "number" || !Number.isInteger(movementUndoMinutes) || movementUndoMinutes < 1 || movementUndoMinutes > 120 ||
      typeof movementRemindersEnabled !== "boolean" ||
      typeof movementReminderIntervalMinutes !== "number" || !Number.isInteger(movementReminderIntervalMinutes) || movementReminderIntervalMinutes < 1 || movementReminderIntervalMinutes > 240 ||
      movementReminderMessage.length > 500 ||
      movementReminderActions.length > 20 ||
      movementReminderActions.some((action) =>
        action.title.length > 100 || action.description.length > 300 || action.message.length > 500,
      )
    ) {
      return ApiResponse.failed("Water reminder settings are outside the allowed ranges", "INVALID_INPUT", 400);
    }

    const now = new Date();
    const waterScheduleChanged = !existingSettings || enabled !== existingSettings.enabled || telegramEnabled !== existingSettings.telegramEnabled || intervalMinutes !== existingSettings.intervalMinutes;
    const eyeScheduleChanged = !existingHealthSettings || eyeRemindersEnabled !== existingHealthSettings.eyeRemindersEnabled || telegramEnabled !== existingSettings?.telegramEnabled || eyeReminderIntervalMinutes !== existingHealthSettings.eyeReminderIntervalMinutes;
    const movementScheduleChanged = !existingHealthSettings || movementRemindersEnabled !== existingHealthSettings.movementRemindersEnabled || telegramEnabled !== existingSettings?.telegramEnabled || movementReminderIntervalMinutes !== existingHealthSettings.movementReminderIntervalMinutes;
    const scheduleNext = (shouldSchedule: boolean, changed: boolean, current: Date | null | undefined, minutes: number) => {
      if (!shouldSchedule) return null;
      if (changed || !current) return new Date(now.getTime() + minutes * 60_000);
      return current;
    };
    const nextReminderAt = scheduleNext(enabled && telegramEnabled, waterScheduleChanged, existingSettings?.nextReminderAt, intervalMinutes);
    const nextEyeReminderAt = scheduleNext(eyeRemindersEnabled && telegramEnabled, eyeScheduleChanged, existingHealthSettings?.nextEyeReminderAt, eyeReminderIntervalMinutes);
    const nextMovementReminderAt = scheduleNext(movementRemindersEnabled && telegramEnabled, movementScheduleChanged, existingHealthSettings?.nextMovementReminderAt, movementReminderIntervalMinutes);
    const waterValues = {
      enabled,
      telegramEnabled,
      telegramChatId: telegramChatId || null,
      quietHoursEnabled,
      quietHoursStart,
      quietHoursEnd,
      timeZone,
      intervalMinutes,
      goalMl,
      servingMl,
      dailyResetAt,
      reminderMessage,
      nextReminderAt,
    };
    const healthValues = {
      eyeBreakGoal,
      eyeDailyResetAt,
      eyeRemindersEnabled,
      eyeReminderIntervalMinutes,
      eyeReminderMessage,
      nextEyeReminderAt,
      movementGoalMinutes,
      movementQuickAddMinutes,
      movementLargeAddMinutes,
      movementUndoMinutes,
      movementDailyResetAt,
      movementRemindersEnabled,
      movementReminderIntervalMinutes,
      movementReminderMessage,
      movementReminderActions,
      nextMovementReminderAt,
    };
    const [waterRows, healthRows] = await db.batch([
      db
        .insert(waterReminderSettingsTable)
        .values({ userId: user.id, ...waterValues })
        .onConflictDoUpdate({
          target: waterReminderSettingsTable.userId,
          set: { ...waterValues, updatedAt: now },
        })
        .returning({
          enabled: waterReminderSettingsTable.enabled,
          telegramEnabled: waterReminderSettingsTable.telegramEnabled,
          telegramChatId: waterReminderSettingsTable.telegramChatId,
          quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
          quietHoursStart: waterReminderSettingsTable.quietHoursStart,
          quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
          timeZone: waterReminderSettingsTable.timeZone,
          intervalMinutes: waterReminderSettingsTable.intervalMinutes,
          goalMl: waterReminderSettingsTable.goalMl,
          servingMl: waterReminderSettingsTable.servingMl,
          dailyResetAt: waterReminderSettingsTable.dailyResetAt,
          reminderMessage: waterReminderSettingsTable.reminderMessage,
        }),
      db
        .insert(healthReminderSettingsTable)
        .values({ userId: user.id, ...healthValues })
        .onConflictDoUpdate({
          target: healthReminderSettingsTable.userId,
          set: { ...healthValues, updatedAt: now },
        })
        .returning({
          eyeBreakGoal: healthReminderSettingsTable.eyeBreakGoal,
          eyeDailyResetAt: healthReminderSettingsTable.eyeDailyResetAt,
          eyeRemindersEnabled: healthReminderSettingsTable.eyeRemindersEnabled,
          eyeReminderIntervalMinutes: healthReminderSettingsTable.eyeReminderIntervalMinutes,
          eyeReminderMessage: healthReminderSettingsTable.eyeReminderMessage,
          movementGoalMinutes: healthReminderSettingsTable.movementGoalMinutes,
          movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
          movementLargeAddMinutes: healthReminderSettingsTable.movementLargeAddMinutes,
          movementUndoMinutes: healthReminderSettingsTable.movementUndoMinutes,
          movementDailyResetAt: healthReminderSettingsTable.movementDailyResetAt,
          movementRemindersEnabled: healthReminderSettingsTable.movementRemindersEnabled,
          movementReminderIntervalMinutes: healthReminderSettingsTable.movementReminderIntervalMinutes,
          movementReminderMessage: healthReminderSettingsTable.movementReminderMessage,
          movementReminderActions: healthReminderSettingsTable.movementReminderActions,
        }),
    ]);

    await invalidateUserDataCache(user.id, "water-settings");
    await Promise.all([
      invalidateUserDataCache(user.id, "water-tracking-settings"),
      invalidateUserDataCache(user.id, "wellness-tracking-settings"),
    ]);
    return ApiResponse.success(
      { ...waterRows[0], ...healthRows[0], telegramChatId: waterRows[0]?.telegramChatId ?? "" },
      "Water reminder settings saved",
    );
  } catch (error) {
    console.error("Unable to save water reminder settings", error);
    return ApiResponse.failed("Unable to save water reminder settings", "DB_ERROR", 500);
  }
}
