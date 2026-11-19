"use client";

import { useEffect, useState } from "react";
import { Bell, Check, Droplets, Minus, Plus, Send } from "lucide-react";
import {
  WATER_PROGRESS_KEY,
  WATER_SETTINGS_EVENT,
  WATER_SETTINGS_KEY,
} from "@/components/WaterReminderRuntime";

type Settings = { enabled: boolean; intervalMinutes: number; goalMl: number; servingMl: number; telegramEnabled: boolean };
type Progress = { date: string; amountMl: number };
const DEFAULT_SETTINGS: Settings = { enabled: false, intervalMinutes: 60, goalMl: 2000, servingMl: 250, telegramEnabled: false };
const todayKey = () => new Date().toLocaleDateString("en-CA");

function readJson<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

export default function DailyTrackingClient() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [amount, setAmount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [settingsSaveState, setSettingsSaveState] = useState<"ready" | "saving" | "saved" | "error">("ready");

  useEffect(() => {
    const localSaved = readJson<Partial<Settings> | null>(WATER_SETTINGS_KEY, null);
    const localSettings = { ...DEFAULT_SETTINGS, ...localSaved };
    if (localSaved) setSettings(localSettings);
    const progress = readJson<Progress>(WATER_PROGRESS_KEY, { date: todayKey(), amountMl: 0 });
    setAmount(progress.date === todayKey() ? progress.amountMl : 0);
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    void fetch("/api/v1/water-settings")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load water settings");
        const result = await response.json();
        const remote = result.data?.settings as Settings | undefined;
        if (!remote) throw new Error("Water settings were missing");
        if (result.data.configured) {
          setSettings(remote);
          localStorage.setItem(WATER_SETTINGS_KEY, JSON.stringify(remote));
          setSettingsSaveState("saved");
        } else if (localSaved) {
          setSettingsSaveState("saving");
          await fetch("/api/v1/water-settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(localSettings),
          }).then((saveResponse) => {
            if (!saveResponse.ok) throw new Error("Could not migrate water settings");
          });
          setSettingsSaveState("saved");
        } else {
          setSettingsSaveState("ready");
        }
      })
      .catch(() => setSettingsSaveState("error"));
  }, []);

  const saveSettings = (next: Settings) => {
    setSettings(next);
    setSettingsSaveState("saving");
    localStorage.setItem(WATER_SETTINGS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(WATER_SETTINGS_EVENT));
    void fetch("/api/v1/water-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    }).then((response) => {
      if (!response.ok) throw new Error("Could not save water settings");
      setSettingsSaveState("saved");
    }).catch(() => setSettingsSaveState("error"));
  };

  const addWater = (delta: number) => {
    const nextAmount = Math.max(0, amount + delta);
    setAmount(nextAmount);
    localStorage.setItem(WATER_PROGRESS_KEY, JSON.stringify({ date: todayKey(), amountMl: nextAmount }));
  };

  const enableReminders = async () => {
    let nextPermission: NotificationPermission | "unsupported" = "unsupported";
    if ("Notification" in window) {
      nextPermission = Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    }
    setPermission(nextPermission);
    saveSettings({ ...settings, enabled: true });
  };

  const progress = Math.min(100, Math.round((amount / settings.goalMl) * 100));

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-700">Daily Tracking</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Stay hydrated</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">Set your daily target, log what you drink, and choose when reminders reach you.</p>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">Today&apos;s water</p>
                <p className="mt-2 text-4xl font-bold tracking-tight text-slate-950">{amount.toLocaleString()}<span className="ml-1 text-lg font-semibold text-slate-400">ml</span></p>
                <p className="mt-1 text-sm text-slate-500">Goal: {settings.goalMl.toLocaleString()} ml</p>
              </div>
              <div className="flex size-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600"><Droplets size={28} /></div>
            </div>
            <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Daily water goal" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs font-medium text-slate-500">{progress}% of your daily goal</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button onClick={() => addWater(settings.servingMl)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-sky-700"><Plus size={17} /> Add {settings.servingMl} ml</button>
              <button onClick={() => addWater(-settings.servingMl)} disabled={amount === 0} aria-label="Remove one serving" className="inline-flex size-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"><Minus size={17} /></button>
              {progress >= 100 && <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Check size={17} /> Goal reached</span>}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Bell size={18} /></span><h2 className="text-base font-semibold text-slate-900">Reminder setup</h2></div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${settings.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{settings.enabled ? "On" : "Paused"}</span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
              <div><p className="text-sm font-semibold text-slate-800">Drink reminders</p><p className="mt-0.5 text-xs text-slate-500">Choose how often you want a nudge.</p></div>
              <button onClick={settings.enabled ? () => saveSettings({ ...settings, enabled: false }) : enableReminders} aria-pressed={settings.enabled} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${settings.enabled ? "bg-sky-600" : "bg-slate-300"}`}>
                <span className={`absolute top-1 size-5 rounded-full bg-white shadow-sm transition-transform ${settings.enabled ? "translate-x-6" : "translate-x-1"}`} />
                <span className="sr-only">{settings.enabled ? "Pause reminders" : "Enable reminders"}</span>
              </button>
            </div>
            <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="reminder-interval">Reminder interval</label>
            <select id="reminder-interval" value={settings.intervalMinutes} onChange={(event) => saveSettings({ ...settings, intervalMinutes: Number(event.target.value) })} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100">
              {[5, 10, 15, 20, 30, 45, 60, 90, 120].map((minute) => <option key={minute} value={minute}>{minute < 60 ? `${minute} minutes` : `${minute / 60} hour${minute > 60 ? "s" : ""}`}</option>)}
            </select>
            <label className={`mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors ${settings.telegramEnabled ? "border-sky-200 bg-sky-50/70" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
              <span className="flex items-center gap-3"><span className={`flex size-9 items-center justify-center rounded-xl ${settings.telegramEnabled ? "bg-white text-sky-700" : "bg-slate-100 text-slate-600"}`}><Send size={16} /></span><span><span className="block text-sm font-semibold text-slate-800">Telegram</span><span className="mt-0.5 block text-xs leading-5 text-slate-500">Can remind you when the website is closed.</span></span></span>
              <input type="checkbox" checked={settings.telegramEnabled} onChange={(event) => saveSettings({ ...settings, telegramEnabled: event.target.checked })} aria-label="Also send reminders to Telegram" className="size-4 shrink-0 accent-sky-600" />
            </label>
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500" role="status" aria-live="polite">{settings.enabled ? permission === "granted" ? "Browser notifications are allowed." : "Browser alerts show in the page if permission is unavailable." : permission === "denied" ? "Browser notifications are blocked in browser settings." : "Reminders are paused."}</p>
              <span className={`shrink-0 text-[11px] font-medium ${settingsSaveState === "error" ? "text-amber-700" : "text-slate-400"}`} aria-live="polite">{settingsSaveState === "saving" ? "Saving…" : settingsSaveState === "saved" ? "Saved" : settingsSaveState === "error" ? "Not synced" : ""}</span>
            </div>
            {settingsSaveState === "error" && <p className="mt-2 text-xs leading-5 text-amber-700" role="alert">Could not sync settings. Browser reminders still work while the app is open; Telegram scheduling needs a successful server save.</p>}
            {settings.telegramEnabled && <p className="mt-2 text-[11px] leading-5 text-slate-400">Telegram uses this app&apos;s configured bot and chat. Database migration and server credentials are required.</p>}
          </div>
        </section>

        <section className="mt-4 rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="text-sm font-semibold text-slate-900">Daily goal and serving size</h2><p className="mt-1 text-xs text-slate-500">Adjust these to match your routine.</p></div>
            <div className="flex flex-wrap gap-3">
              <label className="text-xs font-medium text-slate-600">Goal (ml)<input type="number" min="250" max="6000" step="250" value={settings.goalMl} onChange={(event) => saveSettings({ ...settings, goalMl: Math.max(250, Number(event.target.value)) })} className="mt-1 block h-10 w-28 rounded-lg border border-slate-200 px-2 text-sm text-slate-900" /></label>
              <label className="text-xs font-medium text-slate-600">Serving (ml)<input type="number" min="100" max="1000" step="50" value={settings.servingMl} onChange={(event) => saveSettings({ ...settings, servingMl: Math.max(100, Number(event.target.value)) })} className="mt-1 block h-10 w-28 rounded-lg border border-slate-200 px-2 text-sm text-slate-900" /></label>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
