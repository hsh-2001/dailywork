// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
import { default as openNextWorker } from "./.open-next/worker.js";
import { runDueReminders } from "./services/reminder-cron";
import { runTechFeed } from "./services/tech-feed-cron";

export default {
  fetch: openNextWorker.fetch,
  async scheduled() {
    await Promise.allSettled([runDueReminders(), runTechFeed()]);
  },
};

// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
