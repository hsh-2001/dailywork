UPDATE "health_reminder_settings"
SET "eye_reminder_message" = '👁️ EYE RESET · សម្រាកភ្នែក

🎯 Look about 20 feet (6 meters) away. · សម្លឹងមើលវត្ថុដែលនៅចម្ងាយប្រហែល ៦ ម៉ែត្រ។
⏱️ Let your eyes rest for 20 seconds. · សម្រាកភ្នែករយៈពេល ២០ វិនាទី។

💬 Follow the 20-20-20 rule: every 20 minutes, look at something about 20 feet away for 20 seconds.
អនុវត្តច្បាប់ ២០-២០-២០៖ រៀងរាល់ ២០ នាទី សម្លឹងមើលវត្ថុដែលនៅចម្ងាយប្រហែល ៦ ម៉ែត្រ រយៈពេល ២០ វិនាទី.'
WHERE "eye_reminder_message" = '👁️ EYE RESET

🎯 Look about 20 feet away.
⏱️ Let your eyes rest for 20 seconds.

💬 Look at something about 20 feet away for 20 seconds.

⏱️ 20-20-20 · Daily Wellbeing';

ALTER TABLE "health_reminder_settings"
  ALTER COLUMN "eye_reminder_message"
  SET DEFAULT '👁️ EYE RESET · សម្រាកភ្នែក

🎯 Look about 20 feet (6 meters) away. · សម្លឹងមើលវត្ថុដែលនៅចម្ងាយប្រហែល ៦ ម៉ែត្រ។
⏱️ Let your eyes rest for 20 seconds. · សម្រាកភ្នែករយៈពេល ២០ វិនាទី។

💬 Follow the 20-20-20 rule: every 20 minutes, look at something about 20 feet away for 20 seconds.
អនុវត្តច្បាប់ ២០-២០-២០៖ រៀងរាល់ ២០ នាទី សម្លឹងមើលវត្ថុដែលនៅចម្ងាយប្រហែល ៦ ម៉ែត្រ រយៈពេល ២០ វិនាទី.';

UPDATE "health_reminder_settings"
SET "movement_reminder_message" = '🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា

Stand up, take a short walk, and give your body a break.
សូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក.'
WHERE "movement_reminder_message" = '🚶 TIME TO MOVE

Stand up, take a short walk, and give your body a break.';

ALTER TABLE "health_reminder_settings"
  ALTER COLUMN "movement_reminder_message"
  SET DEFAULT '🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា

Stand up, take a short walk, and give your body a break.
សូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក.';

UPDATE "health_reminder_settings" AS settings
SET "movement_reminder_actions" = (
  SELECT jsonb_agg(
    CASE
      WHEN action ->> 'title' = '🚶 TIME TO MOVE'
        AND action ->> 'description' = 'Stand up, take a short walk, and give your body a break.'
        AND action ->> 'message' = '🚶 TIME TO MOVE

Stand up, take a short walk, and give your body a break.'
      THEN jsonb_build_object(
        'title', '🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា',
        'description', 'Stand up, take a short walk, and give your body a break.
សូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក.',
        'message', '🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា

Stand up, take a short walk, and give your body a break.
សូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក.'
      )
      WHEN action ->> 'title' = '🧘 STRETCH BREAK'
        AND action ->> 'description' = 'Relax your shoulders, stretch your neck, and release muscle tension.'
        AND action ->> 'message' = '🧘 STRETCH BREAK

Relax your shoulders, stretch your neck, and release muscle tension.'
      THEN jsonb_build_object(
        'title', '🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ',
        'description', 'Relax your shoulders, gently stretch your neck, and release muscle tension.
បន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។',
        'message', '🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ

Relax your shoulders, gently stretch your neck, and release muscle tension.
បន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។'
      )
      WHEN action ->> 'title' = '💪 WAKE UP YOUR BODY'
        AND action ->> 'description' = 'Do 10 calf raises and 10 gentle knee raises.'
        AND action ->> 'message' = '💪 WAKE UP YOUR BODY

Do 10 calf raises and 10 gentle knee raises.'
      THEN jsonb_build_object(
        'title', '💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់',
        'description', 'Do 10 calf raises and 10 gentle knee raises.
លើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង។',
        'message', '💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់

Do 10 calf raises and 10 gentle knee raises.
លើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង។'
      )
      WHEN action ->> 'title' = '🚶 WALKING BREAK'
        AND action ->> 'description' = 'Take a 2-minute walk. Your body needs movement, not just sitting!'
        AND action ->> 'message' = '🚶 WALKING BREAK

Take a 2-minute walk. Your body needs movement, not just sitting!'
      THEN jsonb_build_object(
        'title', '🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច',
        'description', 'Take a 2-minute walk. Your body needs movement, not just sitting!
សូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!',
        'message', '🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច

Take a 2-minute walk. Your body needs movement, not just sitting!
សូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!'
      )
      WHEN action ->> 'title' = '🙆 FULL BODY RESET'
        AND action ->> 'description' = 'Stand tall, stretch your arms, and take a deep breath.'
        AND action ->> 'message' = '🙆 FULL BODY RESET

Stand tall, stretch your arms, and take a deep breath.'
      THEN jsonb_build_object(
        'title', '🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល',
        'description', 'Stand tall, stretch your arms, and take a deep breath.
ឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ។',
        'message', '🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល

Stand tall, stretch your arms, and take a deep breath.
ឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ។'
      )
      ELSE action
    END ORDER BY ordinal
  )
  FROM jsonb_array_elements(settings."movement_reminder_actions") WITH ORDINALITY AS items(action, ordinal)
)
WHERE jsonb_typeof(settings."movement_reminder_actions") = 'array';

ALTER TABLE "health_reminder_settings"
  ALTER COLUMN "movement_reminder_actions"
  SET DEFAULT '[
    {"title":"🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា","description":"Stand up, take a short walk, and give your body a break.\nសូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក.","message":"🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា\n\nStand up, take a short walk, and give your body a break.\nសូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក."},
    {"title":"🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ","description":"Relax your shoulders, gently stretch your neck, and release muscle tension.\nបន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។","message":"🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ\n\nRelax your shoulders, gently stretch your neck, and release muscle tension.\nបន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។"},
    {"title":"💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់","description":"Do 10 calf raises and 10 gentle knee raises.\nលើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង។","message":"💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់\n\nDo 10 calf raises and 10 gentle knee raises.\nលើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង။"},
    {"title":"🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច","description":"Take a 2-minute walk. Your body needs movement, not just sitting!\nសូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!","message":"🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច\n\nTake a 2-minute walk. Your body needs movement, not just sitting!\nសូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!"},
    {"title":"🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល","description":"Stand tall, stretch your arms, and take a deep breath.\nឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ។","message":"🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល\n\nStand tall, stretch your arms, and take a deep breath.\nឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ။"}
  ]'::jsonb;
