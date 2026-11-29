import { recordWaterReminderAction } from "@/services/water-reminder-action";
import type { NextRequest } from "next/server";

type TelegramCallbackQuery = {
  id: string;
  data: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getCallbackQuery(update: unknown): TelegramCallbackQuery | null {
  if (!isRecord(update) || !isRecord(update.callback_query)) return null;
  const { id, data } = update.callback_query;
  return typeof id === "string" && typeof data === "string" ? { id, data } : null;
}

function answerCallbackQuery(callbackQueryId: string, text: string) {
  return Response.json({
    method: "answerCallbackQuery",
    callback_query_id: callbackQueryId,
    text,
  });
}

export async function POST(request: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret) {
    console.error("Telegram webhook rejected because TELEGRAM_WEBHOOK_SECRET is not configured");
    return Response.json({ error: "Telegram webhook is not configured" }, { status: 503 });
  }
  if (request.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const update: unknown = await request.json();
    const callbackQuery = getCallbackQuery(update);
    if (!callbackQuery) return Response.json({ ok: true });

    const match = /^water:ask:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(callbackQuery.data);
    if (!match) return answerCallbackQuery(callbackQuery.id, "This button is not supported.");

    const result = await recordWaterReminderAction(match[1]);
    if (result.status === "expired") {
      return answerCallbackQuery(callbackQuery.id, "This water reminder button has expired.");
    }
    if (result.status === "already_logged") {
      return answerCallbackQuery(callbackQuery.id, "This drink was already logged.");
    }
    return answerCallbackQuery(
      callbackQuery.id,
      `Logged ${result.amountMl.toLocaleString("en-US")} ml. Today's total: ${result.totalMl.toLocaleString("en-US")} ml.`,
    );
  } catch (error) {
    console.error("Unable to process Telegram water reminder button", error);
    return Response.json({ error: "Unable to process Telegram button" }, { status: 500 });
  }
}
