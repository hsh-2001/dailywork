import db from "@/db/db";
import { customSchedulesTable } from "@/db/tables/custom_schedules";
import { customScheduleActionsTable } from "@/db/tables/custom_schedule_actions";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { CUSTOM_SCHEDULE_ICON_SET, DEFAULT_CUSTOM_SCHEDULE_ICON } from "@/utils/custom-schedule-icons";
import { APP_TZ } from "@/utils/datetime";
import { asc, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";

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

function todayInAppTimezone() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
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

    const schedules = await cacheUserData(user.id, "custom-schedules", "list", async () => {
      const rows = await db
        .select()
        .from(customSchedulesTable)
        .where(eq(customSchedulesTable.userId, user.id))
        .orderBy(asc(customSchedulesTable.scheduledTime), asc(customSchedulesTable.title));

      const actions = await db
        .select({ scheduleId: customScheduleActionsTable.customScheduleId, status: customScheduleActionsTable.status, usedAt: customScheduleActionsTable.usedAt, createdAt: customScheduleActionsTable.createdAt })
        .from(customScheduleActionsTable)
        .where(eq(customScheduleActionsTable.userId, user.id))
        .orderBy(desc(customScheduleActionsTable.createdAt));
      const latestActionBySchedule = new Map<number, string>();
      for (const action of actions) {
        if (!latestActionBySchedule.has(action.scheduleId)) {
          latestActionBySchedule.set(action.scheduleId, action.status === "pending" && action.usedAt ? "done" : action.status);
        }
      }
      return rows.map((schedule) => ({ ...schedule, actionStatus: latestActionBySchedule.get(schedule.id) ?? "pending" }));
    });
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return ApiResponse.failed("A valid JSON body is required", "INVALID_INPUT", 400);
    }
    const input = parseScheduleInput(body);
    if (!input) return ApiResponse.failed("Check the schedule name, time, date, and repeat days", "INVALID_INPUT", 400);

    const existing = await db
      .select({
        id: customSchedulesTable.id,
        title: customSchedulesTable.title,
        scheduledTime: customSchedulesTable.scheduledTime,
        scheduleDate: customSchedulesTable.scheduleDate,
        repeatIntervalMinutes: customSchedulesTable.repeatIntervalMinutes,
        repeatUntilTime: customSchedulesTable.repeatUntilTime,
        daysOfWeek: customSchedulesTable.daysOfWeek,
      })
      .from(customSchedulesTable)
      .where(eq(customSchedulesTable.userId, user.id));
    if (existing.length >= 100) return ApiResponse.failed("You can create up to 100 schedules", "SCHEDULE_LIMIT", 400);
    if (isDuplicate(input, existing)) {
      return ApiResponse.failed("A schedule with this name, time, and repeat days already exists", "DUPLICATE_SCHEDULE", 409);
    }

    const [schedule] = await db
      .insert(customSchedulesTable)
      .values({ userId: user.id, ...input })
      .returning();

    await invalidateUserDataCache(user.id, "custom-schedules");
    return ApiResponse.success(schedule, "Schedule created");
  } catch (error) {
    console.error("Unable to create custom schedule", error);
    return ApiResponse.failed("Unable to create custom schedule", "DB_ERROR", 500);
  }
}
