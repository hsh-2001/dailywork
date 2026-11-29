ALTER TABLE "health_reminder_settings"
  ADD COLUMN "movement_reminder_actions" jsonb NOT NULL DEFAULT '[
    "🚶 TIME TO MOVE\n\nStand up, take a short walk, and give your body a break.",
    "🧘 STRETCH BREAK\n\nRelax your shoulders, stretch your neck, and release muscle tension.",
    "💪 WAKE UP YOUR BODY\n\nDo 10 calf raises and 10 gentle knee raises.",
    "🚶 WALKING BREAK\n\nTake a 2-minute walk. Your body needs movement, not just sitting!",
    "🙆 FULL BODY RESET\n\nStand tall, stretch your arms, and take a deep breath."
  ]'::jsonb;
