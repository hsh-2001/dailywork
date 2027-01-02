import db from "@/db/db";
import { waterReminderSettingsTable } from "@/modules/daily-tracking/db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "@/modules/daily-tracking/db/tables/health_reminder_settings";
import { cacheUserData } from "@/lib/temp-cache";
import { eq } from "drizzle-orm";
import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import { getD1HealthReminderSettings, getD1WaterReminderSettings } from "@/modules/daily-tracking/services/reminder-d1.server";

export type WaterTrackingConfig = {
  resetAt: string;
  telegramEnabled: boolean;
  telegramChatId: string | null;
  goalMl: number;
};

export type WellnessTrackingConfig = { eyeReset: string; movementReset: string };

export function getWaterTrackingConfig(userId: string) {
  const storage = getCustomScheduleStorage();
  const cacheDomain = storage.kind === "d1" ? "water-tracking-settings-d1" : "water-tracking-settings";
  return cacheUserData<WaterTrackingConfig>(userId, cacheDomain, "current", async () => {
    if (storage.kind === "d1") {
      const settings = await getD1WaterReminderSettings(storage.db, userId);
      return {
        resetAt: settings?.dailyResetAt ?? "00:00",
        telegramEnabled: settings?.telegramEnabled ?? false,
        telegramChatId: settings?.telegramChatId ?? null,
        goalMl: settings?.goalMl ?? 2000,
      };
    }
    const [settings] = await db.select({
      resetAt: waterReminderSettingsTable.dailyResetAt,
      telegramEnabled: waterReminderSettingsTable.telegramEnabled,
      telegramChatId: waterReminderSettingsTable.telegramChatId,
      goalMl: waterReminderSettingsTable.goalMl,
    }).from(waterReminderSettingsTable).where(eq(waterReminderSettingsTable.userId, userId)).limit(1);
    return {
      resetAt: settings?.resetAt ?? "00:00",
      telegramEnabled: settings?.telegramEnabled ?? false,
      telegramChatId: settings?.telegramChatId ?? null,
      goalMl: settings?.goalMl ?? 2000,
    };
  });
}

export function getWellnessTrackingConfig(userId: string) {
  const storage = getCustomScheduleStorage();
  const cacheDomain = storage.kind === "d1" ? "wellness-tracking-settings-d1" : "wellness-tracking-settings";
  return cacheUserData<WellnessTrackingConfig>(userId, cacheDomain, "current", async () => {
    if (storage.kind === "d1") {
      const settings = await getD1HealthReminderSettings(storage.db, userId);
      return {
        eyeReset: settings?.eyeDailyResetAt ?? "00:00",
        movementReset: settings?.movementDailyResetAt ?? "00:00",
      };
    }
    const [settings] = await db.select({
      eyeReset: healthReminderSettingsTable.eyeDailyResetAt,
      movementReset: healthReminderSettingsTable.movementDailyResetAt,
    }).from(healthReminderSettingsTable).where(eq(healthReminderSettingsTable.userId, userId)).limit(1);
    return {
      eyeReset: settings?.eyeReset ?? "00:00",
      movementReset: settings?.movementReset ?? "00:00",
    };
  });
}
