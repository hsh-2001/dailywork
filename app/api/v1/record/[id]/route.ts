import db from "@/db/db";
import { otRecordTable } from "@/modules/overtime/db/tables/ot_records";
import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { notifyRecordChange } from "@/modules/overtime/services/record-notification.server";
import { and, eq, ne } from "drizzle-orm";
import { NextRequest } from "next/server";
import { invalidateUserDataCache } from "@/lib/temp-cache";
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

    const id = req.nextUrl.pathname.split("/").pop();
    if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
      return ApiResponse.failed("Invalid record ID", "INVALID_INPUT", 400);
    }

    const [record] = await db
      .select()
      .from(otRecordTable)
      .where(and(eq(otRecordTable.id, Number(id)), eq(otRecordTable.userId, user.id)))
      .limit(1);

    if (!record) return ApiResponse.failed("Record not found", "NOT_FOUND", 404);
    return ApiResponse.success({ ...record, projects: record.projects.length ? record.projects : record.project ? [record.project] : [] }, "Record retrieved successfully");
  } catch (error) {
    console.error("Error fetching record:", error);
    return ApiResponse.failed("Failed to retrieve record", "DB_ERROR", 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "overtime", "update")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const id = req.nextUrl.pathname.split("/").pop();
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

    if (!id || !Number.isInteger(Number(id)) || Number(id) <= 0 || !workDate || !startTime) {
      return ApiResponse.failed(
        "Record ID, work date and start time are required",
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
      .where(and(
        eq(otRecordTable.userId, user.id),
        eq(otRecordTable.workDate, workDate),
        ne(otRecordTable.id, Number(id)),
      ))
      .limit(1);
    if (existingRecord.length > 0) return duplicateWorkDateResponse();

    const result = await db
      .update(otRecordTable)
      .set({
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
      .where(
        and(
          eq(otRecordTable.id, Number(id)),
          eq(otRecordTable.userId, user.id),
        ),
      )
      .returning();

    if (result.length === 0) {
      return ApiResponse.failed("Record not found", "NOT_FOUND", 404);
    }

    notifyRecordChange(result[0], "updated", user.id);
    await invalidateUserDataCache(user.id, "records");

    return ApiResponse.success(result[0], "Record updated successfully");
  } catch (error) {
    if (isDuplicateWorkDateError(error)) return duplicateWorkDateResponse();
    console.error("Error updating record:", error);

    return ApiResponse.failed("Failed to update record", "DB_ERROR", 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!canPerform(user, "overtime", "delete")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const id = req.nextUrl.pathname.split("/").pop();
    if (!id) {
      return ApiResponse.failed("Record ID is required", "INVALID_INPUT", 400);
    }

    const result = await db
      .delete(otRecordTable)
      .where(
        and(
          eq(otRecordTable.id, Number(id)),
          eq(otRecordTable.userId, user.id),
        ),
      )
      .returning();

    if (result.length === 0) {
      return ApiResponse.failed("Record not found", "NOT_FOUND", 404);
    }

    await invalidateUserDataCache(user.id, "records");
    return ApiResponse.success(result[0], "Record deleted successfully");
  } catch (error) {
    console.error("Error deleting record:", error);

    return ApiResponse.failed("Failed to delete record", "DB_ERROR", 500);
  }
}
