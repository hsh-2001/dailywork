UPDATE "health_reminder_settings"
SET "movement_reminder_message" = '🚶 TIME TO MOVE

Stand up, take a short walk, and give your body a break.'
WHERE "movement_reminder_message" = '🧍 MOVEMENT BREAK

🚶 Stand up and walk for 2 minutes.
🙆 Roll your shoulders 10 times, then stretch your arms overhead for 20 seconds.
🦵 Do 10 slow sit-to-stands or calf raises.

💧 Take a sip of water and return when you’re ready.';

ALTER TABLE "health_reminder_settings"
  ALTER COLUMN "movement_reminder_message"
  SET DEFAULT '🚶 TIME TO MOVE

Stand up, take a short walk, and give your body a break.';
