"use client";

import { useEffect, useState } from "react";

type Settings = { enabled: boolean; youtubeEnabled: boolean; xEnabled: boolean; topics: string; intervalMinutes: number };
const defaults: Settings = { enabled: false, youtubeEnabled: true, xEnabled: false, topics: "Java Programming, Spring Boot, DevOps", intervalMinutes: 60 };

export default function TechFeedSettingsClient() {
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [xConfigured, setXConfigured] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => { void (async () => {
    try { const response = await fetch("/api/v1/tech-feed"); const result = await response.json(); if (!response.ok) throw new Error(result.message); setSettings({ ...defaults, ...result.data.settings }); setXConfigured(result.data.xConfigured); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load settings."); }
    finally { setLoading(false); }
  })(); }, []);
  const update = (key: keyof Settings, value: Settings[keyof Settings]) => setSettings((current) => ({ ...current, [key]: value }));
  async function save() {
    setSaving(true); setMessage("");
    try { const response = await fetch("/api/v1/tech-feed", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) }); const result = await response.json(); if (!response.ok) throw new Error(result.message); setSettings({ ...defaults, ...result.data.settings }); setMessage("Settings saved. New posts will be checked on the selected schedule."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save settings."); }
    finally { setSaving(false); }
  }
  return <div className="max-w-2xl space-y-5 p-4 sm:p-5">
    <label className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4"><span><span className="block text-sm font-medium text-slate-800">Automatically send updates</span><span className="mt-1 block text-xs text-slate-500">Uses the Telegram destination and delivery setting from Telegram settings.</span></span><input aria-label="Automatically send updates" type="checkbox" checked={settings.enabled} onChange={(e) => update("enabled", e.target.checked)} /></label>
    <div><label htmlFor="tech-topics" className="block text-sm font-medium text-slate-800">Topics to follow</label><textarea id="tech-topics" rows={4} value={settings.topics} onChange={(e) => update("topics", e.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500" placeholder="Java Programming, Spring Boot, DevOps"/><p className="mt-1 text-xs text-slate-500">Separate up to 10 topics with commas or new lines.</p></div>
    <fieldset><legend className="text-sm font-medium text-slate-800">Platforms</legend><div className="mt-2 flex flex-wrap gap-5"><label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={settings.youtubeEnabled} onChange={(e) => update("youtubeEnabled", e.target.checked)}/> YouTube</label><label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={settings.xEnabled} onChange={(e) => update("xEnabled", e.target.checked)}/> X</label></div>{settings.xEnabled && !xConfigured && <p className="mt-2 text-xs text-amber-700">X search requires the server secret <code>X_BEARER_TOKEN</code>.</p>}</fieldset>
    <div><label htmlFor="feed-interval" className="block text-sm font-medium text-slate-800">Check for new posts</label><select id="feed-interval" value={settings.intervalMinutes} onChange={(e) => update("intervalMinutes", Number(e.target.value))} className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{[[15,"Every 15 minutes"],[30,"Every 30 minutes"],[60,"Every hour"],[180,"Every 3 hours"],[360,"Every 6 hours"]].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    <button type="button" disabled={loading || saving} onClick={() => void save()} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{saving ? "Saving…" : "Save settings"}</button>
  </div>;
}
