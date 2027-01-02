import { getCurrentAuthUser } from "@/modules/auth/server/current-user";
import { canPerform, hasPermission } from "@/modules/auth/server/permissions";
import { ApiResponse } from "@/shares/types/apiResponse";
import { readJsonBody } from "@/lib/api/request";
import type { NextRequest } from "next/server";
import { trackingDayKey } from "@/utils/tracking-day";
import { readTemporaryCache, waterTotalCacheKey, writeTemporaryCache } from "@/lib/temp-cache";
import { getWaterTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import { getCustomScheduleStorage } from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import { getD1WaterIntakeTotal, insertD1WaterIntakeLog } from "@/modules/daily-tracking/services/tracking-d1.server";

export async function GET() {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    if (!hasPermission(user, "daily-tracking.view")) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);
    const settings = await getWaterTrackingConfig(user.id);
    const loggedOn = trackingDayKey(settings.resetAt);
    const storage = getCustomScheduleStorage();
    const cacheKey = waterTotalCacheKey(user.id, loggedOn);
    const cachedTotal = await readTemporaryCache<number>(cacheKey);
    const totalMl = cachedTotal ?? await getD1WaterIntakeTotal(storage.db, user.id, loggedOn);
    if (cachedTotal === null) await writeTemporaryCache(cacheKey, totalMl);
    return ApiResponse.success({ totalMl });
  } catch (error) {
    console.error("Unable to load water intake", error);
    return ApiResponse.failed("Unable to load water intake", "DB_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentAuthUser();
    if (!user) return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);
    const parsedBody = await readJsonBody(request);
    const body = parsedBody.ok ? parsedBody.value : null;
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return ApiResponse.failed("A water log entry is required", "INVALID_INPUT", 400);
    }
    const values = body as Record<string, unknown>;
    const { amountMl } = values;
    const silent = values.silent === true;
    if (typeof amountMl !== "number" || !Number.isInteger(amountMl) || amountMl === 0 || Math.abs(amountMl) > 1000) {
      return ApiResponse.failed("Water amounts are invalid", "INVALID_INPUT", 400);
    }
    const action = amountMl < 0 ? "update" : "create";
    if (!canPerform(user, "daily-tracking", action)) return ApiResponse.failed("Permission denied", "FORBIDDEN", 403);

    const settings = await getWaterTrackingConfig(user.id);
    const loggedOn = trackingDayKey(settings.resetAt);
    const storage = getCustomScheduleStorage();
    const currentTotal = amountMl < 0
      ? await getD1WaterIntakeTotal(storage.db, user.id, loggedOn)
      : 0;
    const adjustedAmount = amountMl < 0 ? Math.max(amountMl, -currentTotal) : amountMl;
    if (adjustedAmount === 0) return ApiResponse.success({ sent: false, totalMl: currentTotal });

    await insertD1WaterIntakeLog(storage.db, {
      userId: user.id,
      amountMl: adjustedAmount,
      loggedOn,
      source: "manual",
    });
    const totalMl = await getD1WaterIntakeTotal(storage.db, user.id, loggedOn);
    await writeTemporaryCache(waterTotalCacheKey(user.id, loggedOn), totalMl);
    if (adjustedAmount < 1) return ApiResponse.success({ sent: false, totalMl });

    if (!settings.telegramEnabled || silent) {
      return ApiResponse.success({ sent: false, totalMl }, "Telegram water messages are disabled.");
    }

    const chatId = settings.telegramChatId || process.env.TELEGRAM_CHAT_ID;
    const token = process.env.TELEGRAM_API_TOKEN;
    const apiCenter = process.env.API_CENTER;
    if (!chatId || !token || !apiCenter) {
      return ApiResponse.failed("Telegram sending is not configured for this user.", "TELEGRAM_NOT_CONFIGURED", 503);
    }

    let endpoint: URL;
    try {
      const baseUrl = new URL(apiCenter);
      if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
        throw new Error("API_CENTER must be an HTTPS URL without embedded credentials.");
      }
      endpoint = new URL("/telegram/send", baseUrl);
    } catch {
      return ApiResponse.failed("The server Telegram endpoint is invalid.", "INVALID_TELEGRAM_ENDPOINT", 500);
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId,
        text: [
          "💧 <b>WATER LOGGED</b>",
          "",
          `🥤 <b>Just drank</b> · ${amountMl.toLocaleString("en-US")} ml`,
          `📊 <b>Today's total</b> · ${totalMl.toLocaleString("en-US")} / ${settings.goalMl.toLocaleString("en-US")} ml`,
        ].join("\n"),
        parse_mode: "HTML",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const responseBody = await response.text().catch(() => "");
    let responseData: { ok?: boolean; success?: boolean; description?: string; message?: string } | null = null;
    try {
      responseData = responseBody ? JSON.parse(responseBody) : null;
    } catch {
      // The sending service may not return JSON.
    }
    if (!response.ok || responseData?.ok === false || responseData?.success === false) {
      const error = responseData?.description ?? responseData?.message ?? `Telegram sender returned HTTP ${response.status}.`;
      console.error("Water log Telegram delivery failed", {
        status: response.status,
        responseBody: responseBody.slice(0, 1000) || undefined,
        requestId: response.headers.get("cf-ray") ?? response.headers.get("x-request-id") ?? undefined,
      });
      return ApiResponse.failed(error, "TELEGRAM_SEND_FAILED", 502);
    }

    return ApiResponse.success({ sent: true }, "Water log sent to Telegram.");
  } catch (error) {
    console.error("Unable to send water log to Telegram", error);
    return ApiResponse.failed("Unable to send water log to Telegram.", "TELEGRAM_SEND_FAILED", 500);
  }
}
