import { APP_TZ } from "@/utils/datetime";

type ScheduleTimeInput = {
  scheduledTime: string;
  scheduleDate: string | null;
  repeatIntervalMinutes: number | null;
  daysOfWeek: number[];
};

export function todayInAppTimezone(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function scheduleAlreadyPassedToday(input: ScheduleTimeInput, now = new Date()): boolean {
  if (input.repeatIntervalMinutes !== null) return false;

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const currentTime = `${part("hour")}:${part("minute")}`;
  const weekday = ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 } as Record<string, number>)[part("weekday")];
  const appliesToday = input.scheduleDate ? input.scheduleDate === today : input.daysOfWeek.includes(weekday);

  return appliesToday && input.scheduledTime <= currentTime;
}
