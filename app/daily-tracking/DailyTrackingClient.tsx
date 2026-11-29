"use client";

import { useEffect, useState } from "react";
import { Alert, App, Button, Card, Col, Divider, Input, InputNumber, Progress, Row, Select, Space, Statistic, Switch, Tag, Typography } from "antd";
import { Bell, Check, Droplets, Minus, Plus, Send } from "lucide-react";

const WATER_SETTINGS_KEY = "daily-work-water-settings";
const WATER_PROGRESS_KEY = "daily-work-water-progress";

type Settings = { enabled: boolean; intervalMinutes: number; goalMl: number; servingMl: number; telegramEnabled: boolean; telegramChatId: string; reminderMessage: string };
type Progress = { date: string; amountMl: number };
const DEFAULT_SETTINGS: Settings = { enabled: false, intervalMinutes: 60, goalMl: 2000, servingMl: 250, telegramEnabled: false, telegramChatId: "", reminderMessage: "A quick reminder to pause and drink some water." };
const todayKey = () => new Date().toLocaleDateString("en-CA");

function formatTelegramPreview(settings: Settings) {
  const template = settings.reminderMessage;
  if (/\{(?:servingMl|goalMl|interval|trackingUrl)\}/.test(template)) {
    return template
      .replaceAll("{servingMl}", settings.servingMl.toLocaleString())
      .replaceAll("{goalMl}", settings.goalMl.toLocaleString())
      .replaceAll("{interval}", settings.intervalMinutes < 60
        ? `${settings.intervalMinutes} minutes`
        : `${settings.intervalMinutes / 60} hour${settings.intervalMinutes === 60 ? "" : "s"}`)
      .replaceAll("{trackingUrl}", "https://dailywork-one.pages.dev/daily-tracking/");
  }
  return [
    "💧 HYDRATION BREAK",
    "",
    template || "A quick reminder to pause and drink some water.",
    "",
    `🥤 Drink now · ${settings.servingMl.toLocaleString()} ml`,
    `🎯 Daily target · ${settings.goalMl.toLocaleString()} ml`,
    `⏰ Next reminder · in ${settings.intervalMinutes < 60 ? `${settings.intervalMinutes} minutes` : `${settings.intervalMinutes / 60} hour${settings.intervalMinutes === 60 ? "" : "s"}`}`,
    "",
    "Log this drink in Daily Tracking ↗",
  ].join("\n");
}

function readJson<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

