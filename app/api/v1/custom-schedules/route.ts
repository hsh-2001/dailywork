import db from "@/db/db";
import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform, hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import { CUSTOM_SCHEDULE_ICON_SET, DEFAULT_CUSTOM_SCHEDULE_ICON } from "@/utils/custom-schedule-icons";
import { scheduleAlreadyPassedToday, todayInAppTimezone } from "@/utils/custom-schedule-time";
import type { NextRequest } from "next/server";
import { invalidateCustomScheduleCache } from "@/lib/temp-cache";
import { getCachedCustomSchedules } from "@/modules/daily-tracking/services/custom-schedules.server";
import { getCustomScheduleStorage, insertD1CustomSchedule } from "@/modules/daily-tracking/services/custom-schedule-d1.server";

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
  if (input.notificationEnabled !== undefined && typeof input.notificationEnabled !== "boolean") return null;
  if (input.doneButtonEnabled !== undefined && typeof input.doneButtonEnabled !== "boolean") return null;
  if (input.autoDisableAfterDone !== undefined && typeof input.autoDisableAfterDone !== "boolean") return null;
  if (input.enabled !== undefined && typeof input.enabled !== "boolean") return null;

  return {
    title: input.title.trim(),
    icon: typeof input.icon === "string" ? input.icon : DEFAULT_CUSTOM_SCHEDULE_ICON,
    description: typeof input.description === "string" ? input.description.trim() : "",
    scheduledTime: input.scheduledTime,
    scheduleDate,
    repeatIntervalMinutes,
    repeatUntilTime,
    daysOfWeek: scheduleDate ? [] : [...new Set(input.daysOfWeek as number[])].sort((a, b) => a - b),
    notificationEnabled: input.notificationEnabled !== false,
    doneButtonEnabled: input.doneButtonEnabled === true,
    autoDisableAfterDone: input.autoDisableAfterDone === true,
    enabled: input.enabled !== false,
  };
}

function isValidScheduleDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isDuplicate(input: ScheduleInput, existing: Array<{
  id: number;
  title: string;
  scheduledTime: string;
  scheduleDate: string | null;
  repeatIntervalMinutes: number | null;
  repeatUntilTime: string | null;
  daysOfWeek: number[];
}>, excludeId?: number) {
  return existing.some((schedule) =>
    schedule.title.toLocaleLowerCase() === input.title.toLocaleLowerCase() &&
    schedule.scheduledTime === input.scheduledTime &&
    schedule.scheduleDate === input.scheduleDate &&
    schedule.repeatIntervalMinutes === input.repeatIntervalMinutes &&
    schedule.repeatUntilTime === input.repeatUntilTime &&
    schedule.daysOfWeek.length === input.daysOfWeek.length &&
    schedule.daysOfWeek.every((day, index) => day === input.daysOfWeek[index]) &&
    schedule.id !== excludeId,
  );
}

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "daily-tracking.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const schedules = await getCachedCustomSchedules(user.id);
    return ApiResponse.success(schedules, "Custom schedules retrieved");
  } catch (error) {
    console.error("Unable to load custom schedules", error);
    return ApiResponse.failed("Unable to load custom schedules", "DB_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "daily-tracking", "create")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    }
    const input = parseScheduleInput(parsedBody.value);
    if (!input) return ApiResponse.failed("Check the schedule name, time, date, and repeat days", "INVALID_INPUT", 400);

    const existing = await getCachedCustomSchedules(user.id);
    if (existing.length >= 100) return ApiResponse.failed("You can create up to 100 schedules", "SCHEDULE_LIMIT", 400);
    if (isDuplicate(input, existing)) {
      return ApiResponse.failed("A schedule with this name, time, and repeat days already exists", "DUPLICATE_SCHEDULE", 409);
    }

    const lastTriggeredOn = scheduleAlreadyPassedToday(input) ? todayInAppTimezone() : null;
    const storage = getCustomScheduleStorage();
    const schedule = storage.kind === "d1"
      ? await insertD1CustomSchedule(storage.db, user.id, input, lastTriggeredOn)
      : (await db
        .insert(customSchedulesTable)
        .values({ userId: user.id, ...input, lastTriggeredOn })
        .returning())[0];

    await invalidateCustomScheduleCache(user.id);
    return ApiResponse.success(schedule, "Schedule created");
  } catch (error) {
    console.error("Unable to create custom schedule", error);
    return ApiResponse.failed("Unable to create custom schedule", "DB_ERROR", 500);
  }
}
