-- Idempotently seed the app's permission catalog and primary navigation.
INSERT INTO "permissions" ("key", "label", "description", "is_admin_only", "sort_order") VALUES
  ('dashboard.view', 'Dashboard', 'Open the dashboard and dashboard services.', false, 10),
  ('daily-tracking.view', 'Daily tracking', 'View and manage daily tracking, wellness progress, and reminders.', false, 20),
  ('money-records.view', 'Money records', 'View and manage income, outcome, categories, budgets, and exports.', false, 30),
  ('overtime.view', 'Overtime tools', 'View and manage OT records, projects, overtime settings, and reports.', false, 40),
  ('settings.view', 'Settings', 'Manage personal profile and notification settings.', false, 50),
  ('users.manage', 'Manage users', 'View users and manage account status, display names, and permissions.', true, 60)
ON CONFLICT ("key") DO UPDATE SET
  "label" = EXCLUDED."label",
  "description" = EXCLUDED."description",
  "is_admin_only" = EXCLUDED."is_admin_only",
  "sort_order" = EXCLUDED."sort_order";

INSERT INTO "menus" ("key", "label", "mobile_label", "href", "icon", "section", "permission_id", "sort_order", "is_active")
SELECT item.key, item.label, item.mobile_label, item.href, item.icon, item.section, permission.id, item.sort_order, true
FROM (VALUES
  ('dashboard', 'Dashboard', null, '/dashboard', 'LayoutDashboard', 'Overview', 'dashboard.view', 10),
  ('daily-tracking', 'Daily Tracking', 'Daily', '/daily-tracking', 'Droplets', 'Tracking', 'daily-tracking.view', 20),
  ('money-records', 'Money records', null, '/tracking-spending', 'WalletCards', 'Tracking', 'money-records.view', 30),
  ('ot-records', 'OT Records', null, '/ot-record', 'ClipboardList', 'Overtime', 'overtime.view', 40),
  ('ot-budget', 'OT budget', null, '/reports', 'ChartNoAxesCombined', 'Overtime', 'overtime.view', 50),
  ('settings', 'Settings', null, '/settings', 'Settings', 'Preferences', 'settings.view', 60),
  ('user-management', 'User management', 'Users', '/settings/users', 'UsersRound', 'Preferences', 'users.manage', 70)
) AS item(key, label, mobile_label, href, icon, section, permission_key, sort_order)
JOIN "permissions" permission ON permission."key" = item.permission_key
ON CONFLICT ("key") DO UPDATE SET
  "label" = EXCLUDED."label",
  "mobile_label" = EXCLUDED."mobile_label",
  "href" = EXCLUDED."href",
  "icon" = EXCLUDED."icon",
  "section" = EXCLUDED."section",
  "permission_id" = EXCLUDED."permission_id",
  "sort_order" = EXCLUDED."sort_order",
  "is_active" = true;

-- Preserve existing OT access from the legacy preference while ensuring all
-- existing linked users receive the other standard workspace permissions.
INSERT INTO "user_permissions" ("user_id", "permission_id")
SELECT app_user."user_id", permission."id"
FROM "users" app_user
CROSS JOIN "permissions" permission
WHERE app_user."user_id" IS NOT NULL
  AND permission."is_admin_only" = false
  AND (permission."key" <> 'overtime.view' OR app_user."is_use_bonus" = true)
ON CONFLICT DO NOTHING;

-- The designated admin account bypasses individual permission assignments.
UPDATE "users"
SET "role" = 'ADMIN', "is_active" = true
WHERE lower("email") = 'senghong.acleda@gmail.com';
