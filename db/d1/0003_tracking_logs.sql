CREATE TABLE IF NOT EXISTS water_intake_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  amount_ml INTEGER NOT NULL,
  logged_on TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  action_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS water_intake_logs_user_date_idx
  ON water_intake_logs(user_id, logged_on);
CREATE UNIQUE INDEX IF NOT EXISTS water_intake_logs_action_id_unique
  ON water_intake_logs(action_id);

CREATE TABLE IF NOT EXISTS wellness_tracking_logs (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  activity TEXT NOT NULL,
  amount INTEGER NOT NULL,
  logged_on TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'telegram',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS wellness_tracking_logs_user_date_idx
  ON wellness_tracking_logs(user_id, logged_on);
