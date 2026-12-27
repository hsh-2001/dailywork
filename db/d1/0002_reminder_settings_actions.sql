CREATE TABLE IF NOT EXISTS water_reminder_settings (
  user_id TEXT PRIMARY KEY NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  telegram_enabled INTEGER NOT NULL DEFAULT 0 CHECK (telegram_enabled IN (0, 1)),
  telegram_chat_id TEXT,
  quiet_hours_enabled INTEGER NOT NULL DEFAULT 1 CHECK (quiet_hours_enabled IN (0, 1)),
  quiet_hours_start TEXT NOT NULL DEFAULT '22:00',
  quiet_hours_end TEXT NOT NULL DEFAULT '07:00',
  time_zone TEXT NOT NULL DEFAULT 'Asia/Phnom_Penh',
  interval_minutes INTEGER NOT NULL DEFAULT 60,
  goal_ml INTEGER NOT NULL DEFAULT 2000,
  serving_ml INTEGER NOT NULL DEFAULT 250,
  daily_reset_at TEXT NOT NULL DEFAULT '00:00',
  next_reminder_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS water_reminder_settings_due_idx
  ON water_reminder_settings(enabled, telegram_enabled, next_reminder_at);

CREATE TABLE IF NOT EXISTS health_reminder_settings (
  user_id TEXT PRIMARY KEY NOT NULL,
  eye_break_goal INTEGER NOT NULL DEFAULT 8,
  eye_daily_reset_at TEXT NOT NULL DEFAULT '00:00',
  eye_reminders_enabled INTEGER NOT NULL DEFAULT 0 CHECK (eye_reminders_enabled IN (0, 1)),
  eye_reminder_interval_minutes INTEGER NOT NULL DEFAULT 20,
  next_eye_reminder_at TEXT,
  movement_goal_minutes INTEGER NOT NULL DEFAULT 30,
  movement_quick_add_minutes INTEGER NOT NULL DEFAULT 5,
  movement_large_add_minutes INTEGER NOT NULL DEFAULT 10,
  movement_undo_minutes INTEGER NOT NULL DEFAULT 5,
  movement_daily_reset_at TEXT NOT NULL DEFAULT '00:00',
  movement_reminders_enabled INTEGER NOT NULL DEFAULT 0 CHECK (movement_reminders_enabled IN (0, 1)),
  movement_reminder_interval_minutes INTEGER NOT NULL DEFAULT 60,
  next_movement_reminder_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS health_reminder_settings_eye_due_idx
  ON health_reminder_settings(eye_reminders_enabled, next_eye_reminder_at);
CREATE INDEX IF NOT EXISTS health_reminder_settings_movement_due_idx
  ON health_reminder_settings(movement_reminders_enabled, next_movement_reminder_at);

CREATE TABLE IF NOT EXISTS water_reminder_actions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  amount_ml INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS water_reminder_actions_expires_at_idx
  ON water_reminder_actions(expires_at);

CREATE TABLE IF NOT EXISTS wellness_tracking_actions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  activity TEXT NOT NULL,
  amount INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS wellness_tracking_actions_expires_at_idx
  ON wellness_tracking_actions(expires_at);
