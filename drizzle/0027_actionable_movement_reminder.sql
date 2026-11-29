UPDATE "health_reminder_settings"
SET "movement_reminder_message" = '🧍 MOVEMENT BREAK

🚶 Stand up and walk for 2 minutes.
🙆 Roll your shoulders 10 times, then stretch your arms overhead for 20 seconds.
🦵 Do 10 slow sit-to-stands or calf raises.

💧 Take a sip of water and return when you’re ready.'
WHERE "movement_reminder_message" = 'Take a short stretch or movement break.';

ALTER TABLE "health_reminder_settings"
  ALTER COLUMN "movement_reminder_message"
  SET DEFAULT '🧍 MOVEMENT BREAK

🚶 Stand up and walk for 2 minutes.
🙆 Roll your shoulders 10 times, then stretch your arms overhead for 20 seconds.
🦵 Do 10 slow sit-to-stands or calf raises.

💧 Take a sip of water and return when you’re ready.';
