export const RANDOM_MOVEMENT_REMINDER = "__random_movement_reminder__";
export const SELECTED_MOVEMENT_REMINDERS_PREFIX = "__selected_movement_reminders__:";

export type MovementReminderAction = {
  title: string;
  description: string;
  message: string;
};

export function buildMovementReminderMessage(title: string, description: string) {
  return `${title}\n\n${description}`;
}

export const DEFAULT_MOVEMENT_REMINDER_ACTIONS: MovementReminderAction[] = [
  {
    title: "🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា",
    description: "Stand up, take a short walk, and give your body a break.\nសូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក។",
    message: "🚶 TIME TO MOVE · ដល់ពេលធ្វើចលនា\n\nStand up, take a short walk, and give your body a break.\nសូមក្រោកឈរ ដើរបន្តិច ហើយសម្រាករាងកាយរបស់អ្នក។",
  },
  {
    title: "🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ",
    description: "Relax your shoulders, gently stretch your neck, and release muscle tension.\nបន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។",
    message: "🧘 STRETCH BREAK · ដល់ពេលពត់សាច់ដុំ\n\nRelax your shoulders, gently stretch your neck, and release muscle tension.\nបន្ធូរស្មា ពត់កស្រាលៗ និងបន្ធូរសាច់ដុំដែលតឹង។",
  },
  {
    title: "💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់",
    description: "Do 10 calf raises and 10 gentle knee raises.\nលើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង។",
    message: "💪 WAKE UP YOUR BODY · ធ្វើឱ្យរាងកាយស្វាហាប់\n\nDo 10 calf raises and 10 gentle knee raises.\nលើកកែងជើង ១០ ដង និងលើកជង្គង់ស្រាលៗ ១០ ដង។",
  },
  {
    title: "🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច",
    description: "Take a 2-minute walk. Your body needs movement, not just sitting!\nសូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!",
    message: "🚶 WALKING BREAK · ដល់ពេលដើរបន្តិច\n\nTake a 2-minute walk. Your body needs movement, not just sitting!\nសូមដើររយៈពេល ២ នាទី។ រាងកាយត្រូវការចលនា មិនមែនអង្គុយតែប៉ុណ្ណោះទេ!",
  },
  {
    title: "🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល",
    description: "Stand tall, stretch your arms, and take a deep breath.\nឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ។",
    message: "🙆 FULL BODY RESET · សម្រាករាងកាយទាំងមូល\n\nStand tall, stretch your arms, and take a deep breath.\nឈរឱ្យត្រង់ លាតដៃ ហើយដកដង្ហើមវែងៗ។",
  },
];

export function normalizeMovementReminderActions(value: unknown): MovementReminderAction[] {
  if (!Array.isArray(value) || value.length === 0) return DEFAULT_MOVEMENT_REMINDER_ACTIONS;

  return value.slice(0, 20).map((candidate, index) => {
    const fallback = DEFAULT_MOVEMENT_REMINDER_ACTIONS[index] ?? {
      title: `MOVEMENT ACTION ${index + 1}`,
      description: "A short movement or stretch break.",
      message: "Take a short movement or stretch break.",
    };

    if (typeof candidate === "string") {
      return { ...fallback, message: buildMovementReminderMessage(fallback.title, fallback.description) };
    }
    if (typeof candidate === "object" && candidate !== null) {
      const action = candidate as Partial<MovementReminderAction>;
      return {
        title: typeof action.title === "string" && action.title ? action.title : fallback.title,
        description: typeof action.description === "string" ? action.description : fallback.description,
        message: buildMovementReminderMessage(
          typeof action.title === "string" && action.title ? action.title : fallback.title,
          typeof action.description === "string" ? action.description : fallback.description,
        ),
      };
    }
    return fallback;
  });
}

export function getSelectedMovementActionIndices(message: string, actionCount: number) {
  if (message === RANDOM_MOVEMENT_REMINDER) {
    return Array.from({ length: actionCount }, (_, index) => index);
  }

  if (message.startsWith(SELECTED_MOVEMENT_REMINDERS_PREFIX)) {
    try {
      const selectedIndices: unknown = JSON.parse(message.slice(SELECTED_MOVEMENT_REMINDERS_PREFIX.length));
      if (Array.isArray(selectedIndices)) {
        return selectedIndices.filter((index): index is number =>
          Number.isInteger(index) && index >= 0 && index < actionCount,
        );
      }
    } catch {
      return [];
    }
  }

  const legacyIndex = DEFAULT_MOVEMENT_REMINDER_ACTIONS.findIndex((action) => action.message === message);
  if (legacyIndex >= 0 && legacyIndex < actionCount) return [legacyIndex];

  const oldDefaultMessages = [
    "🚶 TIME TO MOVE\n\nStand up, take a short walk, and give your body a break.",
    "🧘 STRETCH BREAK\n\nRelax your shoulders, stretch your neck, and release muscle tension.",
    "💪 WAKE UP YOUR BODY\n\nDo 10 calf raises and 10 gentle knee raises.",
    "🚶 WALKING BREAK\n\nTake a 2-minute walk. Your body needs movement, not just sitting!",
    "🙆 FULL BODY RESET\n\nStand tall, stretch your arms, and take a deep breath.",
  ];
  const oldIndex = oldDefaultMessages.indexOf(message);
  return oldIndex >= 0 && oldIndex < actionCount ? [oldIndex] : [];
}

export function getRandomMovementReminder(
  selection: string,
  actionValues: unknown,
) {
  const actions = normalizeMovementReminderActions(actionValues);
  const selectedIndices = getSelectedMovementActionIndices(selection, actions.length);
  if (!selectedIndices.length) return selection;
  return pickRandom(selectedIndices.map((index) => actions[index].message));
}

function pickRandom<T>(items: readonly T[]) {
  return items[Math.floor(Math.random() * items.length)]!;
}
