import db from "@/db/db";
import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import { CUSTOM_SCHEDULE_ICON_SET, DEFAULT_CUSTOM_SCHEDULE_ICON } from "@/utils/custom-schedule-icons";
import { scheduleAlreadyPassedToday, todayInAppTimezone } from "@/utils/custom-schedule-time";
import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { invalidateCustomScheduleCache } from "@/lib/temp-cache";
import { getCachedCustomSchedules } from "@/modules/daily-tracking/services/custom-schedules.server";
import { deleteD1CustomSchedule, getCustomScheduleStorage, updateD1CustomSchedule } from "@/modules/daily-tracking/services/custom-schedule-d1.server";

type ScheduleInput = {
  title: string;
  icon: string;
  description: string;
  scheduledTime: string;
  scheduleDate: string | null;
  repeatIntervalMinutes: number | null;
  repeatUntilTime: string | null;
  daysOfWeek: number[];
  notificationEnabled: boolean;
  doneButtonEnabled: boolean;
  autoDisableAfterDone: boolean;
  enabled: boolean;
};

function parseScheduleInput(value: unknown): ScheduleInput | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 100) return null;
  if (input.icon !== undefined && (typeof input.icon !== "string" || !CUSTOM_SCHEDULE_ICON_SET.has(input.icon))) return null;
  if (input.description !== undefined && (typeof input.description !== "string" || input.description.length > 500)) return null;
  if (typeof input.scheduledTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.scheduledTime)) return null;
  const scheduleDate = input.scheduleDate === undefined ? null : input.scheduleDate;
  const repeatIntervalMinutes = input.repeatIntervalMinutes === undefined ? null : input.repeatIntervalMinutes;
  const repeatUntilTime = input.repeatUntilTime === undefined ? null : input.repeatUntilTime;
  if (scheduleDate !== null && (typeof scheduleDate !== "string" || !isValidScheduleDate(scheduleDate))) return null;
  if (typeof scheduleDate === "string" && scheduleDate < todayInAppTimezone()) return null;
  if ((repeatIntervalMinutes === null) !== (repeatUntilTime === null)) return null;
  if (repeatIntervalMinutes !== null && (typeof repeatIntervalMinutes !== "number" || !Number.isInteger(repeatIntervalMinutes) || repeatIntervalMinutes < 1 || repeatIntervalMinutes > 1440)) return null;
  if (repeatUntilTime !== null && (typeof repeatUntilTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(repeatUntilTime) || repeatUntilTime <= input.scheduledTime)) return null;
  if (scheduleDate && (repeatIntervalMinutes !== null || repeatUntilTime !== null)) return null;
  if (
    !Array.isArray(input.daysOfWeek) || (!scheduleDate && input.daysOfWeek.length === 0) ||
    input.daysOfWeek.some((day) => typeof day !== "number" || !Number.isInteger(day) || day < 1 || day > 7)
  ) return null;
  if (typeof input.notificationEnabled !== "boolean" || typeof input.enabled !== "boolean") return null;
  if (input.doneButtonEnabled !== undefined && typeof input.doneButtonEnabled !== "boolean") return null;
  if (input.autoDisableAfterDone !== undefined && typeof input.autoDisableAfterDone !== "boolean") return null;
  return {
    title: input.title.trim(),
    icon: typeof input.icon === "string" ? input.icon : DEFAULT_CUSTOM_SCHEDULE_ICON,
    description: typeof input.description === "string" ? input.description.trim() : "",
    scheduledTime: input.scheduledTime,
    scheduleDate,
    repeatIntervalMinutes,
    repeatUntilTime,
    daysOfWeek: scheduleDate ? [] : [...new Set(input.daysOfWeek as number[])].sort((a, b) => a - b),
    notificationEnabled: input.notificationEnabled,
    doneButtonEnabled: input.doneButtonEnabled === true,
    autoDisableAfterDone: input.autoDisableAfterDone === true,
    enabled: input.enabled,
  };
}

function isValidScheduleDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "daily-tracking", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id <= 0) return ApiResponse.failed("Schedule not found", "NOT_FOUND", 404);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    }
    const input = parseScheduleInput(parsedBody.value);
    if (!input) return ApiResponse.failed("Check the schedule name, time, date, and repeat days", "INVALID_INPUT", 400);

    const existingSchedules = await getCachedCustomSchedules(user.id);
    const duplicate = existingSchedules.some((schedule) =>
      schedule.id !== id &&
      schedule.title.toLocaleLowerCase() === input.title.toLocaleLowerCase() &&
      schedule.scheduledTime === input.scheduledTime &&
      schedule.scheduleDate === input.scheduleDate &&
      schedule.repeatIntervalMinutes === input.repeatIntervalMinutes &&
      schedule.repeatUntilTime === input.repeatUntilTime &&
      schedule.daysOfWeek.length === input.daysOfWeek.length &&
      schedule.daysOfWeek.every((day, index) => day === input.daysOfWeek[index]),
    );
    if (duplicate) return ApiResponse.failed("A schedule with this name, time, and repeat days already exists", "DUPLICATE_SCHEDULE", 409);

    const lastTriggeredOn = scheduleAlreadyPassedToday(input) ? todayInAppTimezone() : null;
    const updatedAt = new Date();
    const storage = getCustomScheduleStorage();
    const schedule = storage.kind === "d1"
      ? await updateD1CustomSchedule(storage.db, id, user.id, input, lastTriggeredOn, updatedAt)
      : (await db
        .update(customSchedulesTable)
        .set({
          ...input,
          lastTriggeredOn,
          lastTriggeredAt: null,
          updatedAt,
        })
        .where(and(eq(customSchedulesTable.id, id), eq(customSchedulesTable.userId, user.id)))
        .returning())[0];
    if (!schedule) return ApiResponse.failed("Schedule not found", "NOT_FOUND", 404);
    await invalidateCustomScheduleCache(user.id);
    return ApiResponse.success(schedule, "Schedule updated");
  } catch (error) {
    console.error("Unable to update custom schedule", error);
    return ApiResponse.failed("Unable to update custom schedule", "DB_ERROR", 500);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "daily-tracking", "delete")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id <= 0) return ApiResponse.failed("Schedule not found", "NOT_FOUND", 404);

    const storage = getCustomScheduleStorage();
    const schedule = storage.kind === "d1"
      ? await deleteD1CustomSchedule(storage.db, id, user.id)
      : (await db
        .delete(customSchedulesTable)
        .where(and(eq(customSchedulesTable.id, id), eq(customSchedulesTable.userId, user.id)))
        .returning({ id: customSchedulesTable.id }))[0];
    if (!schedule) return ApiResponse.failed("Schedule not found", "NOT_FOUND", 404);
    await invalidateCustomScheduleCache(user.id);
    return ApiResponse.success(schedule, "Schedule deleted");
  } catch (error) {
    console.error("Unable to delete custom schedule", error);
    return ApiResponse.failed("Unable to delete custom schedule", "DB_ERROR", 500);
  }
}
