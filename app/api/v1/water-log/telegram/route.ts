import { recordWaterReminderAction } from "@/modules/daily-tracking/services/water-reminder-action";
import { ApiResponse } from "@/shares/types/apiResponse";
import type { NextRequest } from "next/server";
import { readJsonBody } from "@/lib/api/request";

const actionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const token = process.env.TELEGRAM_API_TOKEN;
  if (!token || request.headers.get("authorization") !== `Bearer ${token}`) {
    return ApiResponse.failed("Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const parsedBody = await readJsonBody(request);
    const body = parsedBody.ok ? parsedBody.value : null;
    const actionId = typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>).actionId
      : null;
    if (typeof actionId !== "string" || !actionIdPattern.test(actionId)) {
      return ApiResponse.failed("A valid water reminder action is required", "INVALID_INPUT", 400);
    }

    const result = await recordWaterReminderAction(actionId);
    if (result.status === "expired") {
      return ApiResponse.failed("This water reminder button has expired", "ACTION_EXPIRED", 410);
    }
    return ApiResponse.success({
      amountMl: result.amountMl,
      totalMl: result.totalMl,
      alreadyLogged: result.status === "already_logged",
    });
  } catch (error) {
    console.error("Unable to save Telegram water intake", error);
    return ApiResponse.failed("Unable to save water intake", "DB_ERROR", 500);
  }
}
