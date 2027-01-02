import db from "@/db/db";
import { customScheduleActionsTable } from "@/modules/daily-tracking/db/tables/custom_schedule_actions";
import { customSchedulesTable } from "@/modules/daily-tracking/db/tables/custom_schedules";
import { usersTable } from "@/modules/auth/db/tables/users";
import { writeUserDataCacheSnapshot } from "@/lib/temp-cache";
import { asc, desc } from "drizzle-orm";
import {
  getCustomScheduleStorage,
  listAllD1CustomSchedulesWithActions,
} from "@/modules/daily-tracking/services/custom-schedule-d1.server";

const SYNC_STATE_KEY = "daily-work:custom-schedules:cache-sync";
const SYNC_RETRY_KEY = `${SYNC_STATE_KEY}:retry`;
const SYNC_INTERVAL_MS = 12 * 60 * 60 * 1000;
const RETRY_DELAY_SECONDS = 5 * 60;

type SyncState = { versionId: string; slot: number };

async function loadNeonCustomScheduleSnapshots() {
  const [schedules, actions] = await Promise.all([
    db.select().from(customSchedulesTable)
      .orderBy(asc(customSchedulesTable.userId), asc(customSchedulesTable.scheduledTime), asc(customSchedulesTable.title)),
    db.select({
      scheduleId: customScheduleActionsTable.customScheduleId,
      status: customScheduleActionsTable.status,
      usedAt: customScheduleActionsTable.usedAt,
      createdAt: customScheduleActionsTable.createdAt,
    }).from(customScheduleActionsTable)
      .orderBy(desc(customScheduleActionsTable.createdAt)),
  ]);
  const latestActionBySchedule = new Map<number, string>();
  for (const action of actions) {
    if (!latestActionBySchedule.has(action.scheduleId)) {
      latestActionBySchedule.set(
        action.scheduleId,
        action.status === "pending" && action.usedAt ? "done" : action.status,
      );
    }
  }
  return schedules.map((schedule) => ({
    ...schedule,
    actionStatus: latestActionBySchedule.get(schedule.id) ?? "pending",
  }));
}

async function refreshCustomScheduleSnapshots(cache: DailyWorkKvNamespace, env?: CloudflareEnv) {
  const storage = getCustomScheduleStorage(env);
  const [users, schedules] = await Promise.all([
    db.select({ userId: usersTable.userId }).from(usersTable),
    storage.kind === "d1"
      ? listAllD1CustomSchedulesWithActions(storage.db)
      : loadNeonCustomScheduleSnapshots(),
  ]);

  const schedulesByUser = new Map<string, typeof schedules>();
  for (const { userId } of users) {
    if (userId) schedulesByUser.set(userId, []);
  }
  for (const schedule of schedules) {
    const userSchedules = schedulesByUser.get(schedule.userId) ?? [];
    userSchedules.push(schedule);
    schedulesByUser.set(schedule.userId, userSchedules);
  }

  const usersWithSchedules = [...schedulesByUser.entries()];
  let cachedUserCount = 0;
  for (let offset = 0; offset < usersWithSchedules.length; offset += 20) {
    const batch = usersWithSchedules.slice(offset, offset + 20);
    const results = await Promise.all(batch.map(([userId, userSchedules]) =>
      writeUserDataCacheSnapshot(
        cache,
        userId,
        storage.kind === "d1" ? "custom-schedules-d1" : "custom-schedules",
        "list",
        userSchedules,
      ),
    ));
    if (results.some((success) => !success)) {
      throw new Error("One or more custom schedule snapshots could not be written to KV");
    }
    cachedUserCount += batch.length;
  }

  return cachedUserCount;
}

/** Refresh twice per 24 hours and once for each newly deployed Worker version. */
export async function syncCustomScheduleCacheIfDue(
  cache: DailyWorkKvNamespace,
  versionId: string,
  now = new Date(),
  env?: CloudflareEnv,
) {
  const slot = Math.floor(now.getTime() / SYNC_INTERVAL_MS);
  const [state, retryAt] = await Promise.all([
    cache.get<SyncState>(SYNC_STATE_KEY, { type: "json", cacheTtl: 30 }),
    cache.get(SYNC_RETRY_KEY, { type: "text", cacheTtl: 30 }),
  ]);
  if (state?.versionId === versionId && state.slot === slot) return;
  if (retryAt && Number(retryAt) > now.getTime()) return;

  try {
    const cachedUserCount = await refreshCustomScheduleSnapshots(cache, env);
    await cache.put(SYNC_STATE_KEY, JSON.stringify({ versionId, slot } satisfies SyncState));
    await cache.delete(SYNC_RETRY_KEY);
    console.info("Custom schedule KV snapshots refreshed", { cachedUserCount, versionId, slot });
  } catch (error) {
    console.error("Custom schedule KV refresh failed; it will retry", error);
    await cache.put(SYNC_RETRY_KEY, String(now.getTime() + RETRY_DELAY_SECONDS * 1000), {
      expirationTtl: RETRY_DELAY_SECONDS,
    }).catch((retryError: unknown) => {
      console.error("Unable to save custom schedule KV refresh retry time", retryError);
    });
    throw error;
  }
}
