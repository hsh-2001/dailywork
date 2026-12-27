# Custom schedules on Cloudflare D1

The application defaults to Neon. Set `CUSTOM_SCHEDULES_STORAGE` to `d1` only
after creating and populating the D1 database. The D1 tables are defined in
[`../db/d1/0001_custom_schedules.sql`](../db/d1/0001_custom_schedules.sql).

## Provision and populate D1

1. Create a D1 database with Wrangler:

   ```sh
   pnpm exec wrangler d1 create dailywork-custom-schedules
   ```

2. Add the returned `database_id` to the `d1_databases` section of
   `wrangler.jsonc`, using the binding name `CUSTOM_SCHEDULES_DB`. For example:

   ```jsonc
   "d1_databases": [
     {
       "binding": "CUSTOM_SCHEDULES_DB",
       "database_name": "dailywork-custom-schedules",
       "database_id": "<id returned by wrangler d1 create>"
     }
   ],
   "vars": {
     "CUSTOM_SCHEDULES_STORAGE": "neon"
   }
   ```

   Keep `CUSTOM_SCHEDULES_STORAGE` unset or set to `neon` while preparing the
   copy.

3. Apply the schema to the new, empty database:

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

5. Verify the schedule and action row counts in D1 match Neon. Then set
   `CUSTOM_SCHEDULES_STORAGE` to `d1` in the Worker `vars` and deploy.
   The Neon copy is left intact, but D1 becomes authoritative for custom
   schedule reads and writes after the switch. New D1 writes are not mirrored
   to Neon, so switching back requires reconciling changes made after cutover.

The D1 path covers custom schedule definitions, action state, reminder-trigger
updates, Telegram action callbacks, and schedule cache snapshots. Water and
health reminder settings and their action records remain in Neon; the
minute-by-minute reminder job will still access Neon for those features.
