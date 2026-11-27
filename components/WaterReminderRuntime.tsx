"use client";

import { useEffect, useState } from "react";

export const WATER_SETTINGS_KEY = "daily-work-water-settings";
export const WATER_PROGRESS_KEY = "daily-work-water-progress";
export const WATER_SETTINGS_EVENT = "daily-work-water-settings-changed";

type WaterSettings = { enabled: boolean; intervalMinutes: number; reminderMessage?: string };

function readSettings(): WaterSettings {
  try {
    const value = JSON.parse(localStorage.getItem(WATER_SETTINGS_KEY) ?? "null");
    return {
      enabled: value?.enabled === true,
      intervalMinutes: Math.min(240, Math.max(5, Number(value?.intervalMinutes) || 60)),
      reminderMessage: typeof value?.reminderMessage === "string" && value.reminderMessage.trim()
        ? value.reminderMessage.trim()
        : "A quick reminder to pause and drink some water.",
    };
  } catch {
    return { enabled: false, intervalMinutes: 60 };
  }
}

export default function WaterReminderRuntime() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    let lastReminder = Date.now();
    void fetch("/api/v1/water-settings")
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        if (result.data?.configured && result.data.settings) {
          localStorage.setItem(WATER_SETTINGS_KEY, JSON.stringify(result.data.settings));
          window.dispatchEvent(new Event(WATER_SETTINGS_EVENT));
        }
      })
      .catch(() => undefined);

    const checkReminder = () => {
      if (document.visibilityState !== "visible") return;
      const settings = readSettings();
      const now = Date.now();
      if (!settings.enabled || now - lastReminder < settings.intervalMinutes * 60_000) return;
      lastReminder = now;
      const title = "Time to drink water";
      const body = settings.reminderMessage || "A quick reminder to pause and drink some water.";
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body, icon: "/daily-work-icon.png" });
      } else {
        setMessage(body);
        window.setTimeout(() => setMessage(""), 6000);
      }
    };
    const timer = window.setInterval(checkReminder, 15_000);
    const handleSettingsChange = () => {
      lastReminder = Date.now();
      checkReminder();
    };
    window.addEventListener(WATER_SETTINGS_EVENT, handleSettingsChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(WATER_SETTINGS_EVENT, handleSettingsChange);
    };
  }, []);

  if (!message) return null;
  return (
    <div role="status" className="fixed right-4 top-20 z-50 max-w-sm rounded-2xl border border-sky-200 bg-white px-4 py-3 shadow-xl">
      <p className="text-sm font-semibold text-slate-900">💧 Water reminder</p>
      <p className="mt-1 text-sm text-slate-600">{message}</p>
    </div>
  );
}
