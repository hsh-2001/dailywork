# Custom schedules on Cloudflare D1

Custom schedules and reminder settings/actions require D1 in every runtime.
The D1 tables are defined in
[`../db/d1/0001_custom_schedules.sql`](../db/d1/0001_custom_schedules.sql) and
[`../db/d1/0002_reminder_settings_actions.sql`](../db/d1/0002_reminder_settings_actions.sql) and
[`../db/d1/0003_tracking_logs.sql`](../db/d1/0003_tracking_logs.sql).

## Provision and populate D1

1. Create a D1 database with Wrangler:

   ```sh
   pnpm exec wrangler d1 create dailywork-custom-schedules
   ```

2. Add the returned `database_id` to the `d1_databases` section of
   `wrangler.jsonc`, using the binding name `CUSTOM_SCHEDULES_DB`. The Worker must have this
   binding before schedule or reminder routes run.

   ```jsonc
   "d1_databases": [
     {
       "binding": "CUSTOM_SCHEDULES_DB",
       "database_name": "dailywork-custom-schedules",
       "database_id": "<id returned by wrangler d1 create>"
     }
   ]
   ```

3. Apply the custom-schedule schema to the new, empty database:

   ```sh
   pnpm exec wrangler d1 execute dailywork-custom-schedules --remote --file=db/d1/0001_custom_schedules.sql
   ```

4. With `DATABASE_URL` set to the current Neon database, export the existing
   schedule definitions and actions to a local SQL file, then review it before
   importing. The export contains user IDs,
   schedule titles, descriptions, and action data; keep it private and do not
   commit it:

   ```sh
   pnpm exec tsx scripts/export-custom-schedules-d1.ts > custom-schedules-d1-import.sql
   pnpm exec wrangler d1 execute dailywork-custom-schedules --remote --file=custom-schedules-d1-import.sql
   ```

   The export uses plain `INSERT` statements and must only be imported into an
   empty D1 database. If an import is interrupted, verify both table counts
   before retrying; do not blindly import a second time.

5. Add the water/health reminder tables:

   ```sh
   pnpm exec wrangler d1 execute dailywork-custom-schedules --remote --file=db/d1/0002_reminder_settings_actions.sql
   ```

6. Export and review the water/eye/movement reminder settings and action
   records. Run this during a low-write window, keep the generated file private,
   and do not commit it:

   ```sh
   pnpm exec tsx scripts/export-reminder-data-d1.ts > reminder-d1-import.sql
   pnpm exec wrangler d1 execute dailywork-custom-schedules --remote --file=reminder-d1-import.sql
   ```

   The export reports expected row counts for all four tables. Compare those
   with D1 before deploying the Worker code that routes these tables to D1.
   Reminder data uses timestamp-guarded upserts; rerun the export/import once
   after deployment to reconcile writes that happened during the cutover.
   Re-importing does not overwrite newer D1 settings or action responses.

7. Apply the tracking-log schema:

   ```sh
   pnpm exec wrangler d1 execute dailywork-custom-schedules --remote --file=db/d1/0003_tracking_logs.sql
   ```

8. Pause water and wellness log writes for the cutover. Export the existing
   Neon logs, import them into D1, and verify both expected row counts before
   deploying the D1-backed log code. The export contains user IDs and tracking
   history; keep the generated file private and do not commit it. Imports use
   `INSERT OR IGNORE`, so they can be safely repeated to reconcile the copy:

   ```sh
   pnpm exec tsx scripts/export-tracking-logs-d1.ts > tracking-logs-d1-import.sql
   pnpm exec wrangler d1 execute dailywork-custom-schedules --remote --file=tracking-logs-d1-import.sql
   ```

9. Deploy only after schedule, reminder, and tracking-log data are present and
   verified in D1. D1 is authoritative for custom schedules, reminder settings,
   temporary reminder actions, water-intake logs, and wellness tracking logs.
   New D1 writes are not mirrored to Neon.

10. Compare row counts in D1 and Neon and take any needed Neon backup. Then apply
    both
    [`../drizzle/0057_drop_d1_migrated_tables.sql`](../drizzle/0057_drop_d1_migrated_tables.sql)
    and
    [`../drizzle/0058_drop_d1_tracking_logs.sql`](../drizzle/0058_drop_d1_tracking_logs.sql)
    to Neon. The Drizzle schema used by `pnpm db:push` excludes these eight
    tables, so a later schema push will not recreate them.

Water-intake and eye/movement tracking logs retain the existing three-day
cleanup policy after moving to D1. User identities and unrelated application
data continue using Neon.
