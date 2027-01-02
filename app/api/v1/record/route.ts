import db from "@/db/db";
import { otRecordTable } from "@/modules/overtime/db/tables/ot_records";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { getUserRecordPage } from "@/modules/overtime/services/record.server";
import { notifyRecordChange } from "@/modules/overtime/services/record-notification.server";
import {
  ApiPageResponse,
  ApiResponse,
} from "../../../../shares/types/apiResponse";
import { and, eq, inArray } from "drizzle-orm";
import { getPagination } from "@/lib/api/pagination";
import { NextRequest } from "next/server";
import { cacheUserData, invalidateUserDataCache } from "@/lib/temp-cache";
import {
  duplicateWorkDateResponse,
  isDuplicateWorkDateError,
  isValidWorkDate,
  parseBreakInterval,
} from "@/modules/overtime/api/record-errors";
import { readJsonBody } from "@/lib/api/request";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "overtime", "view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const { page, pageSize } = getPagination(req);
    const params = req.nextUrl.searchParams;
    const dateFrom = params.get("dateFrom") || "";
    const dateTo = params.get("dateTo") || "";
    const project = params.get("project")?.trim() ?? "";
    const bookingStatus = params.get("bookingStatus") ?? "";
    const submitStatus = params.get("submitStatus") ?? "";

    if ((dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) ||
      (dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) ||
      (dateFrom && Number.isNaN(Date.parse(`${dateFrom}T00:00:00Z`))) ||
      (dateTo && Number.isNaN(Date.parse(`${dateTo}T00:00:00Z`))) ||
      (dateFrom && dateTo && dateFrom > dateTo)) {
      return ApiResponse.failed("Invalid work date range", "INVALID_INPUT", 400);
    }
    if ((bookingStatus && !["PENDING", "BOOKED", "CANCELLED"].includes(bookingStatus)) ||
      (submitStatus && !["NOT_SUBMITTED", "SUBMITTED", "APPROVED", "REJECTED"].includes(submitStatus))) {
      return ApiResponse.failed("Invalid OT Record status filter", "INVALID_INPUT", 400);
    }

    const recordFilters = {
      page,
      pageSize,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      project,
      bookingStatus,
      submitStatus,
    };
    const cacheVariant = JSON.stringify(recordFilters);
    const recordPage = await cacheUserData(user.id, "records", cacheVariant, () => getUserRecordPage(user.id, recordFilters));

    return ApiPageResponse.success(
      recordPage.data,
      recordPage.pagination,
      recordPage.summary,
      "Records retrieved successfully",
    );
  } catch (error) {
    console.error("Error fetching records:", error);

    return ApiResponse.failed("Failed to retrieve records", "DB_ERROR", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "overtime", "create")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok || typeof parsedBody.value !== "object" || parsedBody.value === null || Array.isArray(parsedBody.value)) {
      return ApiResponse.failed("A valid record object is required", "INVALID_INPUT", 400);
    }
    const body = parsedBody.value as Record<string, any>;

    const { workDate, startTime, endTime, project, task, note } = body;
    const rawProjects: unknown = body.projects;
    const projects: string[] = typeof project === "string" && project.trim() ? [project.trim()] : [];
    if (Array.isArray(rawProjects)) {
      const validProjects: string[] = [];
      for (const item of rawProjects) {
        if (typeof item === "string" && item.trim()) validProjects.push(item.trim());
      }
      projects.splice(0, projects.length, ...new Set(validProjects));
    }
    const breakStartTime = body.breakStartTime ?? null;
    const breakEndTime = body.breakEndTime ?? null;
    const dayType = body.dayType ?? "NORMAL";
    const bookingStatus = body.bookingStatus ?? "PENDING";
    const submitStatus = body.submitStatus ?? "NOT_SUBMITTED";

    if (!workDate || !startTime || !endTime) {
      return ApiResponse.failed(
        "Work date, start time and end time are required to save an OT Record",
        "INVALID_INPUT",
        400,
      );
    }
    if (!isValidWorkDate(workDate)) {
      return ApiResponse.failed("Invalid work date", "INVALID_DATE", 400);
    }
    if ((Array.isArray(rawProjects) && rawProjects.some((item) => typeof item !== "string" || item.length > 100)) || projects.length > 20) {
      return ApiResponse.failed("Invalid project selection", "INVALID_INPUT", 400);
    }

    if (!["PENDING", "BOOKED", "CANCELLED"].includes(bookingStatus) ||
      !["NOT_SUBMITTED", "SUBMITTED", "APPROVED", "REJECTED"].includes(submitStatus)) {
      return ApiResponse.failed("Invalid booking or submit status", "INVALID_INPUT", 400);
    }
    if (!["NORMAL", "NORMAL_HOLIDAY", "SPECIAL_DAY"].includes(dayType)) {
      return ApiResponse.failed("Invalid OT Record day type", "INVALID_INPUT", 400);
    }

    const start = new Date(startTime);
    const end = endTime ? new Date(endTime) : null;

    if (isNaN(start.getTime()) || (end && isNaN(end.getTime()))) {
      return ApiResponse.failed(
        "Invalid start time or end time",
        "INVALID_DATE",
        400,
      );
    }

    if (end && end <= start) {
      return ApiResponse.failed(
        "End time must be after start time",
        "INVALID_TIME_RANGE",
        400,
      );
    }

    const elapsedMinutes = end
      ? Math.floor((end.getTime() - start.getTime()) / (1000 * 60))
      : null;
    const breakInterval = parseBreakInterval(breakStartTime, breakEndTime, start, end);
    if (breakInterval.error) return ApiResponse.failed(breakInterval.error, "INVALID_TIME_RANGE", 400);
    const totalMinutes = elapsedMinutes === null ? null : elapsedMinutes - breakInterval.breakMinutes;

    const existingRecord = await db
      .select({ id: otRecordTable.id })
      .from(otRecordTable)
      .where(and(eq(otRecordTable.userId, user.id), eq(otRecordTable.workDate, workDate)))
      .limit(1);
    if (existingRecord.length > 0) return duplicateWorkDateResponse();

    const result = await db
      .insert(otRecordTable)
      .values({
        userId: user.id,
        workDate: workDate,
        startTime: new Date(startTime),
        endTime: end,
        totalMinutes: totalMinutes,
        breakStartTime: breakInterval.breakStart,
        breakEndTime: breakInterval.breakEnd,
        project: projects[0] ?? null,
        projects,
        task: task ?? null,
        note: note ?? null,
        dayType,
        bookingStatus,
        submitStatus,
      })
      .returning();

    notifyRecordChange(result[0], "created", user.id);
    await invalidateUserDataCache(user.id, "records");

    return ApiResponse.success(result[0], "Record created successfully");
  } catch (error) {
    if (isDuplicateWorkDateError(error)) return duplicateWorkDateResponse();
    console.error("Error creating record:", error);

    return ApiResponse.failed("Failed to create record", "DB_ERROR", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "overtime", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const parsedBody = await readJsonBody(req);
    if (!parsedBody.ok || typeof parsedBody.value !== "object" || parsedBody.value === null || Array.isArray(parsedBody.value)) {
      return ApiResponse.failed("A record status update object is required", "INVALID_INPUT", 400);
    }
    const body = parsedBody.value as Record<string, any>;
    const { ids, bookingStatus, submitStatus } = body;
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > 100 ||
      ids.some((id: unknown) => typeof id !== "number" || !Number.isInteger(id) || id <= 0) ||
      new Set(ids).size !== ids.length
    ) {
      return ApiResponse.failed("Record IDs must be a unique list of 1 to 100 positive integers", "INVALID_INPUT", 400);
    }
    if (bookingStatus === undefined && submitStatus === undefined) {
      return ApiResponse.failed("At least one status must be provided", "INVALID_INPUT", 400);
    }
    if (
      (bookingStatus !== undefined && !["PENDING", "BOOKED", "CANCELLED"].includes(bookingStatus)) ||
      (submitStatus !== undefined && !["NOT_SUBMITTED", "SUBMITTED", "APPROVED", "REJECTED"].includes(submitStatus))
    ) {
      return ApiResponse.failed("Invalid booking or submit status", "INVALID_INPUT", 400);
    }

    const statuses: {
      bookingStatus?: "PENDING" | "BOOKED" | "CANCELLED";
      submitStatus?: "NOT_SUBMITTED" | "SUBMITTED" | "APPROVED" | "REJECTED";
    } = {};
    if (bookingStatus !== undefined) statuses.bookingStatus = bookingStatus;
    if (submitStatus !== undefined) statuses.submitStatus = submitStatus;

    const records = await db
      .update(otRecordTable)
      .set(statuses)
      .where(and(eq(otRecordTable.userId, user.id), inArray(otRecordTable.id, ids)))
      .returning({ id: otRecordTable.id });

    if (records.length) await invalidateUserDataCache(user.id, "records");
    return ApiResponse.success(
      { updatedCount: records.length },
      "Record statuses updated successfully",
    );
  } catch (error) {
    console.error("Error updating record statuses:", error);
    return ApiResponse.failed("Failed to update record statuses", "DB_ERROR", 500);
  }
}
