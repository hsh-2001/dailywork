"use client";

import { useEffect, useState } from "react";
import { Button, Checkbox, Select, Switch } from "antd";

type Settings = { enabled: boolean; youtubeEnabled: boolean; xEnabled: boolean; topics: string; intervalMinutes: number };
const defaults: Settings = { enabled: false, youtubeEnabled: true, xEnabled: false, topics: "Java Programming, Spring Boot, DevOps", intervalMinutes: 60 };
const suggestedTopics = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "AI & Machine Learning",
  "Cloud Computing",
  "AWS",
  "Docker",
  "Kubernetes",
  "Cybersecurity",
  "Data Engineering",
  "Go",
  "Rust",
];
const intervalOptions = [
  { value: 15, label: "Every 15 minutes" },
  { value: 30, label: "Every 30 minutes" },
  { value: 60, label: "Every hour" },
  { value: 180, label: "Every 3 hours" },
  { value: 360, label: "Every 6 hours" },
];

function parseTopics(topics: string) {
  return [...new Set(topics.split(/[,\n]+/).map((topic) => topic.trim()).filter(Boolean))];
}

export default function TechFeedSettingsClient() {
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [xConfigured, setXConfigured] = useState(false);
  const [message, setMessage] = useState("");
  const selectedTopics = parseTopics(settings.topics);
  const topicOptions = parseTopics(`${defaults.topics}, ${suggestedTopics.join(", ")}, ${settings.topics}`).map((topic) => ({ value: topic, label: topic }));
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
    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
      <span><span className="block text-sm font-medium text-slate-800">Automatically send updates</span><span className="mt-1 block text-xs text-slate-500">Uses the Telegram destination and delivery setting from Telegram settings.</span></span>
      <Switch aria-label="Automatically send updates" checked={settings.enabled} onChange={(enabled) => update("enabled", enabled)} />
    </div>
    <div>
      <label htmlFor="tech-topics" className="block text-sm font-medium text-slate-800">Topics to follow</label>
      <Select id="tech-topics" mode="tags" maxCount={10} tokenSeparators={[",", "\n"]} value={selectedTopics} onChange={(topics) => update("topics", topics.join(", "))} options={topicOptions} className="mt-2 w-full" placeholder="Select or type a topic and press Enter"/>
      <p className="mt-1 text-xs text-slate-500">Select or add up to 10 topics. Public YouTube videos matching these topics are found automatically. Type a topic and press Enter.</p>
    </div>
    <fieldset>
      <legend className="text-sm font-medium text-slate-800">Platforms</legend>
      <div className="mt-2 flex flex-wrap gap-5">
        <Checkbox checked={settings.youtubeEnabled} onChange={(event) => update("youtubeEnabled", event.target.checked)}>YouTube</Checkbox>
        <Checkbox checked={settings.xEnabled} onChange={(event) => update("xEnabled", event.target.checked)}>X</Checkbox>
      </div>
      {settings.xEnabled && !xConfigured && <p className="mt-2 text-xs text-amber-700">X search requires the server secret <code>X_BEARER_TOKEN</code>.</p>}
    </fieldset>
    <div>
      <label htmlFor="feed-interval" className="block text-sm font-medium text-slate-800">Check for new posts</label>
      <Select<number> id="feed-interval" value={settings.intervalMinutes} onChange={(intervalMinutes) => update("intervalMinutes", intervalMinutes)} options={intervalOptions} className="mt-2 w-full max-w-xs" />
    </div>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
    <Button type="primary" htmlType="button" disabled={loading} loading={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save settings"}</Button>
  </div>;
}
