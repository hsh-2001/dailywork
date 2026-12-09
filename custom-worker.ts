// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
import { default as openNextWorker } from "./.open-next/worker.js";
import { runDueReminders } from "./services/reminder-cron";
import { runTechFeed } from "./services/tech-feed-cron";

export default {
  fetch: openNextWorker.fetch,
  async scheduled() {
    const jobs = [
      { name: "reminders", run: runDueReminders() },
      { name: "tech feed", run: runTechFeed() },
    ];
    const results = await Promise.allSettled(jobs.map(({ run }) => run));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(`Scheduled ${jobs[index].name} job failed`, result.reason);
      }
    });
  },
};

// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
