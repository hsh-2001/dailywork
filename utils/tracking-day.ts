import { APP_TZ } from "@/utils/datetime";

export function trackingDayKey(resetAt: string, date = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  let year = Number(value("year"));
  let month = Number(value("month"));
  let day = Number(value("day"));
  const currentMinute = Number(value("hour")) * 60 + Number(value("minute"));
  const [resetHour = "0", resetMinute = "0"] = /^([01]\d|2[0-3]):([0-5]\d)$/.test(resetAt)
    ? resetAt.split(":")
    : ["00", "00"];

  if (currentMinute < Number(resetHour) * 60 + Number(resetMinute)) {
    const previousDay = new Date(Date.UTC(year, month - 1, day - 1));
    year = previousDay.getUTCFullYear();
    month = previousDay.getUTCMonth() + 1;
    day = previousDay.getUTCDate();
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
