# Permission catalog

The permission catalog is stored in `permissions`; per-user grants are stored in `user_permissions`; primary navigation is stored in `menus`. Apply `drizzle/0060_permissions_and_menus.sql` to create the tables, then `drizzle/0061_permission_catalog_seed.sql` to seed or repair the catalog and navigation rows.

| Permission key | Pages and APIs covered |
| --- | --- |
| `dashboard.view` | `/dashboard`; location service at `/api/v1/location` |
| `daily-tracking.view` | `/daily-tracking`; `/api/v1/daily-tracking-summary`, `/water-log`, `/water-settings`, `/wellness-progress`, and `/custom-schedules`. `/water-settings` is also available to `settings.view` for Telegram preferences. |
| `money-records.view` | `/tracking-spending`, `/settings/money`; `/api/v1/spending` (including item and export routes), `/money-settings`, and `/link-preview` |
| `overtime.view` | `/ot-record`, `/projects`, `/reports`, `/settings/salary`, `/settings/bonus-calculation`; `/api/v1/record` (including item and export routes), `/project`, `/salary-settings`, and `/bonus-calculation-settings` |
| `settings.view` | `/settings`, `/settings/profile`, `/settings/telegram`; `/api/v1/user`, `/telegram-settings/test`, `/api/auth/profile`, and `/api/auth/password` |
| `users.manage` | `/settings/users` and `/api/v1/admin/users`; admin only |

Administrators receive every permission and every active menu. New regular users receive all non-admin permissions. Existing users retain the access they had before the permissions migration, including the legacy `users.is_use_bonus` setting for overtime. Dashboard and Settings grants are required for regular users so they retain a usable home and account settings.

Authentication and sign-out endpoints are intentionally outside the feature catalog; they handle session establishment or teardown rather than access to a workspace module.
