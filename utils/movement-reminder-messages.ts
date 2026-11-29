export const RANDOM_MOVEMENT_REMINDER = "__random_movement_reminder__";
export const SELECTED_MOVEMENT_REMINDERS_PREFIX = "__selected_movement_reminders__:";

export const MOVEMENT_REMINDER_EXAMPLES = [
  "🚶 TIME TO MOVE\n\nStand up, take a short walk, and give your body a break.",
  "🧘 STRETCH BREAK\n\nRelax your shoulders, stretch your neck, and release muscle tension.",
  "💪 WAKE UP YOUR BODY\n\nDo 10 calf raises and 10 gentle knee raises.",
  "🚶 WALKING BREAK\n\nTake a 2-minute walk. Your body needs movement, not just sitting!",
  "🙆 FULL BODY RESET\n\nStand tall, stretch your arms, and take a deep breath.",
] as const;

export function getRandomMovementReminder(message: string) {
  if (message === RANDOM_MOVEMENT_REMINDER) {
    return pickRandom(MOVEMENT_REMINDER_EXAMPLES);
  }

  if (message.startsWith(SELECTED_MOVEMENT_REMINDERS_PREFIX)) {
    try {
      const selectedIndices: unknown = JSON.parse(message.slice(SELECTED_MOVEMENT_REMINDERS_PREFIX.length));
      if (Array.isArray(selectedIndices)) {
        const selectedMessages = selectedIndices
          .filter((index): index is number => Number.isInteger(index))
          .map((index) => MOVEMENT_REMINDER_EXAMPLES[index])
          .filter((example): example is typeof MOVEMENT_REMINDER_EXAMPLES[number] => Boolean(example));
        if (selectedMessages.length) return pickRandom(selectedMessages);
      }
    } catch {
      // Treat malformed stored values as a regular custom message.
    }
  }

  return message;
}

function pickRandom<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)]!;
}
