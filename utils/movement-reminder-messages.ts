export const RANDOM_MOVEMENT_REMINDER = "__random_movement_reminder__";
export const SELECTED_MOVEMENT_REMINDERS_PREFIX = "__selected_movement_reminders__:";

export const MOVEMENT_REMINDER_ACTIONS = [
  { title: "🚶 TIME TO MOVE", description: "Stand up, take a short walk, and give your body a break." },
  { title: "🧘 STRETCH BREAK", description: "Relax your shoulders, stretch your neck, and release muscle tension." },
  { title: "💪 WAKE UP YOUR BODY", description: "Do 10 calf raises and 10 gentle knee raises." },
  { title: "🚶 WALKING BREAK", description: "Take a 2-minute walk. Your body needs movement, not just sitting!" },
  { title: "🙆 FULL BODY RESET", description: "Stand tall, stretch your arms, and take a deep breath." },
] as const;

export const DEFAULT_MOVEMENT_REMINDER_MESSAGES = MOVEMENT_REMINDER_ACTIONS.map(
  ({ title, description }) => `${title}\n\n${description}`,
);

export function getSelectedMovementActionIndices(message: string) {
  if (message === RANDOM_MOVEMENT_REMINDER) return MOVEMENT_REMINDER_ACTIONS.map((_, index) => index);

  if (message.startsWith(SELECTED_MOVEMENT_REMINDERS_PREFIX)) {
    try {
      const selectedIndices: unknown = JSON.parse(message.slice(SELECTED_MOVEMENT_REMINDERS_PREFIX.length));
      if (Array.isArray(selectedIndices)) {
        return selectedIndices.filter((index): index is number =>
          Number.isInteger(index) && index >= 0 && index < MOVEMENT_REMINDER_ACTIONS.length,
        );
      }
    } catch {
      return [];
    }
  }

  const legacyIndex = DEFAULT_MOVEMENT_REMINDER_MESSAGES.indexOf(message);
  return legacyIndex >= 0 ? [legacyIndex] : [];
}

export function getRandomMovementReminder(message: string, actionMessages: string[]) {
  const selectedIndices = getSelectedMovementActionIndices(message);
  if (!selectedIndices.length) return message;

  const selectedMessages = selectedIndices.map((index) =>
    actionMessages[index] || DEFAULT_MOVEMENT_REMINDER_MESSAGES[index],
  );
  return pickRandom(selectedMessages);
}

function pickRandom<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)]!;
}
