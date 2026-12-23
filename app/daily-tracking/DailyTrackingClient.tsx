"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, App, Button, Card, Col, Input, InputNumber, Progress, Row, Select, Space, Statistic, Switch, Tabs, Tag, TimePicker, Typography } from "antd";
import { CalendarDays, Check, Droplets, Eye, Minus, PersonStanding, Pencil, Plus, Shuffle, Trash2 } from "lucide-react";
import { DEFAULT_MOVEMENT_REMINDER_ACTIONS, RANDOM_MOVEMENT_REMINDER, SELECTED_MOVEMENT_REMINDERS_PREFIX, buildMovementReminderMessage, getSelectedMovementActionIndices, normalizeMovementReminderActions, type MovementReminderAction } from "@/utils/movement-reminder-messages";
import { DEFAULT_EYE_REMINDER_MESSAGE } from "@/utils/eye-reminder-message";
import CustomSchedulesPanel from "./CustomSchedulesPanel";
import TelegramMessageInput from "@/components/TelegramMessageInput";
import { translateNotificationMessage, useLanguage } from "@/i18n/LanguageProvider";
import { trackingDayKey } from "@/utils/tracking-day";
import dayjs from "dayjs";

const WATER_SETTINGS_KEY = "daily-work-water-settings";
const WATER_PROGRESS_KEY = "daily-work-water-progress";
const WELLNESS_PROGRESS_KEY = "daily-work-wellness-progress";
const WELLNESS_SETTINGS_KEY = "daily-work-wellness-settings";
const TRACKING_TAB_KEY = "daily-work-tracking-tab";
const toClockValue = (value: string) => dayjs(`2000-01-01T${value}:00`);

type Settings = { enabled: boolean; intervalMinutes: number; goalMl: number; servingMl: number; telegramEnabled: boolean; telegramChatId: string; reminderMessage: string; dailyResetAt: string };
type Progress = { date: string; amountMl: number };
type WellnessProgress = { eyeDate: string; eyeBreaks: number; movementDate: string; movementMinutes: number };
type TrackingTab = "water" | "eyes" | "body" | "other";
type WellnessSettings = {
  eyeBreakGoal: number;
  eyeDailyResetAt: string;
  movementGoalMinutes: number;
  movementQuickAddMinutes: number;
  movementLargeAddMinutes: number;
  movementUndoMinutes: number;
  movementDailyResetAt: string;
  eyeRemindersEnabled: boolean;
  eyeReminderIntervalMinutes: number;
  eyeReminderMessage: string;
  movementRemindersEnabled: boolean;
  movementReminderIntervalMinutes: number;
  movementReminderMessage: string;
  movementReminderActions: MovementReminderAction[];
};
const DEFAULT_SETTINGS: Settings = { enabled: false, intervalMinutes: 60, goalMl: 2000, servingMl: 250, telegramEnabled: false, telegramChatId: "", reminderMessage: "A quick reminder to pause and drink some water.", dailyResetAt: "00:00" };
const DEFAULT_WELLNESS_PROGRESS: WellnessProgress = { eyeDate: "", eyeBreaks: 0, movementDate: "", movementMinutes: 0 };
const DEFAULT_WELLNESS_SETTINGS: WellnessSettings = {
  eyeBreakGoal: 8,
  eyeDailyResetAt: "00:00",
  movementGoalMinutes: 30,
  movementQuickAddMinutes: 5,
  movementLargeAddMinutes: 10,
  movementUndoMinutes: 5,
  movementDailyResetAt: "00:00",
  eyeRemindersEnabled: false,
  eyeReminderIntervalMinutes: 20,
  eyeReminderMessage: DEFAULT_EYE_REMINDER_MESSAGE,
  movementRemindersEnabled: false,
  movementReminderIntervalMinutes: 60,
  movementReminderMessage: DEFAULT_MOVEMENT_REMINDER_ACTIONS[0].message,
  movementReminderActions: DEFAULT_MOVEMENT_REMINDER_ACTIONS,
};
function getMovementActionsToEdit(message: string, actionCount: number) {
  return getSelectedMovementActionIndices(message, actionCount);
}

function readJson<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

