// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
import { default as openNextWorker } from "./.open-next/worker.js";
import { runDueWaterReminders } from "./services/water-reminders.cron";

export default {
  fetch: openNextWorker.fetch,
  async scheduled() {
    await runDueWaterReminders();
  },
};

// @ts-ignore .open-next/worker.js is generated during the OpenNext build.
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";
