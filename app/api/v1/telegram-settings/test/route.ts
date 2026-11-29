import db from "@/db/db";
import { waterReminderSettingsTable } from "@/db/tables/water_reminder_settings";
import { getCurrentAuthUser } from "@/lib/auth/current-user";
import { ApiResponse } from "@/shares/types/apiResponse";
import { eq } from "drizzle-orm";

export async function POST() {
  try {
    const user = await getCurrentAuthUser();
    if (!user)
      return ApiResponse.failed("Authentication required", "UNAUTHORIZED", 401);

    const [settings] = await db
      .select({ chatId: waterReminderSettingsTable.telegramChatId })
      .from(waterReminderSettingsTable)
      .where(eq(waterReminderSettingsTable.userId, user.id))
      .limit(1);
    const chatId = settings?.chatId?.trim();
    if (!chatId) {
      return ApiResponse.failed(
        "Save your public group username or chat ID before sending a test.",
        "MISSING_CHAT_ID",
        400,
      );
    }

    const token = process.env.TELEGRAM_API_TOKEN;
    const apiCenter = process.env.API_CENTER;
    if (!token || !apiCenter) {
      return ApiResponse.failed(
        "Telegram sending is not configured on the server.",
        "TELEGRAM_NOT_CONFIGURED",
        503,
      );
    }

    let endpoint: URL;
    try {
      const baseUrl = new URL(apiCenter);
      if (
        baseUrl.protocol !== "https:" ||
        baseUrl.username ||
        baseUrl.password
      ) {
        throw new Error(
          "API_CENTER must be an HTTPS URL without embedded credentials.",
        );
      }
      endpoint = new URL("/telegram/send", baseUrl);
    } catch {
      return ApiResponse.failed(
        "The server Telegram endpoint is invalid.",
        "INVALID_TELEGRAM_ENDPOINT",
        500,
      );
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId,
        text: "✅ <b>Telegram test message</b> from Daily Work. Your group destination is connected.",
        parse_mode: "HTML",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const responseBody = await response.text().catch(() => "");
    let responseData: {
      ok?: boolean;
      success?: boolean;
      description?: string;
      message?: string;
    } | null = null;
    try {
      responseData = responseBody ? JSON.parse(responseBody) : null;
    } catch {
      // Keep a non-JSON response out of the user-facing error.
    }

    if (
      !response.ok ||
      responseData?.ok === false ||
      responseData?.success === false
    ) {
      const message =
        responseData?.description ??
        responseData?.message ??
        (response.status === 502
          ? "API_CENTER returned HTTP 502. Its Telegram sending service could not complete the request; check the API_CENTER service logs and bot credentials."
          : `Telegram sender returned HTTP ${response.status}.`);
      console.error("Telegram test message failed", {
        status: response.status,
        responseBody: responseBody.slice(0, 1000) || undefined,
        requestId:
          response.headers.get("cf-ray") ??
          response.headers.get("x-request-id") ??
          undefined,
      });
      return ApiResponse.failed(message, "TELEGRAM_SEND_FAILED", 502);
    }

    return ApiResponse.success(
      { sent: true },
      "Test message sent to your Telegram group.",
    );
  } catch (error) {
    console.error("Unable to send Telegram test message", error);
    return ApiResponse.failed(
      "Unable to send the Telegram test message.",
      "TELEGRAM_SEND_FAILED",
      500,
    );
  }
}
