export const SPENDING_CATEGORY_ICON_IDS = [
  "utensils",
  "bus-front",
  "shopping-bag",
  "receipt-text",
  "clapperboard",
  "heart-pulse",
  "graduation-cap",
  "ellipsis",
  "wallet-cards",
  "house",
  "briefcase-business",
  "plane",
  "dumbbell",
  "music",
  "gift",
  "coffee",
  "shopping-cart",
  "smartphone",
  "wifi",
  "paw-print",
  "book-open",
  "monitor",
  "wrench",
  "car-front",
  "train-front",
  "bike",
  "shirt",
  "landmark",
  "pill",
  "lightbulb",
  "gamepad-2",
  "camera",
  "ticket",
  "palette",
  "sofa",
  "scissors",
] as const;

export type SpendingCategoryIcon = (typeof SPENDING_CATEGORY_ICON_IDS)[number];

const DEFAULT_CATEGORY_ICON_BY_ID: Record<string, SpendingCategoryIcon> = {
  food: "utensils",
  transportation: "bus-front",
  shopping: "shopping-bag",
  bills: "receipt-text",
  entertainment: "clapperboard",
  healthcare: "heart-pulse",
  education: "graduation-cap",
  other: "ellipsis",
};

export function getDefaultSpendingCategoryIcon(id: string): SpendingCategoryIcon {
  return DEFAULT_CATEGORY_ICON_BY_ID[id] ?? "wallet-cards";
}

export type SpendingCategory = {
  id: string;
  label: string;
  budgetCents: number;
  color: string;
  icon: SpendingCategoryIcon;
  isActive: boolean;
};
