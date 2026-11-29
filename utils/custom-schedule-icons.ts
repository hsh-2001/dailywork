export const CUSTOM_SCHEDULE_ICONS = [
  "🔔", "📢", "📣", "🛎️", "🚨", "⚠️", "🔕",
  "👁️", "💧", "🚶", "🧘", "🏃", "🧍", "💤",
  "🫁", "🧠", "❤️", "⏰", "⏱️", "📅", "🗓️",
  "🎯", "📌", "✅", "📋", "💼", "☀️", "🌤️",
  "🌙", "🌅", "🌇", "🟢", "🔵", "🟡", "🟠", "🔴",
] as const;

export type CustomScheduleIcon = typeof CUSTOM_SCHEDULE_ICONS[number];
export const DEFAULT_CUSTOM_SCHEDULE_ICON: CustomScheduleIcon = "🔔";
export const CUSTOM_SCHEDULE_ICON_SET: ReadonlySet<string> = new Set(CUSTOM_SCHEDULE_ICONS);
