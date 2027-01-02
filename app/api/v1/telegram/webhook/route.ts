import { recordWaterReminderAction } from "@/modules/daily-tracking/services/water-reminder-action";
import db from "@/db/db";
import { customScheduleActionsTable } from "@/modules/daily-tracking/db/tables/custom_schedule_actions";
import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { wellnessTrackingActionsTable } from "@/modules/daily-tracking/db/tables/wellness_tracking";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { readJsonBody } from "@/lib/api/request";
import { trackingDayKey } from "@/utils/tracking-day";
import { deleteTemporaryCache, wellnessProgressCacheKey } from "@/lib/temp-cache";
import { invalidateCustomScheduleCache } from "@/lib/temp-cache";
import { getWellnessTrackingConfig } from "@/modules/daily-tracking/services/daily-tracking-settings.server";
import {
  claimD1ScheduleAction,
  completeD1CustomSchedule,
  getCustomScheduleStorage,
  getD1ScheduleAction,
  getD1ScheduleAutoDisable,
} from "@/modules/daily-tracking/services/custom-schedule-d1.server";
import {
  claimD1WellnessReminderAction,
  getD1WellnessReminderAction,
} from "@/modules/daily-tracking/services/reminder-d1.server";
import { insertD1WellnessTrackingLog } from "@/modules/daily-tracking/services/tracking-d1.server";

