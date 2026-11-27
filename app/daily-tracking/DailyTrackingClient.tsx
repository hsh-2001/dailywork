"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, Col, Divider, Input, InputNumber, Progress, Row, Select, Space, Statistic, Switch, Tag, Typography } from "antd";
import { Bell, Check, Droplets, Minus, Plus, Send } from "lucide-react";
import {
  WATER_PROGRESS_KEY,
  WATER_SETTINGS_EVENT,
  WATER_SETTINGS_KEY,
} from "@/components/WaterReminderRuntime";

type Settings = { enabled: boolean; intervalMinutes: number; goalMl: number; servingMl: number; telegramEnabled: boolean; reminderMessage: string };
type Progress = { date: string; amountMl: number };
const DEFAULT_SETTINGS: Settings = { enabled: false, intervalMinutes: 60, goalMl: 2000, servingMl: 250, telegramEnabled: false, reminderMessage: "A quick reminder to pause and drink some water." };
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
  const { Title, Text } = Typography;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Space direction="vertical" size={4}>
          <Text type="secondary" style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase" }}>Daily Tracking</Text>
          <Title level={2} style={{ margin: 0 }}>Stay hydrated</Title>
          <Text type="secondary">Set your daily target, log what you drink, and choose when reminders reach you.</Text>
        </Space>

        <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
          <Col xs={24} lg={14}>
            <Card variant="borderless" className="h-full shadow-sm" style={{ borderRadius: 20 }}>
              <Space direction="vertical" size={20} style={{ display: "flex" }}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Statistic title="Today's water" value={amount} suffix="ml" valueStyle={{ fontSize: 36, fontWeight: 700, color: "#0f172a" }} />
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
              <Space direction="vertical" size={18} style={{ display: "flex" }}>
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
                  <Text type="secondary">This message appears in browser and Telegram reminders. It saves when you leave the field.</Text>
                </div>

                <Card size="small" variant="outlined" style={{ borderRadius: 14, background: settings.telegramEnabled ? "#f0f9ff" : "#fff" }}>
                  <div className="flex items-center justify-between gap-3">
                    <Space align="start" size={12}>
                      <span className="flex size-9 items-center justify-center rounded-xl bg-white text-sky-700"><Send size={16} aria-hidden="true" /></span>
                      <div>
                        <label htmlFor="water-telegram-switch"><Text strong>Telegram</Text></label>
                        <br />
                        <Text type="secondary">Reminders can arrive when the site is closed.</Text>
                      </div>
                    </Space>
                    <Switch
                      id="water-telegram-switch"
                      checked={settings.telegramEnabled}
                      onChange={(telegramEnabled) => saveSettings({ ...settings, telegramEnabled })}
                    />
                  </div>
                </Card>

                {settings.telegramEnabled && (
                  <Card size="small" variant="outlined" title={<Space size={8}><Send size={14} /><span>Telegram preview</span></Space>} style={{ borderRadius: 14 }}>
                    <Space direction="vertical" size={6} style={{ display: "flex" }}>
                      <Text strong>💧 HYDRATION BREAK</Text>
                      <Text>{settings.reminderMessage || "A quick reminder to pause and drink some water."}</Text>
                      <Text>🥤 <Text strong>Drink now</Text> · {settings.servingMl.toLocaleString()} ml</Text>
                      <Text>🎯 <Text strong>Daily target</Text> · {settings.goalMl.toLocaleString()} ml</Text>
                      <Text>⏰ <Text strong>Next reminder</Text> · in {settings.intervalMinutes < 60 ? `${settings.intervalMinutes} minutes` : `${settings.intervalMinutes / 60} hour${settings.intervalMinutes === 60 ? "" : "s"}`}</Text>
                      <Text type="secondary">Log this drink in Daily Tracking ↗</Text>
                    </Space>
                  </Card>
                )}

                <div>
                  <Text type="secondary" aria-live="polite">
                    {settings.enabled
                      ? permission === "granted" ? "Browser notifications are allowed." : "Browser alerts appear in the page if permission is unavailable."
                      : permission === "denied" ? "Browser notifications are blocked in browser settings." : "Reminders are paused."}
                  </Text>
                  {settings.telegramEnabled && <div style={{ marginTop: 6 }}><Text type="secondary">Telegram requires the server credentials and water settings migration.</Text></div>}
                </div>

                {settingsSaveState === "error" ? (
                  <Alert
                    type="warning"
                    showIcon
                    message="Settings could not sync"
                    description="Browser reminders still work while the app is open. Telegram scheduling needs a successful server save."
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
                  <Space direction="vertical" size={8} style={{ display: "flex" }}>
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
                  <Space direction="vertical" size={8} style={{ display: "flex" }}>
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
