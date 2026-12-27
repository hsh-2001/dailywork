# Custom schedules on Cloudflare D1

Custom schedules and reminder settings/actions require D1 in every runtime.
The D1 tables are defined in
[`../db/d1/0001_custom_schedules.sql`](../db/d1/0001_custom_schedules.sql) and
[`../db/d1/0002_reminder_settings_actions.sql`](../db/d1/0002_reminder_settings_actions.sql).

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

7. Deploy only after both schedule/action data and reminder data are present
   and verified in D1, then repeat the reminder export/import from step 6.
   D1 is authoritative for custom schedules, water/health reminder settings,
   next-run timestamps, and temporary reminder action state. New D1 writes are
   not mirrored to Neon.

8. Compare row counts in D1 and Neon and take any needed Neon backup. Then apply
   [`../drizzle/0057_drop_d1_migrated_tables.sql`](../drizzle/0057_drop_d1_migrated_tables.sql)
   to Neon. The Drizzle schema used by `pnpm db:push` excludes these six tables,
   so a later schema push will not recreate them.

Water-intake and eye/movement tracking logs remain in Neon. They are user
history, not reminder scheduler state. The minute-by-minute cron should no
longer query Neon for custom schedules or water/eye/movement reminder checks
after the expanded D1 Worker is deployed; unrelated application features
continue using Neon.
