import "dotenv/config";
import db from "../db/db";
import { waterIntakeLogsTable } from "../modules/daily-tracking/db/tables/water_intake";
import { wellnessTrackingLogsTable } from "../modules/daily-tracking/db/tables/wellness_tracking";
import { insertStatement } from "./d1-export-helpers";

async function main() {
  const [waterLogs, wellnessLogs] = await Promise.all([
    db.select().from(waterIntakeLogsTable).orderBy(waterIntakeLogsTable.id),
    db.select().from(wellnessTrackingLogsTable).orderBy(wellnessTrackingLogsTable.id),
  ]);
  const statements = [
    "-- Tracking logs exported from Neon. Re-imports are safe because inserts ignore existing IDs.",
    `-- Expected water_intake_logs rows: ${waterLogs.length}`,
    `-- Expected wellness_tracking_logs rows: ${wellnessLogs.length}`,
    ...waterLogs.map((log) => insertStatement("water_intake_logs", [
      "id",
      "user_id",
      "amount_ml",
      "logged_on",
      "source",
      "action_id",
      "created_at",
    ], [
      log.id,
      log.userId,
      log.amountMl,
      log.loggedOn,
      log.source,
      log.actionId,
      log.createdAt,
    ], true)),
    ...wellnessLogs.map((log) => insertStatement("wellness_tracking_logs", [
      "id",
      "user_id",
      "activity",
      "amount",
      "logged_on",
      "source",
      "created_at",
    ], [
      log.id,
      log.userId,
      log.activity,
      log.amount,
      log.loggedOn,
      log.source,
      log.createdAt,
    ], true)),
  ];
  process.stdout.write(`${statements.join("\n")}\n`);
}

main().catch((error: unknown) => {
  console.error("Unable to export tracking logs from Neon", error);
  process.exitCode = 1;
});
