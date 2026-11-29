import db from "@/db/db";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { APP_TZ } from "@/utils/datetime";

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
  reminderMessage: "A quick reminder to pause and drink some water.",
  eyeBreakGoal: 8,
  eyeRemindersEnabled: false,
  eyeReminderIntervalMinutes: 20,
  eyeReminderMessage: "",
  movementGoalMinutes: 30,
  movementRemindersEnabled: false,
  movementReminderIntervalMinutes: 60,
  movementReminderMessage: "Take a short stretch or movement break.",
};

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);

    const [settings] = await db
      .select({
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
        reminderMessage: waterReminderSettingsTable.reminderMessage,
        eyeBreakGoal: waterReminderSettingsTable.eyeBreakGoal,
        eyeRemindersEnabled: waterReminderSettingsTable.eyeRemindersEnabled,
        eyeReminderIntervalMinutes: waterReminderSettingsTable.eyeReminderIntervalMinutes,
        eyeReminderMessage: waterReminderSettingsTable.eyeReminderMessage,
        movementGoalMinutes: waterReminderSettingsTable.movementGoalMinutes,
        movementRemindersEnabled: waterReminderSettingsTable.movementRemindersEnabled,
        movementReminderIntervalMinutes: waterReminderSettingsTable.movementReminderIntervalMinutes,
        movementReminderMessage: waterReminderSettingsTable.movementReminderMessage,
      })
      .from(waterReminderSettingsTable)
      .where(eq(waterReminderSettingsTable.userId, user.id))
      .limit(1);

    return ApiResponse.success({
      settings: settings ? { ...settings, telegramChatId: settings.telegramChatId ?? "" } : defaults,
      configured: Boolean(settings),
    });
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
    const [existingSettings] = await db
      .select({
        enabled: waterReminderSettingsTable.enabled,
        telegramEnabled: waterReminderSettingsTable.telegramEnabled,
        quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
        quietHoursStart: waterReminderSettingsTable.quietHoursStart,
        quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
        timeZone: waterReminderSettingsTable.timeZone,
        intervalMinutes: waterReminderSettingsTable.intervalMinutes,
        nextReminderAt: waterReminderSettingsTable.nextReminderAt,
        reminderMessage: waterReminderSettingsTable.reminderMessage,
        eyeBreakGoal: waterReminderSettingsTable.eyeBreakGoal,
        eyeRemindersEnabled: waterReminderSettingsTable.eyeRemindersEnabled,
        eyeReminderIntervalMinutes: waterReminderSettingsTable.eyeReminderIntervalMinutes,
        eyeReminderMessage: waterReminderSettingsTable.eyeReminderMessage,
        nextEyeReminderAt: waterReminderSettingsTable.nextEyeReminderAt,
        movementGoalMinutes: waterReminderSettingsTable.movementGoalMinutes,
        movementRemindersEnabled: waterReminderSettingsTable.movementRemindersEnabled,
        movementReminderIntervalMinutes: waterReminderSettingsTable.movementReminderIntervalMinutes,
        movementReminderMessage: waterReminderSettingsTable.movementReminderMessage,
        nextMovementReminderAt: waterReminderSettingsTable.nextMovementReminderAt,
      })
      .from(waterReminderSettingsTable)
      .where(eq(waterReminderSettingsTable.userId, user.id))
      .limit(1);
    const eyeBreakGoal = values.eyeBreakGoal ?? existingSettings?.eyeBreakGoal ?? defaults.eyeBreakGoal;
    const eyeRemindersEnabled = values.eyeRemindersEnabled ?? existingSettings?.eyeRemindersEnabled ?? defaults.eyeRemindersEnabled;
    const eyeReminderIntervalMinutes = values.eyeReminderIntervalMinutes ?? existingSettings?.eyeReminderIntervalMinutes ?? defaults.eyeReminderIntervalMinutes;
    const eyeReminderMessage = typeof values.eyeReminderMessage === "string"
      ? values.eyeReminderMessage.trim()
      : existingSettings?.eyeReminderMessage ?? defaults.eyeReminderMessage;
    const movementGoalMinutes = values.movementGoalMinutes ?? existingSettings?.movementGoalMinutes ?? defaults.movementGoalMinutes;
    const movementRemindersEnabled = values.movementRemindersEnabled ?? existingSettings?.movementRemindersEnabled ?? defaults.movementRemindersEnabled;
    const movementReminderIntervalMinutes = values.movementReminderIntervalMinutes ?? existingSettings?.movementReminderIntervalMinutes ?? defaults.movementReminderIntervalMinutes;
    const movementReminderMessage = typeof values.movementReminderMessage === "string" && values.movementReminderMessage.trim()
      ? values.movementReminderMessage.trim()
      : existingSettings?.movementReminderMessage ?? defaults.movementReminderMessage;
    const telegramChatId = typeof values.telegramChatId === "string" ? values.telegramChatId.trim() : "";
    const reminderMessage = typeof values.reminderMessage === "string" && values.reminderMessage.trim()
      ? values.reminderMessage.trim()
      : existingSettings?.reminderMessage ?? defaults.reminderMessage;
    const quietHoursEnabled = typeof values.quietHoursEnabled === "boolean" ? values.quietHoursEnabled : existingSettings?.quietHoursEnabled ?? defaults.quietHoursEnabled;
    const quietHoursStart = typeof values.quietHoursStart === "string" ? values.quietHoursStart : existingSettings?.quietHoursStart ?? defaults.quietHoursStart;
    const quietHoursEnd = typeof values.quietHoursEnd === "string" ? values.quietHoursEnd : existingSettings?.quietHoursEnd ?? defaults.quietHoursEnd;
    const timeZone = APP_TZ;
    const validClockTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (
      typeof enabled !== "boolean" ||
      typeof telegramEnabled !== "boolean" ||
      typeof quietHoursEnabled !== "boolean" ||
      !validClockTime(quietHoursStart) || !validClockTime(quietHoursEnd) || quietHoursStart === quietHoursEnd ||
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
      typeof movementRemindersEnabled !== "boolean" ||
      typeof movementReminderIntervalMinutes !== "number" || !Number.isInteger(movementReminderIntervalMinutes) || movementReminderIntervalMinutes < 1 || movementReminderIntervalMinutes > 240 ||
      movementReminderMessage.length > 500
    ) {
      return ApiResponse.failed("Water reminder settings are outside the allowed ranges", "INVALID_INPUT", 400);
    }

    const now = new Date();
    const waterScheduleChanged = !existingSettings || enabled !== existingSettings.enabled || telegramEnabled !== existingSettings.telegramEnabled || intervalMinutes !== existingSettings.intervalMinutes;
    const eyeScheduleChanged = !existingSettings || eyeRemindersEnabled !== existingSettings.eyeRemindersEnabled || telegramEnabled !== existingSettings.telegramEnabled || eyeReminderIntervalMinutes !== existingSettings.eyeReminderIntervalMinutes;
    const movementScheduleChanged = !existingSettings || movementRemindersEnabled !== existingSettings.movementRemindersEnabled || telegramEnabled !== existingSettings.telegramEnabled || movementReminderIntervalMinutes !== existingSettings.movementReminderIntervalMinutes;
    const scheduleNext = (shouldSchedule: boolean, changed: boolean, current: Date | null | undefined, minutes: number) => {
      if (!shouldSchedule) return null;
      if (changed || !current) return new Date(now.getTime() + minutes * 60_000);
      return current;
    };
    const nextReminderAt = scheduleNext(enabled && telegramEnabled, waterScheduleChanged, existingSettings?.nextReminderAt, intervalMinutes);
    const nextEyeReminderAt = scheduleNext(eyeRemindersEnabled && telegramEnabled, eyeScheduleChanged, existingSettings?.nextEyeReminderAt, eyeReminderIntervalMinutes);
    const nextMovementReminderAt = scheduleNext(movementRemindersEnabled && telegramEnabled, movementScheduleChanged, existingSettings?.nextMovementReminderAt, movementReminderIntervalMinutes);
    const [settings] = await db
      .insert(waterReminderSettingsTable)
      .values({ userId: user.id, enabled, telegramEnabled, telegramChatId: telegramChatId || null, quietHoursEnabled, quietHoursStart, quietHoursEnd, timeZone, intervalMinutes, goalMl, servingMl, reminderMessage, nextReminderAt, eyeBreakGoal, eyeRemindersEnabled, eyeReminderIntervalMinutes, eyeReminderMessage, nextEyeReminderAt, movementGoalMinutes, movementRemindersEnabled, movementReminderIntervalMinutes, movementReminderMessage, nextMovementReminderAt })
      .onConflictDoUpdate({
        target: waterReminderSettingsTable.userId,
        set: { enabled, telegramEnabled, telegramChatId: telegramChatId || null, quietHoursEnabled, quietHoursStart, quietHoursEnd, timeZone, intervalMinutes, goalMl, servingMl, reminderMessage, nextReminderAt, eyeBreakGoal, eyeRemindersEnabled, eyeReminderIntervalMinutes, eyeReminderMessage, nextEyeReminderAt, movementGoalMinutes, movementRemindersEnabled, movementReminderIntervalMinutes, movementReminderMessage, nextMovementReminderAt, updatedAt: new Date() },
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
        reminderMessage: waterReminderSettingsTable.reminderMessage,
        eyeBreakGoal: waterReminderSettingsTable.eyeBreakGoal,
        eyeRemindersEnabled: waterReminderSettingsTable.eyeRemindersEnabled,
        eyeReminderIntervalMinutes: waterReminderSettingsTable.eyeReminderIntervalMinutes,
        eyeReminderMessage: waterReminderSettingsTable.eyeReminderMessage,
        movementGoalMinutes: waterReminderSettingsTable.movementGoalMinutes,
        movementRemindersEnabled: waterReminderSettingsTable.movementRemindersEnabled,
        movementReminderIntervalMinutes: waterReminderSettingsTable.movementReminderIntervalMinutes,
        movementReminderMessage: waterReminderSettingsTable.movementReminderMessage,
      });

    return ApiResponse.success(settings, "Water reminder settings saved");
  } catch (error) {
    console.error("Unable to save water reminder settings", error);
    return ApiResponse.failed("Unable to save water reminder settings", "DB_ERROR", 500);
  }
}
