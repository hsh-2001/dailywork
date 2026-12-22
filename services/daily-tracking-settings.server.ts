import db from "@/db/db";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { healthReminderSettingsTable } from "@/db/tables/health_reminder_settings";
import { cacheUserData } from "@/lib/temp-cache";
import { eq } from "drizzle-orm";

export type WaterTrackingConfig = {
  resetAt: string;
  telegramEnabled: boolean;
  telegramChatId: string | null;
  goalMl: number;
};

export type WellnessTrackingConfig = { eyeReset: string; movementReset: string };

export function getWaterTrackingConfig(userId: string) {
  return cacheUserData<WaterTrackingConfig>(userId, "water-tracking-settings", "current", async () => {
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
  return cacheUserData<WellnessTrackingConfig>(userId, "wellness-tracking-settings", "current", async () => {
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
