// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
import { default as openNextWorker } from "./.open-next/worker.js";
import { runDueReminders } from "./modules/daily-tracking/jobs/reminder-cron";
import { runDataRetentionCleanup } from "./modules/maintenance/jobs/data-retention-cron";
import { syncCustomScheduleCacheIfDue } from "./modules/daily-tracking/services/custom-schedule-cache-sync.server";

export default {
  fetch: openNextWorker.fetch,
  async scheduled(_controller: unknown, env: CloudflareEnv) {
    const jobs = [
      { name: "reminders", run: runDueReminders(new Date(), env) },
      { name: "data retention cleanup", run: runDataRetentionCleanup() },
    ];
    const results = await Promise.allSettled(jobs.map(({ run }) => run));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(`Scheduled ${jobs[index].name} job failed`, result.reason);
      }
    });
    try {
      await syncCustomScheduleCacheIfDue(env.DAILY_WORK_CACHE, env.CF_VERSION_METADATA.id, new Date(), env);
    } catch (error) {
      console.error("Scheduled custom schedule KV refresh failed", error);
    }
  },
};

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
