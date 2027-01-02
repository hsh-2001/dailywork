import db from "@/db/db";
import { waterReminderSettingsTable } from "@/modules/daily-tracking/db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "@/modules/daily-tracking/db/tables/health_reminder_settings";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { APP_TZ } from "@/utils/datetime";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";
import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import {
  getD1HealthReminderSettings,
  getD1WaterReminderSettings,
  upsertD1ReminderSettings,
} from "@/modules/daily-tracking/services/reminder-d1.server";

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
  eyeBreakGoal: 8,
  eyeDailyResetAt: "00:00",
  eyeRemindersEnabled: false,
  eyeReminderIntervalMinutes: 20,
  movementGoalMinutes: 30,
  movementQuickAddMinutes: 5,
  movementLargeAddMinutes: 10,
  movementUndoMinutes: 5,
  movementDailyResetAt: "00:00",
  movementRemindersEnabled: false,
  movementReminderIntervalMinutes: 60,
};

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "daily-tracking", "view") && !canPerform(user, "settings", "view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const storage = getCustomScheduleStorage();
    const cacheDomain = storage.kind === "d1" ? "water-settings-d1" : "water-settings";
    const cached = await cacheUserData(user.id, cacheDomain, "current", async () => {
      if (storage.kind === "d1") {
        const [waterSettings, healthSettings] = await Promise.all([
          getD1WaterReminderSettings(storage.db, user.id),
          getD1HealthReminderSettings(storage.db, user.id),
        ]);
        return {
          settings: {
            ...defaults,
            enabled: waterSettings?.enabled ?? defaults.enabled,
            telegramEnabled: waterSettings?.telegramEnabled ?? defaults.telegramEnabled,
            telegramChatId: waterSettings?.telegramChatId ?? "",
            quietHoursEnabled: waterSettings?.quietHoursEnabled ?? defaults.quietHoursEnabled,
            quietHoursStart: waterSettings?.quietHoursStart ?? defaults.quietHoursStart,
            quietHoursEnd: waterSettings?.quietHoursEnd ?? defaults.quietHoursEnd,
            timeZone: waterSettings?.timeZone ?? defaults.timeZone,
            intervalMinutes: waterSettings?.intervalMinutes ?? defaults.intervalMinutes,
            goalMl: waterSettings?.goalMl ?? defaults.goalMl,
            servingMl: waterSettings?.servingMl ?? defaults.servingMl,
            dailyResetAt: waterSettings?.dailyResetAt ?? defaults.dailyResetAt,
            eyeBreakGoal: healthSettings?.eyeBreakGoal ?? defaults.eyeBreakGoal,
            eyeDailyResetAt: healthSettings?.eyeDailyResetAt ?? defaults.eyeDailyResetAt,
            eyeRemindersEnabled: healthSettings?.eyeRemindersEnabled ?? defaults.eyeRemindersEnabled,
            eyeReminderIntervalMinutes: healthSettings?.eyeReminderIntervalMinutes ?? defaults.eyeReminderIntervalMinutes,
            movementGoalMinutes: healthSettings?.movementGoalMinutes ?? defaults.movementGoalMinutes,
            movementQuickAddMinutes: healthSettings?.movementQuickAddMinutes ?? defaults.movementQuickAddMinutes,
            movementLargeAddMinutes: healthSettings?.movementLargeAddMinutes ?? defaults.movementLargeAddMinutes,
            movementUndoMinutes: healthSettings?.movementUndoMinutes ?? defaults.movementUndoMinutes,
            movementDailyResetAt: healthSettings?.movementDailyResetAt ?? defaults.movementDailyResetAt,
            movementRemindersEnabled: healthSettings?.movementRemindersEnabled ?? defaults.movementRemindersEnabled,
            movementReminderIntervalMinutes: healthSettings?.movementReminderIntervalMinutes ?? defaults.movementReminderIntervalMinutes,
          },
          configured: Boolean(waterSettings || healthSettings),
        };
      }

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
          movementGoalMinutes: healthReminderSettingsTable.movementGoalMinutes,
          movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
          movementLargeAddMinutes: healthReminderSettingsTable.movementLargeAddMinutes,
          movementUndoMinutes: healthReminderSettingsTable.movementUndoMinutes,
          movementDailyResetAt: healthReminderSettingsTable.movementDailyResetAt,
          movementRemindersEnabled: healthReminderSettingsTable.movementRemindersEnabled,
          movementReminderIntervalMinutes: healthReminderSettingsTable.movementReminderIntervalMinutes,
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
    if (!canPerform(user, "daily-tracking", "update") && !canPerform(user, "settings", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    }
    const body = parsedBody.value;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return ApiResponse.failed("Water reminder settings are required", "INVALID_INPUT", 400);
    }
    const values = body as Record<string, unknown>;
    const { enabled, telegramEnabled, intervalMinutes, goalMl, servingMl } = values;
    const storage = getCustomScheduleStorage();
    let existingSettings;
    let existingHealthSettings;
    if (storage.kind === "d1") {
      [existingSettings, existingHealthSettings] = await Promise.all([
        getD1WaterReminderSettings(storage.db, user.id),
        getD1HealthReminderSettings(storage.db, user.id),
      ]);
    } else {
      [existingSettings, existingHealthSettings] = await Promise.all([
        db.select({
          enabled: waterReminderSettingsTable.enabled,
          telegramEnabled: waterReminderSettingsTable.telegramEnabled,
          quietHoursEnabled: waterReminderSettingsTable.quietHoursEnabled,
          quietHoursStart: waterReminderSettingsTable.quietHoursStart,
          quietHoursEnd: waterReminderSettingsTable.quietHoursEnd,
          timeZone: waterReminderSettingsTable.timeZone,
          intervalMinutes: waterReminderSettingsTable.intervalMinutes,
          dailyResetAt: waterReminderSettingsTable.dailyResetAt,
          nextReminderAt: waterReminderSettingsTable.nextReminderAt,
        })
        .from(waterReminderSettingsTable)
        .where(eq(waterReminderSettingsTable.userId, user.id))
        .limit(1).then(([row]) => row),
        db.select({
          eyeBreakGoal: healthReminderSettingsTable.eyeBreakGoal,
          eyeDailyResetAt: healthReminderSettingsTable.eyeDailyResetAt,
          eyeRemindersEnabled: healthReminderSettingsTable.eyeRemindersEnabled,
          eyeReminderIntervalMinutes: healthReminderSettingsTable.eyeReminderIntervalMinutes,
          nextEyeReminderAt: healthReminderSettingsTable.nextEyeReminderAt,
          movementGoalMinutes: healthReminderSettingsTable.movementGoalMinutes,
          movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
          movementLargeAddMinutes: healthReminderSettingsTable.movementLargeAddMinutes,
          movementUndoMinutes: healthReminderSettingsTable.movementUndoMinutes,
          movementDailyResetAt: healthReminderSettingsTable.movementDailyResetAt,
          movementRemindersEnabled: healthReminderSettingsTable.movementRemindersEnabled,
          movementReminderIntervalMinutes: healthReminderSettingsTable.movementReminderIntervalMinutes,
          nextMovementReminderAt: healthReminderSettingsTable.nextMovementReminderAt,
        })
        .from(healthReminderSettingsTable)
        .where(eq(healthReminderSettingsTable.userId, user.id))
        .limit(1).then(([row]) => row),
      ]);
    }
    const eyeBreakGoal = values.eyeBreakGoal ?? existingHealthSettings?.eyeBreakGoal ?? defaults.eyeBreakGoal;
    const eyeDailyResetAt = values.eyeDailyResetAt ?? existingHealthSettings?.eyeDailyResetAt ?? defaults.eyeDailyResetAt;
    const eyeRemindersEnabled = values.eyeRemindersEnabled ?? existingHealthSettings?.eyeRemindersEnabled ?? defaults.eyeRemindersEnabled;
    const eyeReminderIntervalMinutes = values.eyeReminderIntervalMinutes ?? existingHealthSettings?.eyeReminderIntervalMinutes ?? defaults.eyeReminderIntervalMinutes;
    const movementGoalMinutes = values.movementGoalMinutes ?? existingHealthSettings?.movementGoalMinutes ?? defaults.movementGoalMinutes;
    const movementQuickAddMinutes = values.movementQuickAddMinutes ?? existingHealthSettings?.movementQuickAddMinutes ?? defaults.movementQuickAddMinutes;
    const movementLargeAddMinutes = values.movementLargeAddMinutes ?? existingHealthSettings?.movementLargeAddMinutes ?? defaults.movementLargeAddMinutes;
    const movementUndoMinutes = values.movementUndoMinutes ?? existingHealthSettings?.movementUndoMinutes ?? defaults.movementUndoMinutes;
    const movementDailyResetAt = values.movementDailyResetAt ?? existingHealthSettings?.movementDailyResetAt ?? defaults.movementDailyResetAt;
    const movementRemindersEnabled = values.movementRemindersEnabled ?? existingHealthSettings?.movementRemindersEnabled ?? defaults.movementRemindersEnabled;
    const movementReminderIntervalMinutes = values.movementReminderIntervalMinutes ?? existingHealthSettings?.movementReminderIntervalMinutes ?? defaults.movementReminderIntervalMinutes;
    const telegramChatId = typeof values.telegramChatId === "string" ? values.telegramChatId.trim() : "";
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
      typeof servingMl !== "number" || !Number.isInteger(servingMl) || servingMl < 100 || servingMl > 1000 ||
      typeof eyeBreakGoal !== "number" || !Number.isInteger(eyeBreakGoal) || eyeBreakGoal < 1 || eyeBreakGoal > 24 ||
      typeof eyeRemindersEnabled !== "boolean" ||
      typeof eyeReminderIntervalMinutes !== "number" || !Number.isInteger(eyeReminderIntervalMinutes) || eyeReminderIntervalMinutes < 1 || eyeReminderIntervalMinutes > 240 ||
      typeof movementGoalMinutes !== "number" || !Number.isInteger(movementGoalMinutes) || movementGoalMinutes < 5 || movementGoalMinutes > 300 ||
      typeof movementQuickAddMinutes !== "number" || !Number.isInteger(movementQuickAddMinutes) || movementQuickAddMinutes < 1 || movementQuickAddMinutes > 120 ||
      typeof movementLargeAddMinutes !== "number" || !Number.isInteger(movementLargeAddMinutes) || movementLargeAddMinutes < 1 || movementLargeAddMinutes > 120 ||
      typeof movementUndoMinutes !== "number" || !Number.isInteger(movementUndoMinutes) || movementUndoMinutes < 1 || movementUndoMinutes > 120 ||
      typeof movementRemindersEnabled !== "boolean" ||
      typeof movementReminderIntervalMinutes !== "number" || !Number.isInteger(movementReminderIntervalMinutes) || movementReminderIntervalMinutes < 1 || movementReminderIntervalMinutes > 240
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
      nextReminderAt,
    };
    const healthValues = {
      eyeBreakGoal,
      eyeDailyResetAt,
      eyeRemindersEnabled,
      eyeReminderIntervalMinutes,
      nextEyeReminderAt,
      movementGoalMinutes,
      movementQuickAddMinutes,
      movementLargeAddMinutes,
      movementUndoMinutes,
      movementDailyResetAt,
      movementRemindersEnabled,
      movementReminderIntervalMinutes,
      nextMovementReminderAt,
    };
    let waterResponse;
    let healthResponse;
    if (storage.kind === "d1") {
      const [waterSettings, healthSettings] = await upsertD1ReminderSettings(
        storage.db,
        user.id,
        waterValues,
        healthValues,
        now,
      );
      waterResponse = {
        enabled: waterSettings.enabled,
        telegramEnabled: waterSettings.telegramEnabled,
        telegramChatId: waterSettings.telegramChatId,
        quietHoursEnabled: waterSettings.quietHoursEnabled,
        quietHoursStart: waterSettings.quietHoursStart,
        quietHoursEnd: waterSettings.quietHoursEnd,
        timeZone: waterSettings.timeZone,
        intervalMinutes: waterSettings.intervalMinutes,
        goalMl: waterSettings.goalMl,
        servingMl: waterSettings.servingMl,
        dailyResetAt: waterSettings.dailyResetAt,
      };
      healthResponse = {
        eyeBreakGoal: healthSettings.eyeBreakGoal,
        eyeDailyResetAt: healthSettings.eyeDailyResetAt,
        eyeRemindersEnabled: healthSettings.eyeRemindersEnabled,
        eyeReminderIntervalMinutes: healthSettings.eyeReminderIntervalMinutes,
        movementGoalMinutes: healthSettings.movementGoalMinutes,
        movementQuickAddMinutes: healthSettings.movementQuickAddMinutes,
        movementLargeAddMinutes: healthSettings.movementLargeAddMinutes,
        movementUndoMinutes: healthSettings.movementUndoMinutes,
        movementDailyResetAt: healthSettings.movementDailyResetAt,
        movementRemindersEnabled: healthSettings.movementRemindersEnabled,
        movementReminderIntervalMinutes: healthSettings.movementReminderIntervalMinutes,
      };
    } else {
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
          movementGoalMinutes: healthReminderSettingsTable.movementGoalMinutes,
          movementQuickAddMinutes: healthReminderSettingsTable.movementQuickAddMinutes,
          movementLargeAddMinutes: healthReminderSettingsTable.movementLargeAddMinutes,
          movementUndoMinutes: healthReminderSettingsTable.movementUndoMinutes,
          movementDailyResetAt: healthReminderSettingsTable.movementDailyResetAt,
          movementRemindersEnabled: healthReminderSettingsTable.movementRemindersEnabled,
          movementReminderIntervalMinutes: healthReminderSettingsTable.movementReminderIntervalMinutes,
          }),
      ]);
      waterResponse = waterRows[0];
      healthResponse = healthRows[0];
    }

    await Promise.all([
      invalidateUserDataCache(user.id, "water-settings"),
      invalidateUserDataCache(user.id, "water-settings-d1"),
      invalidateUserDataCache(user.id, "water-tracking-settings"),
      invalidateUserDataCache(user.id, "water-tracking-settings-d1"),
      invalidateUserDataCache(user.id, "wellness-tracking-settings"),
      invalidateUserDataCache(user.id, "wellness-tracking-settings-d1"),
    ]);
    return ApiResponse.success(
      { ...waterResponse, ...healthResponse, telegramChatId: waterResponse?.telegramChatId ?? "" },
      "Water reminder settings saved",
    );
  } catch (error) {
    console.error("Unable to save water reminder settings", error);
    return ApiResponse.failed("Unable to save water reminder settings", "DB_ERROR", 500);
  }
}
