export const DEFAULT_MOVEMENT_REMINDER_MESSAGES = [
  "🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា\n\nStand up, take a short walk, and give your body a break.\nសូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក។",
  "🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ\n\nRelax your shoulders, gently stretch your neck, and release muscle tension.\nបន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។",
  "💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់\n\nDo 10 calf raises and 10 gentle knee raises.\nលើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង។",
  "🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច\n\nTake a 2-minute walk. Your body needs movement, not just sitting!\nសូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!",
  "🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល\n\nStand tall, stretch your arms, and take a deep breath.\nឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ។",
];

export function getRandomMovementReminder() {
  return DEFAULT_MOVEMENT_REMINDER_MESSAGES[
    Math.floor(Math.random() * DEFAULT_MOVEMENT_REMINDER_MESSAGES.length)
  ]!;
}
