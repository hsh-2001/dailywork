UPDATE "health_reminder_settings"
SET "movement_reminder_actions" = CASE
WHEN jsonb_typeof("movement_reminder_actions" -> 0) = 'object'
  THEN "movement_reminder_actions"
ELSE jsonb_build_array(
  jsonb_build_object(
    'title', '🚶 TIME TO MOVE',
    'description', 'Stand up, take a short walk, and give your body a break.',
    'message', COALESCE("movement_reminder_actions" ->> 0, '🚶 TIME TO MOVE

Stand up, take a short walk, and give your body a break.')
  ),
  jsonb_build_object(
    'title', '🧘 STRETCH BREAK',
    'description', 'Relax your shoulders, stretch your neck, and release muscle tension.',
    'message', COALESCE("movement_reminder_actions" ->> 1, '🧘 STRETCH BREAK

Relax your shoulders, stretch your neck, and release muscle tension.')
  ),
  jsonb_build_object(
    'title', '💪 WAKE UP YOUR BODY',
    'description', 'Do 10 calf raises and 10 gentle knee raises.',
    'message', COALESCE("movement_reminder_actions" ->> 2, '💪 WAKE UP YOUR BODY

Do 10 calf raises and 10 gentle knee raises.')
  ),
  jsonb_build_object(
    'title', '🚶 WALKING BREAK',
    'description', 'Take a 2-minute walk. Your body needs movement, not just sitting!',
    'message', COALESCE("movement_reminder_actions" ->> 3, '🚶 WALKING BREAK

Take a 2-minute walk. Your body needs movement, not just sitting!')
  ),
  jsonb_build_object(
    'title', '🙆 FULL BODY RESET',
    'description', 'Stand tall, stretch your arms, and take a deep breath.',
    'message', COALESCE("movement_reminder_actions" ->> 4, '🙆 FULL BODY RESET

Stand tall, stretch your arms, and take a deep breath.')
  )
  )
END;

ALTER TABLE "health_reminder_settings"
  ALTER COLUMN "movement_reminder_actions" SET DEFAULT '[
    {"title":"🚶 TIME TO MOVE","description":"Stand up, take a short walk, and give your body a break.","message":"🚶 TIME TO MOVE\n\nStand up, take a short walk, and give your body a break."},
    {"title":"🧘 STRETCH BREAK","description":"Relax your shoulders, stretch your neck, and release muscle tension.","message":"🧘 STRETCH BREAK\n\nRelax your shoulders, stretch your neck, and release muscle tension."},
    {"title":"💪 WAKE UP YOUR BODY","description":"Do 10 calf raises and 10 gentle knee raises.","message":"💪 WAKE UP YOUR BODY\n\nDo 10 calf raises and 10 gentle knee raises."},
    {"title":"🚶 WALKING BREAK","description":"Take a 2-minute walk. Your body needs movement, not just sitting!","message":"🚶 WALKING BREAK\n\nTake a 2-minute walk. Your body needs movement, not just sitting!"},
    {"title":"🙆 FULL BODY RESET","description":"Stand tall, stretch your arms, and take a deep breath.","message":"🙆 FULL BODY RESET\n\nStand tall, stretch your arms, and take a deep breath."}
  ]'::jsonb;