export default function DailyTrackingClient() {
  const { notification } = App.useApp();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [amount, setAmount] = useState(0);
  const [settingsSaveState, setSettingsSaveState] = useState<"ready" | "saving" | "saved" | "error">("ready");

  useEffect(() => {
    const localSaved = readJson<Partial<Settings> | null>(WATER_SETTINGS_KEY, null);
    const localSettings = { ...DEFAULT_SETTINGS, ...localSaved };
    if (localSaved) setSettings(localSettings);
    const progress = readJson<Progress>(WATER_PROGRESS_KEY, { date: todayKey(), amountMl: 0 });
    setAmount(progress.date === todayKey() ? progress.amountMl : 0);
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
    if (delta > 0 && settings.telegramEnabled) {
      void fetch("/api/v1/water-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountMl: delta, totalMl: nextAmount }),
      }).then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.message ?? "Unable to send the water log to Telegram.");
        if (result.data?.sent) {
          notification.success({ title: "Water log sent to Telegram.", placement: "topRight" });
        }
      }).catch((error: unknown) => {
        notification.error({
          title: error instanceof Error ? error.message : "Unable to send the water log to Telegram.",
          placement: "topRight",
        });
      });
    }
  };

  const enableReminders = () => {
    saveSettings({ ...settings, enabled: true });
  };

  const progress = Math.min(100, Math.round((amount / settings.goalMl) * 100));
  const { Title, Text } = Typography;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Space orientation="vertical" size={4}>
          <Text type="secondary" style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase" }}>Daily Tracking</Text>
          <Title level={2} style={{ margin: 0 }}>Stay hydrated</Title>
          <Text type="secondary">Set your daily target, log what you drink, and choose when reminders reach you.</Text>
        </Space>

        <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
          <Col xs={24} lg={14}>
            <Card variant="borderless" className="h-full shadow-sm" style={{ borderRadius: 20 }}>
              <Space orientation="vertical" size={20} style={{ display: "flex" }}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Statistic title="Today's water" value={amount} suffix="ml" styles={{ content: { fontSize: 36, fontWeight: 700, color: "#0f172a" } }} />
                    <Text type="secondary">Daily goal: {settings.goalMl.toLocaleString()} ml</Text>
                  </div>
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600"><Droplets size={26} aria-hidden="true" /></span>
                </div>
                <div>
                  <Progress percent={progress} showInfo={false} strokeColor="#0ea5e9" railColor="#e2e8f0" aria-label="Daily water goal" />
                  <Text type="secondary">{progress}% of your daily goal</Text>
                </div>
                <Space wrap size={10}>
                  <Button type="primary" icon={<Plus size={16} />} onClick={() => addWater(settings.servingMl)}>Add {settings.servingMl} ml</Button>
                  <Button icon={<Minus size={16} />} disabled={amount === 0} aria-label="Remove one serving" onClick={() => addWater(-settings.servingMl)} />
                  {progress >= 100 && <Tag color="success" icon={<Check size={13} />}>Goal reached</Tag>}
                </Space>
              </Space>
            </Card>
          </Col>

          <Col xs={24} lg={10}>
            <Card
              variant="borderless"
              className="h-full shadow-sm"
              style={{ borderRadius: 20 }}
              title={<Space><Bell size={17} /><span>Reminder setup</span></Space>}
              extra={<Tag color={settings.enabled ? "success" : "default"}>{settings.enabled ? "On" : "Paused"}</Tag>}
            >
              <Space orientation="vertical" size={18} style={{ display: "flex" }}>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label htmlFor="water-reminders-switch"><Text strong>Drink reminders</Text></label>
                    <br />
                    <Text type="secondary">Choose how often you want a nudge.</Text>
                  </div>
                  <Switch
                    id="water-reminders-switch"
                    checked={settings.enabled}
                    onChange={(enabled) => enabled
                      ? void enableReminders()
                      : saveSettings({ ...settings, enabled: false })}
                  />
                </div>

                <div>
                  <Text strong>Reminder interval</Text>
                  <Select<number>
                    aria-label="Reminder interval"
                    value={settings.intervalMinutes}
                    onChange={(intervalMinutes) => saveSettings({ ...settings, intervalMinutes })}
                    options={[5, 10, 15, 20, 30, 45, 60, 90, 120].map((minute) => ({
                      value: minute,
                      label: minute < 60 ? `${minute} minutes` : `${minute / 60} hour${minute === 60 ? "" : "s"}`,
                    }))}
                    style={{ width: "100%", marginTop: 8 }}
                  />
                </div>

                <div>
                  <label htmlFor="water-reminder-message"><Text strong>Your reminder message</Text></label>
                  <Input.TextArea
                    id="water-reminder-message"
                    aria-label="Your reminder message"
                    maxLength={500}
                    showCount
                    rows={3}
                    value={settings.reminderMessage}
                    onChange={(event) => setSettings({ ...settings, reminderMessage: event.target.value })}
                    onBlur={() => saveSettings(settings)}
                    placeholder="Write your own message to remind you to drink water"
                    style={{ marginTop: 8 }}
                  />
                  <Text type="secondary">Write the full Telegram message. Use {"{servingMl}"}, {"{goalMl}"}, {"{interval}"}, and {"{trackingUrl}"} to insert each user’s current values. Existing plain reminders keep the standard details appended. It saves when you leave the field.</Text>
                </div>

                <Card size="small" variant="outlined" style={{ borderRadius: 14, background: settings.telegramEnabled ? "#f0f9ff" : "#fff" }}>
                  <Space orientation="vertical" size={12} style={{ display: "flex" }}>
                    <div className="flex items-center justify-between gap-3">
                      <Space align="start" size={12}>
                        <span className="flex size-9 items-center justify-center rounded-xl bg-white text-sky-700"><Send size={16} aria-hidden="true" /></span>
                        <div>
                          <label htmlFor="water-telegram-switch"><Text strong>Telegram</Text></label>
                          <br />
                          <Text type="secondary">Reminders run in the background; added drinks can also be sent to this group.</Text>
                        </div>
                      </Space>
                      <Switch
                        id="water-telegram-switch"
                        checked={settings.telegramEnabled}
                        onChange={(telegramEnabled) => saveSettings({ ...settings, telegramEnabled })}
                      />
                    </div>
                  </Space>
                </Card>

                {settings.telegramEnabled && (
                  <Card size="small" variant="outlined" title={<Space size={8}><Send size={14} /><span>Telegram preview</span></Space>} style={{ borderRadius: 14 }}>
                    <Text style={{ whiteSpace: "pre-wrap" }}>{formatTelegramPreview(settings)}</Text>
                  </Card>
                )}

                <div>
                  <Text type="secondary" aria-live="polite">
                    {settings.enabled ? "Telegram reminders follow the interval you selected." : "Reminders are paused."}
                  </Text>
                  {settings.telegramEnabled && <div style={{ marginTop: 6 }}><Text type="secondary">Set your group destination in Settings → Telegram. Delivery also requires server credentials.</Text></div>}
                </div>

                {settingsSaveState === "error" ? (
                  <Alert
                    type="warning"
                    showIcon
                    title="Settings could not sync"
                    description="Telegram scheduling needs a successful server save."
                  />
                ) : settingsSaveState === "saving" ? (
                  <Text type="secondary" aria-live="polite">Saving settings…</Text>
                ) : settingsSaveState === "saved" ? (
                  <Text type="success" aria-live="polite">Settings saved</Text>
                ) : null}
              </Space>
            </Card>
          </Col>

          <Col span={24}>
            <Card variant="borderless" className="shadow-sm" style={{ borderRadius: 20 }} title="Daily water plan">
              <Text type="secondary">Adjust your target and the amount logged with each serving.</Text>
              <Divider />
              <Row gutter={[20, 16]}>
                <Col xs={24} sm={12}>
                  <Space orientation="vertical" size={8} style={{ display: "flex" }}>
                    <Text strong>Daily goal</Text>
                    <InputNumber
                      min={250}
                      max={6000}
                      step={250}
                      value={settings.goalMl}
                      suffix="ml"
                      onChange={(goalMl) => typeof goalMl === "number" && saveSettings({ ...settings, goalMl })}
                      style={{ width: "100%", maxWidth: 240 }}
                    />
                  </Space>
                </Col>
                <Col xs={24} sm={12}>
                  <Space orientation="vertical" size={8} style={{ display: "flex" }}>
                    <Text strong>Serving size</Text>
                    <InputNumber
                      min={100}
                      max={1000}
                      step={50}
                      value={settings.servingMl}
                      suffix="ml"
                      onChange={(servingMl) => typeof servingMl === "number" && saveSettings({ ...settings, servingMl })}
                      style={{ width: "100%", maxWidth: 240 }}
                    />
                  </Space>
                </Col>
              </Row>
            </Card>
          </Col>
        </Row>
      </div>
    </main>
  );
}
