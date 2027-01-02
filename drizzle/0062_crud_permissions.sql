-- Add action-level grants. Existing module view grants historically allowed
-- the whole module, so copy those grants to preserve each user's access.
INSERT INTO "permissions" ("key", "label", "description", "is_admin_only", "sort_order") VALUES
  ('daily-tracking.create', 'Create', 'Add water, wellness, and schedule entries.', false, 21),
  ('daily-tracking.update', 'Update', 'Adjust daily tracking settings, wellness, and schedules.', false, 22),
  ('daily-tracking.delete', 'Delete', 'Remove daily tracking schedules.', false, 23),
  ('money-records.create', 'Create', 'Add income and outcome records.', false, 31),
  ('money-records.update', 'Update', 'Edit income and outcome records and money settings.', false, 32),
  ('money-records.delete', 'Delete', 'Remove income and outcome records.', false, 33),
  ('overtime.create', 'Create', 'Add OT records and projects.', false, 41),
  ('overtime.update', 'Update', 'Edit OT records, projects, and overtime settings.', false, 42),
  ('overtime.delete', 'Delete', 'Remove OT records.', false, 43),
  ('settings.update', 'Update', 'Edit personal profile, password, and notification settings.', false, 51)
ON CONFLICT ("key") DO UPDATE SET
  "label" = EXCLUDED."label",
  "description" = EXCLUDED."description",
  "is_admin_only" = EXCLUDED."is_admin_only",
  "sort_order" = EXCLUDED."sort_order";

WITH permission_expansion AS (
  SELECT user_permission."user_id", action_permission."id" AS permission_id
  FROM "user_permissions" user_permission
  JOIN "permissions" view_permission ON view_permission."id" = user_permission."permission_id"
  CROSS JOIN (VALUES ('create'), ('update'), ('delete')) AS action(action)
  JOIN "permissions" action_permission ON action_permission."key" = view_permission."key" || '.' || action.action
  WHERE view_permission."key" IN ('daily-tracking.view', 'money-records.view', 'overtime.view')
  UNION ALL
  SELECT user_permission."user_id", update_permission."id"
  FROM "user_permissions" user_permission
  JOIN "permissions" view_permission ON view_permission."id" = user_permission."permission_id"
  JOIN "permissions" update_permission ON update_permission."key" = 'settings.update'
  WHERE view_permission."key" = 'settings.view'
)
INSERT INTO "user_permissions" ("user_id", "permission_id")
SELECT "user_id", permission_id FROM permission_expansion
ON CONFLICT DO NOTHING;
