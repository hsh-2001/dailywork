# your-daily

## Deploy to Cloudflare Workers

This project uses the OpenNext Cloudflare adapter to run the Next.js app on Workers.

1. Install dependencies with `pnpm install`.
2. Before deploying schema changes, apply the SQL migrations in `drizzle/` in numeric order through the latest migration. Before applying `drizzle/0057_drop_d1_migrated_tables.sql` and `drizzle/0058_drop_d1_tracking_logs.sql`, verify that all eight migrated tables have complete copies in D1 and back up Neon if you need to retain the old copies. `pnpm db:push` excludes these tables from the Neon schema. `pnpm deploy:all` runs `pnpm db:push` automatically to sync the Neon schema, but it does not apply the raw SQL migrations; apply those manually before deployment when needed.
3. For local Worker preview, keep `NEXTJS_ENV=development` in `.dev.vars`. Local secrets and application variables belong in `.env` (already gitignored).
4. Set production secrets before the first deploy:

   ```bash
   pnpm wrangler secret put DATABASE_URL
   pnpm wrangler secret put JWT_SECRET
   ```

   For Firebase email-link sign-in, set `FIREBASE_API_KEY` as a runtime secret on the backend Worker that serves `WORKER_API_ORIGIN` (`your-daily.senghong-learning.workers.dev` in this repo). The Pages build needs all four `NEXT_PUBLIC_FIREBASE_*` values to build the frontend. Enable Email link (passwordless sign-in) in Firebase Authentication. Password sign-up and sign-in use the PostgreSQL `users.password` column with salted PBKDF2 hashes; email verification is not required. Email links verify the address as part of sign-in and can link a verified Firebase identity to an existing Your Daily profile. `.env` is local only; configure production values in Cloudflare. The `pnpm deploy` command passes `--keep-vars` so dashboard-configured Worker variables survive redeploys.

   Configure `API_CENTER` and `TELEGRAM_API_TOKEN` as Worker secrets if the Telegram integration is used. `TELEGRAM_CHAT_ID` is an optional default destination; users can set their own group ID or @username in Settings → Telegram. See [the Telegram water reminder setup guide](docs/telegram-water-reminders.md) for setup and troubleshooting. Set `DAILY_TRACKING_URL` to the public Daily Tracking page URL if the app uses a custom domain; otherwise the reminder links to `dailywork-one.pages.dev`.

   User profile, projects, overtime records, and money settings use the `DAILY_WORK_CACHE` Workers KV namespace as a one-day read cache over Neon. Custom schedules, reminder settings/actions, water intake logs, and wellness tracking logs use D1; water totals and wellness progress are derived from those D1 logs. Successful edits invalidate the affected cache so the next read reloads from its source. Custom schedule snapshots, including latest action status, are refreshed from D1 twice daily and after a new Worker version runs its first scheduled event. KV invalidations can take up to about 30 seconds to reach another Cloudflare location, and cache errors fall back to the configured source. Entries expire automatically and do not act as permanent records.

   The backend Worker runs a Cron Trigger every minute. Water preferences are stored in D1's `water_reminder_settings`; eye and movement preferences are stored separately in D1's `health_reminder_settings`; user-created Daily Tracking routines and their actions are stored in D1. Custom schedules and reminder actions require the `CUSTOM_SCHEDULES_DB` binding in every runtime. The scheduled handler sends reminders when their schedules are due and Telegram delivery is enabled. The trigger runs in UTC, while custom routine times are evaluated in `Asia/Phnom_Penh`, matching the timezone shown in the schedule editor.
5. Build and run the Worker locally with `pnpm preview`.
6. Deploy the Worker with `pnpm deploy`, or update the Neon schema and deploy both the Worker and Pages frontend with `pnpm deploy:all`.

The backend Worker name and runtime settings are in `wrangler.jsonc`; it is named `your-daily` to match the Pages proxy origin. Add a custom domain in the Cloudflare dashboard or configure a `workers_dev`/route entry in that file.

Cloudflare's OpenNext adapter supports the app's Neon PostgreSQL connection through the serverless driver.

## Users and permissions

Apply `drizzle/0060_permissions_and_menus.sql` after the earlier migrations, then apply `drizzle/0061_permission_catalog_seed.sql`, `drizzle/0062_crud_permissions.sql`, and `drizzle/0063_user_management_menu_path.sql`. The migrations add user roles and the permission/menu tables, seed the project catalog, add per-module Create, Update, and Delete grants, and move the user management link to its standalone page. Existing users keep their previous module access, including OT access from `users.is_use_bonus`; their old module grants are expanded to matching CRUD grants. See [the permission catalog](docs/permissions.md) for each grant's page and API coverage.

Administrators can view and edit display names, grant feature permissions, and disable or re-enable accounts at User management in the main navigation. The user list is presented as a table, with a separate details page for each account. Disabled accounts cannot create a session. Permission checks apply to both page navigation and the related APIs. Dashboard and Settings access stay enabled for regular users. Administrator accounts always receive all permissions and cannot be disabled through user management.

New accounts receive the default non-administrator permissions. If the administrator email did not already have an account, the migration reserves it as an administrator profile. Sign in with a verified Firebase email link to link that profile to the Firebase identity. If the administrator account already existed, its current sign-in method continues to work.

The legacy `users.is_use_bonus` field remains synchronized with the `overtime.view` permission for existing overtime UI and API behavior.

## Deploy a static frontend to Cloudflare Pages

The Pages project serves a static Next.js export. Pages Functions proxy API requests to the Worker configured by `WORKER_API_ORIGIN` in `cloudflare-pages/wrangler.jsonc`.

1. Keep `WORKER_API_ORIGIN` in `cloudflare-pages/wrangler.jsonc` pointed at the backend Worker URL.
2. Create the Pages project once:

   ```bash
   pnpm exec wrangler pages project create dailywork-one --production-branch main
   ```

3. Build and deploy the frontend:

   ```bash
   pnpm pages:deploy
   ```

   The production site is available at `https://dailywork-one.pages.dev`.

The existing `pnpm deploy` command continues to deploy the full-stack Worker independently.