type TelegramCallbackQuery = {
  id: string;
  data: string;
  chatId: string | null;
  forwarded: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getCallbackQuery(update: unknown): TelegramCallbackQuery | null {
  if (!isRecord(update)) return null;
  const forwarded = isRecord(update.callbackQuery);
  const callback = forwarded ? update.callbackQuery : update.callback_query;
  if (!isRecord(callback)) return null;
  const { id, data, message } = callback;
  if (typeof id !== "string" || typeof data !== "string") return null;
  const chat = isRecord(message) && isRecord(message.chat) ? message.chat : null;
  const chatId = typeof chat?.id === "number" && Number.isSafeInteger(chat.id)
    ? String(chat.id)
    : null;
  return { id, data, chatId, forwarded };
}

function answerCallbackQuery(callbackQueryId: string, text: string, forwarded = false) {
  if (forwarded) return Response.json({ ok: true, answerText: text });
  return Response.json({
    method: "answerCallbackQuery",
    callback_query_id: callbackQueryId,
    text,
  });
}

async function sendWaterLogConfirmation(chatId: string | null, amountMl: number, totalMl: number) {
  const token = process.env.TELEGRAM_API_TOKEN;
  const apiCenter = process.env.API_CENTER;
  if (!chatId || !token || !apiCenter) {
    console.error("Water intake was logged, but its Telegram confirmation could not be sent because Telegram is not configured");
    return false;
  }

  let endpoint: URL;
  try {
    const baseUrl = new URL(apiCenter);
    if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) {
      throw new Error("API_CENTER must be an HTTPS URL without embedded credentials");
    }
    endpoint = new URL("/telegram/send", baseUrl);
  } catch (error) {
    console.error("Water intake was logged, but API_CENTER is invalid", error);
    return false;
  }

  try {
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
          `📊 <b>Today's total</b> · ${totalMl.toLocaleString("en-US")} ml`,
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
      // The sending service may return a non-JSON error body.
    }
    if (!response.ok || responseData?.ok === false || responseData?.success === false) {
      console.error("Unable to send water-log confirmation to Telegram", {
        status: response.status,
        responseBody: responseBody.slice(0, 1000) || undefined,
        requestId: response.headers.get("cf-ray") ?? response.headers.get("x-request-id") ?? undefined,
      });
      return false;
    }
    return true;
  } catch (error) {
    console.error("Unable to send water-log confirmation to Telegram", error);
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    const update = parsedBody.value;
    const callbackQuery = getCallbackQuery(update);
    if (!callbackQuery) return Response.json({ ok: true });
    if (callbackQuery.forwarded) {
      const authorization = request.headers.get("authorization")?.trim();
      if (!process.env.TELEGRAM_API_TOKEN || authorization !== `Bearer ${process.env.TELEGRAM_API_TOKEN}`) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const scheduleActionMatch = /^schedule:(done|reject):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(callbackQuery.data);
    if (scheduleActionMatch) {
      const status = scheduleActionMatch[1].toLowerCase() as "done" | "rejected";
      const actionId = scheduleActionMatch[2];
      const now = new Date();
      const storage = getCustomScheduleStorage();
      let action: {
        scheduledOn: string;
        expiresAt: Date;
        usedAt: Date | null;
        status: string;
        scheduleId: number;
        userId: string;
      } | undefined;
      if (storage.kind === "d1") {
        const d1Action = await getD1ScheduleAction(storage.db, actionId);
        if (d1Action) {
          action = { ...d1Action, scheduleId: d1Action.customScheduleId };
        }
      } else {
        action = (await db
          .select({
            scheduledOn: customScheduleActionsTable.scheduledOn,
            expiresAt: customScheduleActionsTable.expiresAt,
            usedAt: customScheduleActionsTable.usedAt,
            status: customScheduleActionsTable.status,
            scheduleId: customScheduleActionsTable.customScheduleId,
            userId: customScheduleActionsTable.userId,
          })
          .from(customScheduleActionsTable)
          .where(eq(customScheduleActionsTable.id, actionId))
          .limit(1))[0];
      }
      if (!action || action.expiresAt <= now) {
        return answerCallbackQuery(callbackQuery.id, "This reminder button has expired.", callbackQuery.forwarded);
      }
      if (action.usedAt) {
        return answerCallbackQuery(callbackQuery.id, `This reminder is already ${action.status === "rejected" ? "rejected" : "marked done"}.`, callbackQuery.forwarded);
      }

      const usedAction = storage.kind === "d1"
        ? await claimD1ScheduleAction(storage.db, actionId, now, status)
        : (await db
          .update(customScheduleActionsTable)
          .set({ usedAt: now, status })
          .where(and(
            eq(customScheduleActionsTable.id, actionId),
            isNull(customScheduleActionsTable.usedAt),
            gt(customScheduleActionsTable.expiresAt, now),
          ))
          .returning({ id: customScheduleActionsTable.id }))[0];
      if (!usedAction) {
        return answerCallbackQuery(callbackQuery.id, "This reminder already has a response.", callbackQuery.forwarded);
      }

      if (status === "done") {
        if (storage.kind === "d1") {
          const autoDisableAfterDone = await getD1ScheduleAutoDisable(storage.db, action.scheduleId);
          await completeD1CustomSchedule(
            storage.db,
            action.scheduleId,
            action.scheduledOn,
            autoDisableAfterDone,
            now,
          );
        } else {
          const [schedule] = await db
            .select({ autoDisableAfterDone: customSchedulesTable.autoDisableAfterDone })
            .from(customSchedulesTable)
            .where(eq(customSchedulesTable.id, action.scheduleId))
            .limit(1);
          await db
            .update(customSchedulesTable)
            .set({
              completedOn: action.scheduledOn,
              ...(schedule?.autoDisableAfterDone ? { enabled: false } : {}),
              updatedAt: now,
            })
            .where(eq(customSchedulesTable.id, action.scheduleId));
        }
      }
      await invalidateCustomScheduleCache(action.userId);
      return answerCallbackQuery(callbackQuery.id, status === "done" ? "Marked done ✅" : "Reminder rejected.", callbackQuery.forwarded);
    }

    const trackingActionMatch = /^track:(done|cancel|reject):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(callbackQuery.data);
    if (trackingActionMatch) {
      const status = trackingActionMatch[1].toLowerCase() === "done" ? "done" : "cancelled";
      const actionId = trackingActionMatch[2];
      const now = new Date();
      const storage = getCustomScheduleStorage();
      const action = storage.kind === "d1"
        ? await getD1WellnessReminderAction(storage.db, actionId)
        : (await db.select().from(wellnessTrackingActionsTable)
          .where(eq(wellnessTrackingActionsTable.id, actionId)).limit(1))[0];
      if (!action || action.expiresAt <= now) {
        return answerCallbackQuery(callbackQuery.id, "This tracking button has expired.", callbackQuery.forwarded);
      }
      if (action.usedAt) {
        return answerCallbackQuery(callbackQuery.id, action.status === "done" ? "Already completed ✅" : "Already cancelled.", callbackQuery.forwarded);
      }
      const claimed = storage.kind === "d1"
        ? await claimD1WellnessReminderAction(storage.db, actionId, status, now)
        : (await db.update(wellnessTrackingActionsTable)
          .set({ usedAt: now, status })
          .where(and(eq(wellnessTrackingActionsTable.id, actionId), isNull(wellnessTrackingActionsTable.usedAt), gt(wellnessTrackingActionsTable.expiresAt, now)))
          .returning({ id: wellnessTrackingActionsTable.id }))[0];
      if (!claimed) return answerCallbackQuery(callbackQuery.id, "This tracking reminder already has a response.", callbackQuery.forwarded);
      if (status === "done") {
        const settings = await getWellnessTrackingConfig(action.userId);
        const resetAt = action.activity === "eye" ? settings.eyeReset : settings.movementReset;
        await insertD1WellnessTrackingLog(storage.db, {
          userId: action.userId,
          activity: action.activity,
          amount: action.amount,
          loggedOn: trackingDayKey(resetAt, now),
          source: "telegram",
        });
        await deleteTemporaryCache(wellnessProgressCacheKey(action.userId));
      }
      const activityLabel = action.activity === "eye" ? "Eye break" : "Movement break";
      return answerCallbackQuery(callbackQuery.id, status === "done" ? `${activityLabel} completed ✅` : `${activityLabel} cancelled.`, callbackQuery.forwarded);
    }

    // Accept the original callback format used by commit 5f15e3d as well as
    // the current format, so buttons in already-sent reminders keep working.
    const match = /^water:(?:ask:)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(callbackQuery.data);
    if (!match) return answerCallbackQuery(callbackQuery.id, "This button is not supported.", callbackQuery.forwarded);

    const result = await recordWaterReminderAction(match[1]);
    if (result.status === "expired") {
      return answerCallbackQuery(callbackQuery.id, "This water reminder button has expired.");
    }
    if (result.status === "already_logged") {
      return answerCallbackQuery(callbackQuery.id, "This drink was already logged.");
    }
    const messageSent = await sendWaterLogConfirmation(callbackQuery.chatId, result.amountMl, result.totalMl);
    return answerCallbackQuery(
      callbackQuery.id,
      messageSent
        ? `Logged ${result.amountMl.toLocaleString("en-US")} ml.`
        : "Water logged, but the Telegram confirmation could not be sent.",
    );
  } catch (error) {
    console.error("Unable to process Telegram water reminder button", error);
    return Response.json({ error: "Unable to process Telegram button" }, { status: 500 });
  }
}
