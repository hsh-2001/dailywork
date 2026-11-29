import db from "@/db/db";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";

const defaults = {
  enabled: false,
  telegramEnabled: false,
  telegramChatId: "",
  intervalMinutes: 60,
  goalMl: 2000,
  servingMl: 250,
  reminderMessage: "A quick reminder to pause and drink some water.",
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
        intervalMinutes: waterReminderSettingsTable.intervalMinutes,
        goalMl: waterReminderSettingsTable.goalMl,
        servingMl: waterReminderSettingsTable.servingMl,
        reminderMessage: waterReminderSettingsTable.reminderMessage,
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
    const telegramChatId = typeof values.telegramChatId === "string" ? values.telegramChatId.trim() : "";
    const reminderMessage = typeof values.reminderMessage === "string" && values.reminderMessage.trim()
      ? values.reminderMessage.trim()
      : defaults.reminderMessage;
    if (
      typeof enabled !== "boolean" ||
      typeof telegramEnabled !== "boolean" ||
      telegramChatId.length > 255 ||
      (telegramChatId !== "" && !/^(?:-?\d+|@[A-Za-z0-9_]{5,32})$/.test(telegramChatId)) ||
      typeof intervalMinutes !== "number" || !Number.isInteger(intervalMinutes) || intervalMinutes < 5 || intervalMinutes > 240 ||
      typeof goalMl !== "number" || !Number.isInteger(goalMl) || goalMl < 250 || goalMl > 6000 ||
      typeof servingMl !== "number" || !Number.isInteger(servingMl) || servingMl < 100 || servingMl > 1000
      || reminderMessage.length > 500
    ) {
      return ApiResponse.failed("Water reminder settings are outside the allowed ranges", "INVALID_INPUT", 400);
    }

    const nextReminderAt = enabled && telegramEnabled
      ? new Date(Date.now() + intervalMinutes * 60_000)
      : null;
    const [settings] = await db
      .insert(waterReminderSettingsTable)
      .values({ userId: user.id, enabled, telegramEnabled, telegramChatId: telegramChatId || null, intervalMinutes, goalMl, servingMl, reminderMessage, nextReminderAt })
      .onConflictDoUpdate({
        target: waterReminderSettingsTable.userId,
        set: { enabled, telegramEnabled, telegramChatId: telegramChatId || null, intervalMinutes, goalMl, servingMl, reminderMessage, nextReminderAt, updatedAt: new Date() },
      })
      .returning({
        enabled: waterReminderSettingsTable.enabled,
        telegramEnabled: waterReminderSettingsTable.telegramEnabled,
        telegramChatId: waterReminderSettingsTable.telegramChatId,
        intervalMinutes: waterReminderSettingsTable.intervalMinutes,
        goalMl: waterReminderSettingsTable.goalMl,
        servingMl: waterReminderSettingsTable.servingMl,
        reminderMessage: waterReminderSettingsTable.reminderMessage,
      });

    return ApiResponse.success(settings, "Water reminder settings saved");
  } catch (error) {
    console.error("Unable to save water reminder settings", error);
    return ApiResponse.failed("Unable to save water reminder settings", "DB_ERROR", 500);
  }
}