export default function DailyTrackingClient() {
  const { t } = useLanguage();
  const { notification } = App.useApp();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [amount, setAmount] = useState(0);
  const [wellnessProgress, setWellnessProgress] = useState(DEFAULT_WELLNESS_PROGRESS);
  const [wellnessSettings, setWellnessSettings] = useState(DEFAULT_WELLNESS_SETTINGS);
  const [activeTab, setActiveTab] = useState<TrackingTab>("water");
  const [settingsSaveState, setSettingsSaveState] = useState<"ready" | "saving" | "saved" | "error">("ready");
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [editingMovementActionIndex, setEditingMovementActionIndex] = useState<number | null>(null);
  const settingsEditedDuringLoad = useRef(false);

  const persistSettings = (waterSettings: Settings, healthSettings: WellnessSettings) => {
    setSettingsSaveState("saving");
    localStorage.setItem(WATER_SETTINGS_KEY, JSON.stringify(waterSettings));
    localStorage.setItem(WELLNESS_SETTINGS_KEY, JSON.stringify(healthSettings));
    void fetch("/api/v1/water-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...waterSettings, ...healthSettings }),
    }).then((response) => {
      if (!response.ok) throw new Error("Could not save settings");
      setSettingsSaveState("saved");
    }).catch(() => setSettingsSaveState("error"));
  };

  useEffect(() => {
    const savedTab = localStorage.getItem(TRACKING_TAB_KEY);
    const localSaved = readJson<Partial<Settings> | null>(WATER_SETTINGS_KEY, null);
    const localSettings = { ...DEFAULT_SETTINGS, ...localSaved };
    const progress = readJson<Progress>(WATER_PROGRESS_KEY, { date: "", amountMl: 0 });
    const savedWellness = readJson<Partial<WellnessProgress> & { date?: string }>(WELLNESS_PROGRESS_KEY, {});
    const localWellnessSettings = { ...DEFAULT_WELLNESS_SETTINGS, ...readJson<Partial<WellnessSettings>>(WELLNESS_SETTINGS_KEY, {}) };
    localWellnessSettings.movementReminderActions = normalizeMovementReminderActions(localWellnessSettings.movementReminderActions);
    void Promise.resolve().then(() => {
      if (savedTab === "water" || savedTab === "eyes" || savedTab === "body" || savedTab === "other") setActiveTab(savedTab);
      if (localSaved) setSettings(localSettings);
      setAmount(progress.date === trackingDayKey(localSettings.dailyResetAt) ? progress.amountMl : 0);
      const legacyWellnessDate = savedWellness.date ?? "";
      const eyeDate = savedWellness.eyeDate ?? legacyWellnessDate;
      const movementDate = savedWellness.movementDate ?? legacyWellnessDate;
      setWellnessProgress({
        eyeDate,
        eyeBreaks: eyeDate === trackingDayKey(localWellnessSettings.eyeDailyResetAt) ? savedWellness.eyeBreaks ?? 0 : 0,
        movementDate,
        movementMinutes: movementDate === trackingDayKey(localWellnessSettings.movementDailyResetAt) ? savedWellness.movementMinutes ?? 0 : 0,
      });
      setWellnessSettings(localWellnessSettings);
    });
    void fetch("/api/v1/water-settings")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load water settings");
        const result = await response.json();
        const remote = result.data?.settings as (Settings & WellnessSettings) | undefined;
        if (!remote) throw new Error("Water settings were missing");
        if (settingsEditedDuringLoad.current) return;
        if (result.data.configured) {
          setSettings(remote);
          setWellnessSettings({
            eyeBreakGoal: remote.eyeBreakGoal,
            eyeDailyResetAt: remote.eyeDailyResetAt,
            movementGoalMinutes: remote.movementGoalMinutes,
            movementQuickAddMinutes: remote.movementQuickAddMinutes,
            movementLargeAddMinutes: remote.movementLargeAddMinutes,
            movementUndoMinutes: remote.movementUndoMinutes,
            movementDailyResetAt: remote.movementDailyResetAt,
            eyeRemindersEnabled: remote.eyeRemindersEnabled,
            eyeReminderIntervalMinutes: remote.eyeReminderIntervalMinutes,
            eyeReminderMessage: remote.eyeReminderMessage,
            movementRemindersEnabled: remote.movementRemindersEnabled,
            movementReminderIntervalMinutes: remote.movementReminderIntervalMinutes,
            movementReminderMessage: remote.movementReminderMessage,
            movementReminderActions: normalizeMovementReminderActions(remote.movementReminderActions),
          });
          localStorage.setItem(WATER_SETTINGS_KEY, JSON.stringify(remote));
          localStorage.setItem(WELLNESS_SETTINGS_KEY, JSON.stringify({
            eyeBreakGoal: remote.eyeBreakGoal,
            eyeDailyResetAt: remote.eyeDailyResetAt,
            movementGoalMinutes: remote.movementGoalMinutes,
            movementQuickAddMinutes: remote.movementQuickAddMinutes,
            movementLargeAddMinutes: remote.movementLargeAddMinutes,
            movementUndoMinutes: remote.movementUndoMinutes,
            movementDailyResetAt: remote.movementDailyResetAt,
            eyeRemindersEnabled: remote.eyeRemindersEnabled,
            eyeReminderIntervalMinutes: remote.eyeReminderIntervalMinutes,
            eyeReminderMessage: remote.eyeReminderMessage,
            movementRemindersEnabled: remote.movementRemindersEnabled,
            movementReminderIntervalMinutes: remote.movementReminderIntervalMinutes,
            movementReminderMessage: remote.movementReminderMessage,
            movementReminderActions: normalizeMovementReminderActions(remote.movementReminderActions),
          }));
          setSettingsSaveState("saved");
        } else if (localSaved) {
          setSettingsSaveState("saving");
          await fetch("/api/v1/water-settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...localSettings, ...localWellnessSettings }),
          }).then((saveResponse) => {
            if (!saveResponse.ok) throw new Error("Could not migrate water settings");
          });
          setSettingsSaveState("saved");
        } else {
          setSettingsSaveState("ready");
        }
      })
      .catch(() => setSettingsSaveState("error"))
      .finally(() => setSettingsLoaded(true));
  }, []);

  const saveSettings = (next: Settings) => {
    settingsEditedDuringLoad.current = true;
    setSettings(next);
    persistSettings(next, wellnessSettings);
  };

  const addWater = useCallback((delta: number) => {
    const nextAmount = Math.max(0, amount + delta);
    setAmount(nextAmount);
    localStorage.setItem(WATER_PROGRESS_KEY, JSON.stringify({ date: trackingDayKey(settings.dailyResetAt), amountMl: nextAmount }));
    if (delta !== 0) {
      void fetch("/api/v1/water-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountMl: delta, totalMl: nextAmount }),
      }).then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.message ?? "Unable to send the water log to Telegram.");
        if (result.data?.sent) {
          notification.success({ title: t("Water log sent to Telegram."), placement: "topRight" });
        }
      }).catch((error: unknown) => {
        notification.error({
          title: translateNotificationMessage(error instanceof Error ? error.message : "Unable to send the water log to Telegram.", t),
          placement: "topRight",
        });
      });
    }
  }, [amount, notification, settings.dailyResetAt, t]);

  useEffect(() => {
    if (!settingsLoaded) return;
    let cancelled = false;
    let syncing = false;
    let hasSynced = false;
    const syncWaterProgress = async () => {
      if (cancelled || syncing || document.visibilityState !== "visible") return;
      syncing = true;
      try {
        const currentDay = trackingDayKey(settings.dailyResetAt);
        const local = readJson<Progress>(WATER_PROGRESS_KEY, { date: "", amountMl: 0 });
        const localAmount = local.date === currentDay ? local.amountMl : 0;
        const response = await fetch("/api/v1/water-log");
        if (!response.ok) throw new Error("Could not load today's water intake");
        const result = await response.json();
        let remoteAmount = Number(result.data?.totalMl ?? 0);
        if (!hasSynced && localAmount > remoteAmount) {
          let pendingImport = localAmount - remoteAmount;
          while (pendingImport > 0) {
            const importResponse = await fetch("/api/v1/water-log", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ amountMl: Math.min(pendingImport, 1000), silent: true }),
            });
            if (!importResponse.ok) return;
            const importResult = await importResponse.json();
            const importedAmount = Number(importResult.data?.totalMl ?? remoteAmount);
            pendingImport -= importedAmount - remoteAmount;
            remoteAmount = importedAmount;
          }
        }
        if (!cancelled) {
          setAmount(remoteAmount);
          localStorage.setItem(WATER_PROGRESS_KEY, JSON.stringify({ date: currentDay, amountMl: remoteAmount }));
          hasSynced = true;
        }
      } catch (error) {
        console.error("Unable to sync water intake", error);
      } finally {
        syncing = false;
      }
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void syncWaterProgress();
    };
    const interval = window.setInterval(refreshWhenVisible, 15_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    void syncWaterProgress();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, [settings.dailyResetAt, settingsLoaded]);

  const updateWellnessProgress = (updates: Partial<Pick<WellnessProgress, "eyeBreaks" | "movementMinutes">>) => {
    const next = { ...wellnessProgress };
    if (updates.eyeBreaks !== undefined) {
      const eyeDate = trackingDayKey(wellnessSettings.eyeDailyResetAt);
      next.eyeBreaks = wellnessProgress.eyeDate === eyeDate
        ? updates.eyeBreaks
        : updates.eyeBreaks > wellnessProgress.eyeBreaks ? 1 : 0;
      next.eyeDate = eyeDate;
    }
    if (updates.movementMinutes !== undefined) {
      const movementDate = trackingDayKey(wellnessSettings.movementDailyResetAt);
      next.movementMinutes = wellnessProgress.movementDate === movementDate
        ? updates.movementMinutes
        : Math.max(0, updates.movementMinutes - wellnessProgress.movementMinutes);
      next.movementDate = movementDate;
    }
    setWellnessProgress(next);
    localStorage.setItem(WELLNESS_PROGRESS_KEY, JSON.stringify(next));
    for (const [activity, value, previous] of [
      ["eye", updates.eyeBreaks, wellnessProgress.eyeDate === next.eyeDate ? wellnessProgress.eyeBreaks : 0],
      ["movement", updates.movementMinutes, wellnessProgress.movementDate === next.movementDate ? wellnessProgress.movementMinutes : 0],
    ] as const) {
      if (value === undefined || value === previous) continue;
      void fetch("/api/v1/wellness-progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity, amount: value - previous }),
      }).catch((error: unknown) => console.error("Unable to save wellness progress", error));
    }
  };

  useEffect(() => {
    let cancelled = false;
    let syncing = false;
    const syncWellnessProgress = async () => {
      if (cancelled || syncing || document.visibilityState !== "visible") return;
      syncing = true;
      try {
        const response = await fetch("/api/v1/wellness-progress");
        if (!response.ok) return;
        const result = await response.json();
        const progress = result.data;
        if (cancelled || !progress) return;
        const next = {
          eyeDate: String(progress.eyeDate ?? ""),
          eyeBreaks: Math.max(0, Number(progress.eyeBreaks ?? 0)),
          movementDate: String(progress.movementDate ?? ""),
          movementMinutes: Math.max(0, Number(progress.movementMinutes ?? 0)),
        };
        setWellnessProgress(next);
        localStorage.setItem(WELLNESS_PROGRESS_KEY, JSON.stringify(next));
      } catch (error) {
        console.error("Unable to sync wellness progress", error);
      } finally {
        syncing = false;
      }
    };
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") void syncWellnessProgress(); };
    const interval = window.setInterval(refreshWhenVisible, 15_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    void syncWellnessProgress();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    const refreshDailyProgress = () => {
      const waterDay = trackingDayKey(settings.dailyResetAt);
      const water = readJson<Progress>(WATER_PROGRESS_KEY, { date: "", amountMl: 0 });
      if (water.date !== waterDay) setAmount(0);
      setWellnessProgress((current) => {
        const eyeDay = trackingDayKey(wellnessSettings.eyeDailyResetAt);
        const movementDay = trackingDayKey(wellnessSettings.movementDailyResetAt);
        const next = {
          eyeDate: eyeDay,
          eyeBreaks: current.eyeDate === eyeDay ? current.eyeBreaks : 0,
          movementDate: movementDay,
          movementMinutes: current.movementDate === movementDay ? current.movementMinutes : 0,
        };
        if (next.eyeDate === current.eyeDate && next.movementDate === current.movementDate) return current;
        localStorage.setItem(WELLNESS_PROGRESS_KEY, JSON.stringify(next));
        return next;
      });
    };
    const timer = window.setInterval(refreshDailyProgress, 30_000);
    refreshDailyProgress();
    return () => window.clearInterval(timer);
  }, [settings.dailyResetAt, wellnessSettings.eyeDailyResetAt, wellnessSettings.movementDailyResetAt]);

  const updateWellnessSettings = (updates: Partial<WellnessSettings>) => {
    settingsEditedDuringLoad.current = true;
    const next = { ...wellnessSettings, ...updates };
    setWellnessSettings(next);
    persistSettings(settings, next);
  };

  const movementActions = normalizeMovementReminderActions(wellnessSettings.movementReminderActions);
  const selectedMovementActions = getMovementActionsToEdit(
    wellnessSettings.movementReminderMessage,
    movementActions.length,
  );
  const randomizeAllMovementActions = wellnessSettings.movementReminderMessage === RANDOM_MOVEMENT_REMINDER;

  const addMovementAction = () => {
    if (movementActions.length >= 20) return;
    const nextActions = [...movementActions];
    const newIndex = nextActions.length;
    const title = "✨ NEW MOVEMENT ACTION";
    const description = "Describe a short movement or stretch break.";
    nextActions.push({ title, description, message: `${title}\n\n${description}` });
    const nextSelection = randomizeAllMovementActions
      ? RANDOM_MOVEMENT_REMINDER
      : `${SELECTED_MOVEMENT_REMINDERS_PREFIX}${JSON.stringify([...selectedMovementActions, newIndex])}`;
    setEditingMovementActionIndex(newIndex);
    updateWellnessSettings({ movementReminderActions: nextActions, movementReminderMessage: nextSelection });
  };

  const removeMovementAction = (index: number) => {
    if (movementActions.length <= 1) return;
    const nextActions = movementActions.filter((_, actionIndex) => actionIndex !== index);
    const nextIndices = selectedMovementActions
      .filter((selectedIndex) => selectedIndex !== index)
      .map((selectedIndex) => selectedIndex > index ? selectedIndex - 1 : selectedIndex);
    const nextSelection = randomizeAllMovementActions
      ? RANDOM_MOVEMENT_REMINDER
      : nextIndices.length
        ? `${SELECTED_MOVEMENT_REMINDERS_PREFIX}${JSON.stringify(nextIndices)}`
        : wellnessSettings.movementReminderMessage;
    setEditingMovementActionIndex((current) => current === index
      ? null
      : current !== null && current > index ? current - 1 : current);
    updateWellnessSettings({ movementReminderActions: nextActions, movementReminderMessage: nextSelection });
  };

  const progress = Math.min(100, Math.round((amount / settings.goalMl) * 100));
  const { Title, Text } = Typography;
  const waterSettingsPanel = (
    <Space orientation="vertical" size={16} className="w-full min-w-0" style={{ display: "flex" }}>
      <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }} title={t("Water goals")}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12}><label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Daily goal")}</span><InputNumber min={250} max={6000} step={250} value={settings.goalMl} suffix="ml" aria-label={t("Daily water goal")} onChange={(goalMl) => typeof goalMl === "number" && saveSettings({ ...settings, goalMl })} style={{ width: "100%" }} /></label></Col>
          <Col xs={24} sm={12}><label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Serving size")}</span><InputNumber min={100} max={1000} step={50} value={settings.servingMl} suffix="ml" aria-label={t("Water serving size")} onChange={(servingMl) => typeof servingMl === "number" && saveSettings({ ...settings, servingMl })} style={{ width: "100%" }} /></label></Col>
          <Col xs={24}><label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Daily reset time")}</span><TimePicker value={toClockValue(settings.dailyResetAt)} format="hh:mm A" use12Hours aria-label={t("Water daily reset time")} onChange={(time) => time && saveSettings({ ...settings, dailyResetAt: time.format("HH:mm") })} style={{ maxWidth: 280, width: "100%" }} /><Text type="secondary">{t("The new tracking day starts at this time.")}</Text></label></Col>
        </Row>
      </Card>
      <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }} title={t("Water reminders")} extra={<Tag variant="filled" color={settings.enabled && settings.telegramEnabled ? "success" : "default"}>{settings.enabled && settings.telegramEnabled ? t("On") : t("Off")}</Tag>}>
        <Space orientation="vertical" size={14} style={{ display: "flex" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <label htmlFor="water-reminders-switch"><Text strong>{t("Scheduled water reminders")}</Text></label>
              <div><Text type="secondary">{t("Send a water reminder on your chosen schedule.")}</Text></div>
            </div>
            <Switch id="water-reminders-switch" checked={settings.enabled} onChange={(enabled) => saveSettings({ ...settings, enabled })} />
          </div>
          {settings.enabled && <div><Text strong>{t("Remind me every")}</Text><Select<number> aria-label={t("Reminder interval")} value={settings.intervalMinutes} onChange={(intervalMinutes) => saveSettings({ ...settings, intervalMinutes })} options={[1, 5, 10, 15, 20, 30, 45, 60, 90, 120].map((minute) => ({ value: minute, label: minute === 1 ? t("1 minute (testing)") : minute < 60 ? `${minute} ${t("minutes")}` : `${minute / 60} ${t(minute === 60 ? "hour" : "hours")}` }))} style={{ width: "100%", marginTop: 8 }} /></div>}
          <TelegramMessageInput
            label={t("Full water reminder message")}
            ariaLabel="Full water reminder message"
            rows={8}
            maxLength={500}
            value={settings.reminderMessage}
            onChange={(reminderMessage) => setSettings({ ...settings, reminderMessage })}
            onBlur={() => saveSettings(settings)}
            placeholder={t("Write the complete message to send on Telegram")}
          />
          {settingsSaveState === "error" ? <Alert type="warning" showIcon title={t("Settings could not sync")} description={t("Water reminder settings could not be saved.")} /> : settingsSaveState === "saving" ? <Text type="secondary" aria-live="polite">{t("Saving…")}</Text> : settingsSaveState === "saved" ? <Text type="success" aria-live="polite">{t("Settings saved")}</Text> : null}
        </Space>
      </Card>
    </Space>
  );
  const eyeSettingsPanel = (
    <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }} title={t("Eye care settings")}>
      <Space orientation="vertical" size={14} style={{ display: "flex" }}>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Daily eye break goal")}</span><InputNumber min={1} max={24} value={wellnessSettings.eyeBreakGoal} suffix={t("breaks")} aria-label={t("Daily eye break goal")} onChange={(eyeBreakGoal) => typeof eyeBreakGoal === "number" && updateWellnessSettings({ eyeBreakGoal })} style={{ width: "100%" }} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Daily reset time")}</span><TimePicker value={toClockValue(wellnessSettings.eyeDailyResetAt)} format="hh:mm A" use12Hours aria-label={t("Eye care daily reset time")} onChange={(time) => time && updateWellnessSettings({ eyeDailyResetAt: time.format("HH:mm") })} style={{ maxWidth: 280, width: "100%" }} /><Text type="secondary">{t("The new tracking day starts at this time.")}</Text></label>
        <div className="flex items-center justify-between gap-4"><div><Text strong>{t("Scheduled eye reminders")}</Text><div><Text type="secondary">{t("20-20-20 eye rest routine")}</Text></div></div><Switch aria-label={t("Enable eye break reminders")} checked={wellnessSettings.eyeRemindersEnabled} onChange={(eyeRemindersEnabled) => updateWellnessSettings({ eyeRemindersEnabled })} /></div>
        {wellnessSettings.eyeRemindersEnabled && <>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Remind me every")}</span><Select<number> aria-label={t("Eye break reminder interval")} value={wellnessSettings.eyeReminderIntervalMinutes} onChange={(eyeReminderIntervalMinutes) => updateWellnessSettings({ eyeReminderIntervalMinutes })} options={[1, 20, 30, 45, 60, 90, 120].map((minutes) => ({ value: minutes, label: minutes === 1 ? t("1 minute (testing)") : `${minutes} ${t("minutes")}` }))} /></label>
          <TelegramMessageInput label={t("Full reminder message")} ariaLabel={t("Full eye break reminder message")} rows={7} value={wellnessSettings.eyeReminderMessage} onChange={(eyeReminderMessage) => updateWellnessSettings({ eyeReminderMessage })} placeholder={t("Write the complete eye reminder")} />
          <Text type="secondary">{t("Telegram reminders use the destination and delivery switch set in Telegram settings.")}</Text>
        </>}
      </Space>
    </Card>
  );
  const movementSettingsPanel = (
    <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }} title={t("Movement settings")}>
      <Space orientation="vertical" size={14} style={{ display: "flex" }}>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Daily movement goal")}</span><InputNumber min={5} max={300} step={5} value={wellnessSettings.movementGoalMinutes} suffix={t("min")} aria-label={t("Daily movement goal")} onChange={(movementGoalMinutes) => typeof movementGoalMinutes === "number" && updateWellnessSettings({ movementGoalMinutes })} style={{ width: "100%" }} /></label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Quick add amount")}</span><InputNumber min={1} max={120} value={wellnessSettings.movementQuickAddMinutes} suffix={t("min")} aria-label={t("Quick add amount")} onChange={(movementQuickAddMinutes) => typeof movementQuickAddMinutes === "number" && updateWellnessSettings({ movementQuickAddMinutes })} style={{ width: "100%" }} /></label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Large add amount")}</span><InputNumber min={1} max={120} value={wellnessSettings.movementLargeAddMinutes} suffix={t("min")} aria-label={t("Large add amount")} onChange={(movementLargeAddMinutes) => typeof movementLargeAddMinutes === "number" && updateWellnessSettings({ movementLargeAddMinutes })} style={{ width: "100%" }} /></label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Undo amount")}</span><InputNumber min={1} max={120} value={wellnessSettings.movementUndoMinutes} suffix={t("min")} aria-label={t("Undo amount")} onChange={(movementUndoMinutes) => typeof movementUndoMinutes === "number" && updateWellnessSettings({ movementUndoMinutes })} style={{ width: "100%" }} /></label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Daily reset time")}</span><TimePicker value={toClockValue(wellnessSettings.movementDailyResetAt)} format="hh:mm A" use12Hours aria-label={t("Movement daily reset time")} onChange={(time) => time && updateWellnessSettings({ movementDailyResetAt: time.format("HH:mm") })} style={{ maxWidth: 280, width: "100%" }} /><Text type="secondary">{t("The new tracking day starts at this time.")}</Text></label>
        <div className="flex items-center justify-between gap-4"><div><Text strong>{t("Scheduled movement reminders")}</Text><div><Text type="secondary">{t("A prompt to stand, stretch, or walk")}</Text></div></div><Switch aria-label={t("Enable movement reminders")} checked={wellnessSettings.movementRemindersEnabled} onChange={(movementRemindersEnabled) => updateWellnessSettings({ movementRemindersEnabled })} /></div>
        {wellnessSettings.movementRemindersEnabled && <>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Remind me every")}</span><Select<number> aria-label={t("Movement reminder interval")} value={wellnessSettings.movementReminderIntervalMinutes} onChange={(movementReminderIntervalMinutes) => updateWellnessSettings({ movementReminderIntervalMinutes })} options={[1, 30, 45, 60, 90, 120, 180].map((minutes) => ({ value: minutes, label: minutes === 1 ? t("1 minute (testing)") : `${minutes} ${t("minutes")}` }))} /></label>
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-linear-to-br from-slate-50 via-white to-sky-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <Text strong className="block text-base">{t("Movement prompts")}</Text>
              <Text type="secondary">{t("Pick what you’d like to do during a break.")}</Text>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Tag color={selectedMovementActions.length ? "blue" : "default"} className="m-0 rounded-full px-3 py-1.5">
                {selectedMovementActions.length} of {movementActions.length} selected
              </Tag>
              <Button type={randomizeAllMovementActions ? "primary" : "default"} shape="round" icon={<Shuffle size={16} />} onClick={() => updateWellnessSettings({ movementReminderMessage: RANDOM_MOVEMENT_REMINDER })}>{t("Randomize all")}</Button>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Shuffle size={15} aria-hidden="true" />
            <span>{t(selectedMovementActions.length > 1 ? "A selected action will be chosen randomly each time." : "Select one action to repeat, or choose several for variety.")}</span>
          </div>
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2" aria-label={t("Movement reminder actions")}>
            {movementActions.map((action, index) => {
              const selected = selectedMovementActions.includes(index);
              return (
                <div key={index} className={`group relative h-fit self-start rounded-2xl border p-3.5 transition-all duration-200 sm:p-4 ${selected ? "border-sky-300 bg-gradient-to-br from-sky-50 to-white ring-1 ring-sky-100" : "border-slate-200/80 bg-white hover:-translate-y-0.5 hover:border-slate-300"}`}>
                  <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
                    {selected && <Button htmlType="button" type="text" size="small" icon={<Pencil size={15} />} aria-label={`Edit ${action.title}`} title={`Edit ${action.title}`} onClick={() => setEditingMovementActionIndex((current) => current === index ? null : index)} />}
                    <Button htmlType="button" type="text" danger size="small" icon={<Trash2 size={15} />} aria-label={`Remove ${action.title}`} title={`Remove ${action.title}`} onClick={() => removeMovementAction(index)} disabled={movementActions.length <= 1} />
                  </div>
                  <button type="button" aria-pressed={selected} className="flex w-full items-start gap-3 rounded-xl pr-16 text-left outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2" onClick={() => {
                    const nextIndices = !selected
                      ? [...new Set([...selectedMovementActions, index])].sort((a, b) => a - b)
                      : selectedMovementActions.filter((selectedIndex) => selectedIndex !== index);
                    if (selected && editingMovementActionIndex === index) setEditingMovementActionIndex(null);
                    updateWellnessSettings({ movementReminderMessage: nextIndices.length
                      ? `${SELECTED_MOVEMENT_REMINDERS_PREFIX}${JSON.stringify(nextIndices)}`
                      : "" });
                  }}>
                    <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${selected ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white text-transparent group-hover:border-slate-400"}`}>
                      <Check size={12} strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-6 text-slate-800">{action.title || "Untitled action"}</span>
                      <span className="mt-1 block text-sm leading-6 text-slate-600">{action.description}</span>
                    </span>
                  </button>
                  {selected && editingMovementActionIndex === index && <div className="mt-3 space-y-3 border-t border-slate-200/80 pt-3">
                    <label className="mt-3 flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Action title")}</span><Input value={action.title} maxLength={100} onChange={(event) => {
                      const movementReminderActions = [...movementActions];
                      movementReminderActions[index] = {
                        ...action,
                        title: event.target.value,
                        message: buildMovementReminderMessage(event.target.value, action.description),
                      };
                      updateWellnessSettings({ movementReminderActions });
                    }} /></label>
                    <label className="mt-3 flex flex-col gap-1.5 text-sm font-medium text-slate-700"><span>{t("Description")}</span><Input.TextArea value={action.description} maxLength={300} rows={2} onChange={(event) => {
                      const movementReminderActions = [...movementActions];
                      movementReminderActions[index] = {
                        ...action,
                        description: event.target.value,
                        message: buildMovementReminderMessage(action.title, event.target.value),
                      };
                      updateWellnessSettings({ movementReminderActions });
                    }} /></label>
                    <div className="mt-3 rounded-xl border border-sky-100 bg-sky-50/70 p-3">
                      <Text type="secondary" className="mb-1 block">{t("Telegram preview")}</Text>
                      <div className="whitespace-pre-wrap text-sm leading-6 text-slate-700" aria-label={`Telegram message preview for ${action.title}`}>
                        {buildMovementReminderMessage(action.title, action.description)}
                      </div>
                    </div>
                  </div>}
                </div>
              );
            })}
          </div>
          <Button htmlType="button" type="dashed" block icon={<Plus size={16} />} onClick={addMovementAction} disabled={movementActions.length >= 20}>{t("Add movement action")}</Button>
          {selectedMovementActions.length === 0 && <TelegramMessageInput label={t("Custom reminder message")} ariaLabel={t("Custom movement reminder message")} value={wellnessSettings.movementReminderMessage} onChange={(movementReminderMessage) => updateWellnessSettings({ movementReminderMessage })} />}
          <Text type="secondary">{t("Telegram reminders use the destination and delivery switch set in Telegram settings.")}</Text>
        </>}
      </Space>
    </Card>
  );
  const tabPanels: Record<TrackingTab, React.ReactNode> = {
    water: (
      <Space orientation="vertical" size={16} className="w-full min-w-0" style={{ display: "flex" }}>
        <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }}>
          <Space orientation="vertical" size={16} style={{ display: "flex" }}>
            <div className="flex items-start justify-between gap-4">
              <div>
              <Statistic title={t("Today's water")} value={amount} suffix="ml" styles={{ content: { fontSize: 36, fontWeight: 700, color: "#0f172a" } }} />
              <Text type="secondary">{t("of")} {settings.goalMl.toLocaleString()} {t("ml daily goal")}</Text>
              </div>
              <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600"><Droplets size={26} aria-hidden="true" /></span>
            </div>
            <div>
              <Progress percent={progress} showInfo={false} strokeColor="#0ea5e9" railColor="#e2e8f0" aria-label={t("Daily water goal")} />
              <Text type="secondary">{progress}%{t(" of your daily goal")}</Text>
            </div>
            <Space wrap size={10}>
              <Button type="primary" icon={<Plus size={16} />} onClick={() => addWater(settings.servingMl)}>{t("Add ")}{settings.servingMl} ml</Button>
              <Button icon={<Minus size={16} />} disabled={amount === 0} aria-label={t("Remove one serving")} onClick={() => addWater(-settings.servingMl)} />
              {progress >= 100 && <Tag color="success" icon={<Check size={13} />}>{t("Goal reached")}</Tag>}
            </Space>
          </Space>
        </Card>
        {waterSettingsPanel}
      </Space>
    ),
    eyes: (
      <Space orientation="vertical" size={16} className="w-full min-w-0" style={{ display: "flex" }}>
        <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }}>
          <Space orientation="vertical" size={16} style={{ display: "flex" }}>
            <div>
              <Statistic title={t("Eye breaks today")} value={wellnessProgress.eyeBreaks} suffix={`/ ${wellnessSettings.eyeBreakGoal}`} styles={{ content: { fontSize: 34, fontWeight: 700, color: "#0f172a" } }} />
              <Text type="secondary">{t("Try the 20-20-20 routine: every 20 minutes, look about 20 feet away for 20 seconds.")}</Text>
            </div>
            <Progress percent={Math.min(100, Math.round(wellnessProgress.eyeBreaks / wellnessSettings.eyeBreakGoal * 100))} showInfo={false} strokeColor="#8b5cf6" railColor="#ede9fe" aria-label={t("Eye break goal")} />
            <Space wrap>
              <Button type="primary" icon={<Eye size={16} />} onClick={() => updateWellnessProgress({ eyeBreaks: wellnessProgress.eyeBreaks + 1 })}>{t("Log an eye break")}</Button>
              <Button disabled={wellnessProgress.eyeBreaks === 0} onClick={() => updateWellnessProgress({ eyeBreaks: Math.max(0, wellnessProgress.eyeBreaks - 1) })}>{t("Undo")}</Button>
            </Space>
          </Space>
        </Card>
        {eyeSettingsPanel}
      </Space>
    ),
    body: (
      <Space orientation="vertical" size={16} className="w-full min-w-0" style={{ display: "flex" }}>
        <Card variant="borderless" className="w-full min-w-0 !shadow-none" style={{ borderRadius: 20 }}>
          <Space orientation="vertical" size={16} style={{ display: "flex" }}>
            <div>
              <Statistic title={t("Movement today")} value={wellnessProgress.movementMinutes} suffix={`/ ${wellnessSettings.movementGoalMinutes} ${t("min")}`} styles={{ content: { fontSize: 34, fontWeight: 700, color: "#0f172a" } }} />
              <Text type="secondary">{t("Track a walk, stretch, or any time you get up and move.")}</Text>
            </div>
            <Progress percent={Math.min(100, Math.round(wellnessProgress.movementMinutes / wellnessSettings.movementGoalMinutes * 100))} showInfo={false} strokeColor="#10b981" railColor="#d1fae5" aria-label={t("Movement goal")} />
            <Space wrap>
              <Button type="primary" icon={<Plus size={16} />} onClick={() => updateWellnessProgress({ movementMinutes: wellnessProgress.movementMinutes + wellnessSettings.movementQuickAddMinutes })}>{t("Add") + ` ${wellnessSettings.movementQuickAddMinutes} ${t("min")}`}</Button>
              <Button onClick={() => updateWellnessProgress({ movementMinutes: wellnessProgress.movementMinutes + wellnessSettings.movementLargeAddMinutes })}>{t("Add") + ` ${wellnessSettings.movementLargeAddMinutes} ${t("min")}`}</Button>
              <Button disabled={wellnessProgress.movementMinutes === 0} onClick={() => updateWellnessProgress({ movementMinutes: Math.max(0, wellnessProgress.movementMinutes - wellnessSettings.movementUndoMinutes) })}>{t("Undo") + ` ${wellnessSettings.movementUndoMinutes}`}</Button>
            </Space>
          </Space>
        </Card>
        {movementSettingsPanel}
      </Space>
    ),
    other: <CustomSchedulesPanel />,
  };
  const tabItems = [
    { key: "water" as const, label: "Water", icon: Droplets },
    { key: "eyes" as const, label: "Eye care", icon: Eye },
    { key: "body" as const, label: "Movement", icon: PersonStanding },
    { key: "other" as const, label: "Other Schedule", icon: CalendarDays },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <Text type="secondary" style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase" }}>{t("Daily Tracking")}</Text>
          <Title level={2} style={{ margin: "4px 0 0" }}>{t("Daily wellbeing")}</Title>
          <Text type="secondary">{t("Track hydration, eye breaks, movement, and your own routines.")}</Text>
        </div>

        <Tabs
          type="card"
          activeKey={activeTab}
          tabBarGutter={4}
          onChange={(key) => {
            if (key !== "water" && key !== "eyes" && key !== "body" && key !== "other") return;
            setActiveTab(key);
            localStorage.setItem(TRACKING_TAB_KEY, key);
          }}
          items={tabItems.map(({ key, label, icon: Icon }) => ({
            key,
            label: <span className="flex items-center gap-2"><Icon size={16} aria-hidden="true" />{t(label)}</span>,
            children: tabPanels[key],
          }))}
        />
      </div>
    </main>
  );
}
