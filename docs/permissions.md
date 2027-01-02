# Permission catalog

The permission catalog is stored in `permissions`; per-user grants are stored in `user_permissions`; primary navigation is stored in `menus`. Apply `drizzle/0060_permissions_and_menus.sql` to create the tables, `drizzle/0061_permission_catalog_seed.sql` to seed or repair the catalog and navigation rows, `drizzle/0062_crud_permissions.sql` to add action-level grants, and `drizzle/0063_user_management_menu_path.sql` to move the user management link outside Settings. Existing module view grants are copied to the new action grants so access is preserved.

| Permission key | Pages and APIs covered |
| --- | --- |
| `dashboard.view` | `/dashboard`; location service at `/api/v1/location` |
| `daily-tracking.view/create/update/delete` | `/daily-tracking`; GET/POST `/api/v1/water-log`, GET/POST `/custom-schedules`, PUT/DELETE `/custom-schedules/[id]`, GET/POST `/wellness-progress`, and GET `/daily-tracking-summary`. Create, update, and delete map to the corresponding API actions. `/water-settings` uses daily tracking view/update or settings view/update. |
| `money-records.view/create/update/delete` | `/tracking-spending`, `/settings/money`; GET/POST `/api/v1/spending`, GET `/spending/recent-titles`, PUT/DELETE `/spending/[id]`, `/spending/export`, and GET/PUT `/money-settings`. Recent transaction titles are limited to the signed-in user's records. Link previews require View. |
| `overtime.view/create/update/delete` | `/ot-record`, `/projects`, `/reports`, `/settings/salary`, `/settings/bonus-calculation`; GET/POST/PATCH `/api/v1/record`, GET/PUT/DELETE `/record/[id]`, `/record/export`, GET/POST `/project`, PUT `/project/[id]`, and GET/PUT overtime settings. |
| `settings.view/update` | `/settings`, `/settings/profile`, `/settings/telegram`; `/api/v1/user`, `/telegram-settings/test`, `/api/auth/profile`, and `/api/auth/password`. |
| `users.manage` | `/users`, `/users/details`, and `/api/v1/admin/users`; admin only |

Administrators receive every permission and every active menu. New regular users receive all non-admin permissions. For regular users, Create, Update, and Delete also require View for the same module. Existing users retain the access they had before the permissions migration, including the legacy `users.is_use_bonus` setting for overtime. Dashboard and Settings View grants are required for regular users so they retain a usable home and account settings.

Authentication and sign-out endpoints are intentionally outside the feature catalog; they handle session establishment or teardown rather than access to a workspace module.
