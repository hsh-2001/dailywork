"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Check, Droplets, Minus, Plus } from "lucide-react";
import {
  WATER_PROGRESS_KEY,
  WATER_SETTINGS_EVENT,
  WATER_SETTINGS_KEY,
} from "@/components/WaterReminderRuntime";

type Settings = { enabled: boolean; intervalMinutes: number; goalMl: number; servingMl: number };
type Progress = { date: string; amountMl: number };
const DEFAULT_SETTINGS: Settings = { enabled: false, intervalMinutes: 60, goalMl: 2000, servingMl: 250 };
const todayKey = () => new Date().toLocaleDateString("en-CA");

function readJson<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

export default function DailyTrackingClient() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [amount, setAmount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    const saved = readJson<Partial<Settings>>(WATER_SETTINGS_KEY, {});
    setSettings({ ...DEFAULT_SETTINGS, ...saved });
    const progress = readJson<Progress>(WATER_PROGRESS_KEY, { date: todayKey(), amountMl: 0 });
    setAmount(progress.date === todayKey() ? progress.amountMl : 0);
    setPermission("Notification" in window ? Notification.permission : "unsupported");
  }, []);

  const saveSettings = (next: Settings) => {
    setSettings(next);
    localStorage.setItem(WATER_SETTINGS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(WATER_SETTINGS_EVENT));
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
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Drink more water</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">Track your water through the day and get a gentle reminder while Daily Work is open.</p>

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
            <div className="flex items-center gap-2"><span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Bell size={18} /></span><h2 className="text-base font-semibold text-slate-900">Drink reminders</h2></div>
            <p className="mt-3 text-sm leading-6 text-slate-600">Reminders run while this website is open in a visible browser tab. Browser notifications need your permission.</p>
            <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="reminder-interval">Remind me every</label>
            <select id="reminder-interval" value={settings.intervalMinutes} onChange={(event) => saveSettings({ ...settings, intervalMinutes: Number(event.target.value) })} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100">
              {[30, 45, 60, 90, 120].map((minute) => <option key={minute} value={minute}>{minute < 60 ? `${minute} minutes` : `${minute / 60} hour${minute > 60 ? "s" : ""}`}</option>)}
            </select>
            <button onClick={settings.enabled ? () => saveSettings({ ...settings, enabled: false }) : enableReminders} className={`mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold ${settings.enabled ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "bg-slate-900 text-white hover:bg-slate-800"}`}>
              {settings.enabled ? <><BellOff size={16} /> Pause reminders</> : <><Bell size={16} /> Enable reminders</>}
            </button>
            <p className="mt-3 text-xs text-slate-500" role="status">{settings.enabled ? permission === "granted" ? "Reminders are on. Browser notifications are enabled." : "Reminders are on. You will see an in-page alert if browser notifications are unavailable." : permission === "denied" ? "Notifications are blocked in browser settings; in-page reminders will still appear." : "Reminders are paused."}</p>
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
