import db from "@/db/db";
import { waterIntakeLogsTable, waterReminderActionsTable } from "@/db/tables/water_intake";
import { and, eq, gt, sum } from "drizzle-orm";
import { APP_TZ } from "@/utils/datetime";
import { ApiResponse } from "@/shares/types/apiResponse";
import type { NextRequest } from "next/server";

function todayInAppTimeZone() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export async function POST(request: NextRequest) {
  const token = process.env.TELEGRAM_API_TOKEN;
  if (!token || request.headers.get("authorization") !== `Bearer ${token}`) {
    return ApiResponse.failed("Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const actionId = typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>).actionId
      : null;
    if (typeof actionId !== "string" || !/^[0-9a-f-]{36}$/i.test(actionId)) {
      return ApiResponse.failed("A valid water reminder action is required", "INVALID_INPUT", 400);
    }

    const now = new Date();
    const [action] = await db.select().from(waterReminderActionsTable).where(and(
      eq(waterReminderActionsTable.id, actionId),
      gt(waterReminderActionsTable.expiresAt, now),
    )).limit(1);
    if (!action) return ApiResponse.failed("This water reminder button has expired", "ACTION_EXPIRED", 410);

    const loggedOn = todayInAppTimeZone();
    const [inserted] = await db.insert(waterIntakeLogsTable).values({
      userId: action.userId,
      amountMl: action.amountMl,
      loggedOn,
      source: "telegram",
      actionId: action.id,
    }).onConflictDoNothing({ target: waterIntakeLogsTable.actionId }).returning({ id: waterIntakeLogsTable.id });

    if (inserted) {
      await db.update(waterReminderActionsTable).set({ usedAt: now })
        .where(eq(waterReminderActionsTable.id, action.id));
    }

    const [total] = await db.select({ amountMl: sum(waterIntakeLogsTable.amountMl) })
      .from(waterIntakeLogsTable)
      .where(and(eq(waterIntakeLogsTable.userId, action.userId), eq(waterIntakeLogsTable.loggedOn, loggedOn)));
    return ApiResponse.success({
      amountMl: action.amountMl,
      totalMl: Number(total?.amountMl ?? 0),
      alreadyLogged: !inserted,
    });
  } catch (error) {
    console.error("Unable to save Telegram water intake", error);
    return ApiResponse.failed("Unable to save water intake", "DB_ERROR", 500);
  }
}
