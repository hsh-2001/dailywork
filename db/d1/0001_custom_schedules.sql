CREATE TABLE IF NOT EXISTS custom_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '🔔',
  description TEXT NOT NULL DEFAULT '',
  scheduled_time TEXT NOT NULL,
  schedule_date TEXT,
  repeat_interval_minutes INTEGER,
  repeat_until_time TEXT,
  days_of_week TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,7]',
  notification_enabled INTEGER NOT NULL DEFAULT 1 CHECK (notification_enabled IN (0, 1)),
  done_button_enabled INTEGER NOT NULL DEFAULT 0 CHECK (done_button_enabled IN (0, 1)),
  auto_disable_after_done INTEGER NOT NULL DEFAULT 0 CHECK (auto_disable_after_done IN (0, 1)),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  last_triggered_on TEXT,
  last_triggered_at TEXT,
  completed_on TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS custom_schedules_user_id_idx
  ON custom_schedules(user_id);
CREATE INDEX IF NOT EXISTS custom_schedules_enabled_time_idx
  ON custom_schedules(enabled, scheduled_time);
CREATE INDEX IF NOT EXISTS custom_schedules_enabled_date_idx
  ON custom_schedules(enabled, schedule_date);

CREATE TABLE IF NOT EXISTS custom_schedule_actions (
  id TEXT PRIMARY KEY,
  custom_schedule_id INTEGER NOT NULL
    REFERENCES custom_schedules(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  scheduled_on TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS custom_schedule_actions_expires_at_idx
  ON custom_schedule_actions(expires_at);
CREATE INDEX IF NOT EXISTS custom_schedule_actions_schedule_id_idx
  ON custom_schedule_actions(custom_schedule_id);
CREATE INDEX IF NOT EXISTS custom_schedule_actions_user_created_idx
  ON custom_schedule_actions(user_id, created_at DESC);
