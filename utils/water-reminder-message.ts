type WaterReminderMessageSettings = {
  intervalMinutes: number;
  goalMl: number;
  servingMl: number;
};

function formatReminderInterval(minutes: number) {
  return minutes % 60 === 0
    ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}`
    : `${minutes} minutes`;
}

export function buildWaterReminderMessage(settings: WaterReminderMessageSettings) {
  const formatMl = (amount: number) => amount.toLocaleString("en-US");

  return [
    "💧 <b>ផឹកទឹក HYDRATION BREAK</b>",
    "",
    "A quick reminder to pause and drink some water.",
    "",
    `🥤 <b>Drink now</b> · ${formatMl(settings.servingMl)} ml`,
    `🎯 <b>Daily target</b> · ${formatMl(settings.goalMl)} ml`,
    `⏰ <b>Next reminder</b> · in ${formatReminderInterval(settings.intervalMinutes)}`,
    "",
  ].join("\n");
}
