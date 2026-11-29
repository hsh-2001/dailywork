"use client";

import { useEffect, useState } from "react";
import { App, Button, Input } from "antd";

type WaterSettings = {
  enabled: boolean;
  telegramEnabled: boolean;
  telegramChatId: string;
  intervalMinutes: number;
  goalMl: number;
  servingMl: number;
  reminderMessage: string;
};

const defaults: WaterSettings = {
  enabled: false,
  telegramEnabled: false,
  telegramChatId: "",
  intervalMinutes: 60,
  goalMl: 2000,
  servingMl: 250,
  reminderMessage: "A quick reminder to pause and drink some water.",
};

export default function TelegramSettingsClient() {
  const { notification } = App.useApp();
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void fetch("/api/v1/water-settings")
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.message ?? "Unable to load Telegram settings.");
        }
        if (!result.data?.settings) throw new Error("Telegram settings were not returned.");
        setSettings({ ...defaults, ...result.data.settings, telegramChatId: result.data.settings.telegramChatId ?? "" });
        setSaved(Boolean(result.data.settings.telegramChatId));
      })
      .catch((cause: unknown) => {
        const errorText = cause instanceof Error ? cause.message : "Unable to load Telegram settings.";
        const hint = errorText === "Unable to load water reminder settings"
          ? " Apply the Telegram destination database migration and reload."
          : "";
        notification.error({
          title: errorText,
          description: hint || undefined,
          placement: "topRight",
        });
      })
      .finally(() => setLoading(false));
  }, [notification]);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const response = await fetch("/api/v1/water-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message ?? "Unable to save Telegram settings.");
      }
      setSaved(true);
      notification.success({ title: "Telegram destination saved.", placement: "topRight" });
    } catch (cause) {
      const errorText = cause instanceof Error ? cause.message : "Unable to save Telegram settings.";
      const hint = errorText === "Unable to save water reminder settings"
        ? " Apply the Telegram destination database migration and try again."
        : "";
      notification.error({
        title: errorText,
        description: hint || undefined,
        placement: "topRight",
      });
    } finally {
      setSaving(false);
    }
  };

  const sendTestMessage = async () => {
    setTesting(true);
    try {
      const response = await fetch("/api/v1/telegram-settings/test", { method: "POST" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message ?? "Unable to send the Telegram test message.");
      notification.success({
        title: "Test message delivered to your Telegram group.",
        placement: "topRight",
      });
    } catch (cause) {
      notification.error({
        title: cause instanceof Error ? cause.message : "Unable to send the Telegram test message.",
        placement: "topRight",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4 px-4 py-4 sm:px-5">
      <div className="max-w-xl space-y-2">
        <label htmlFor="telegram-group-id" className="block text-sm font-medium text-slate-700">
          Public group ID or username
        </label>
        <Input
          id="telegram-group-id"
          aria-label="Telegram public group ID or username"
          value={settings.telegramChatId}
          maxLength={255}
          disabled={loading || saving}
          onChange={(event) => {
            setSettings((current) => ({ ...current, telegramChatId: event.target.value }));
            setSaved(false);
          }}
          placeholder="@yourgroup or -1001234567890"
        />
        <p className="text-xs text-slate-500">
          This destination is used for work log notifications, water reminders, eye-break reminders, movement reminders, and logged drinks. Add the bot to the group and allow it to send messages. Leave blank to use the app’s default Telegram destination, if configured.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="primary" loading={saving} disabled={loading || testing} onClick={() => void save()}>
          Save destination
        </Button>
        <Button loading={testing} disabled={loading || saving || !saved || !settings.telegramChatId.trim()} onClick={() => void sendTestMessage()}>
          Send test message
        </Button>
      </div>
    </div>
  );
}
