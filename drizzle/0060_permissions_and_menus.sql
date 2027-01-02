ALTER TABLE "users"
ADD COLUMN IF NOT EXISTS "role" varchar(16) NOT NULL DEFAULT 'USER';

ALTER TABLE "users"
ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;

DO $$ BEGIN
  ALTER TABLE "users"
  ADD CONSTRAINT "users_role_check" CHECK ("role" IN ('USER', 'ADMIN'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "permissions" (
  "id" integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "key" varchar(100) NOT NULL UNIQUE,
  "label" varchar(100) NOT NULL,
  "description" varchar(255) NOT NULL,
  "is_admin_only" boolean NOT NULL DEFAULT false,
  "sort_order" integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "menus" (
  "id" integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "key" varchar(100) NOT NULL UNIQUE,
  "label" varchar(100) NOT NULL,
  "mobile_label" varchar(100),
  "href" varchar(255) NOT NULL UNIQUE,
  "icon" varchar(50) NOT NULL,
  "section" varchar(50) NOT NULL,
  "permission_id" integer NOT NULL REFERENCES "permissions"("id") ON DELETE RESTRICT,
  "sort_order" integer NOT NULL DEFAULT 0,
  "is_active" boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS "user_permissions" (
  "user_id" varchar(255) NOT NULL REFERENCES "users"("user_id") ON DELETE CASCADE,
  "permission_id" integer NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
  "created_at" timestamp NOT NULL DEFAULT now(),
  PRIMARY KEY ("user_id", "permission_id")
);

INSERT INTO "permissions" ("key", "label", "description", "is_admin_only", "sort_order") VALUES
  ('dashboard.view', 'Dashboard', 'Open the personal dashboard.', false, 10),
  ('daily-tracking.view', 'Daily tracking', 'View and update daily tracking and wellbeing reminders.', false, 20),
  ('money-records.view', 'Money records', 'View and manage personal income and outcome records.', false, 30),
  ('overtime.view', 'Overtime tools', 'Use OT Records, projects, and overtime estimates.', false, 40),
  ('settings.view', 'Settings', 'Open personal settings.', false, 50),
  ('users.manage', 'Manage users', 'View and manage user accounts and permissions.', true, 60)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "menus" ("key", "label", "mobile_label", "href", "icon", "section", "permission_id", "sort_order")
SELECT item.key, item.label, item.mobile_label, item.href, item.icon, item.section, permission.id, item.sort_order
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
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "users" ("username", "email", "role", "is_active", "is_use_bonus")
VALUES ('senghong.acleda@gmail.com', 'senghong.acleda@gmail.com', 'ADMIN', true, true)
ON CONFLICT ("email") DO UPDATE
SET "username" = EXCLUDED."username",
    "role" = 'ADMIN',
    "is_active" = true;

INSERT INTO "user_permissions" ("user_id", "permission_id")
SELECT app_user."user_id", permission."id"
FROM "users" app_user
CROSS JOIN "permissions" permission
WHERE app_user."user_id" IS NOT NULL
  AND permission."is_admin_only" = false
  AND (permission."key" <> 'overtime.view' OR app_user."is_use_bonus" = true)
ON CONFLICT DO NOTHING;
