"use client";

import { fetchWithAuthGuard } from "@/modules/auth/client/clear-session-and-redirect";

import { useEffect, useState } from "react";
import { App, Button, Input, Switch, TimePicker } from "antd";
import { APP_TZ } from "@/utils/datetime";
import dayjs from "dayjs";
import { translateNotificationMessage, useLanguage } from "@/i18n/LanguageProvider";

type WaterSettings = {
  enabled: boolean;
  telegramEnabled: boolean;
  telegramChatId: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  timeZone: string;
  intervalMinutes: number;
  goalMl: number;
  servingMl: number;
};

const defaults: WaterSettings = {
  enabled: false,
  telegramEnabled: false,
  telegramChatId: "",
  quietHoursEnabled: true,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  timeZone: APP_TZ,
  intervalMinutes: 60,
  goalMl: 2000,
  servingMl: 250,
};

export default function TelegramSettingsClient() {
  const { t } = useLanguage();
  const { notification } = App.useApp();
  const [settings, setSettings] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void fetchWithAuthGuard("/api/v1/water-settings")
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(result?.message ?? "Unable to load Telegram settings.");
        }
        if (!result.data?.settings) throw new Error("Telegram settings were not returned.");
        setSettings({ ...defaults, ...result.data.settings, telegramChatId: result.data.settings.telegramChatId ?? "", timeZone: APP_TZ });
        setSaved(Boolean(result.data.settings.telegramChatId) && result.data.settings.timeZone === APP_TZ);
      })
      .catch((cause: unknown) => {
        const errorText = cause instanceof Error ? cause.message : "Unable to load Telegram settings.";
        const hint = errorText === "Unable to load water reminder settings"
          ? "Apply the Telegram destination database migration and reload."
          : "";
        notification.error({
          title: translateNotificationMessage(errorText, t),
          description: hint ? t(hint) : undefined,
          placement: "topRight",
        });
      })
      .finally(() => setLoading(false));
  }, [notification, t]);

  const save = async () => {
    if (settings.quietHoursEnabled && settings.quietHoursStart === settings.quietHoursEnd) {
      notification.error({ title: t("Choose different start and end times for quiet hours."), placement: "topRight" });
      return;
    }
    setSaving(true);
    setSaved(false);
    try {
      const response = await fetchWithAuthGuard("/api/v1/water-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message ?? "Unable to save Telegram settings.");
      }
      setSaved(true);
      notification.success({ title: t("Telegram settings saved."), placement: "topRight" });
    } catch (cause) {
      const errorText = cause instanceof Error ? cause.message : "Unable to save Telegram settings.";
      const hint = errorText === "Unable to save water reminder settings"
        ? "Apply the Telegram destination database migration and try again."
        : "";
      notification.error({
        title: translateNotificationMessage(errorText, t),
        description: hint ? t(hint) : undefined,
        placement: "topRight",
      });
    } finally {
      setSaving(false);
    }
  };

  const sendTestMessage = async () => {
    setTesting(true);
    try {
      const response = await fetchWithAuthGuard("/api/v1/telegram-settings/test", { method: "POST" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message ?? "Unable to send the Telegram test message.");
      notification.success({
        title: t("Test message delivered to your Telegram group."),
        placement: "topRight",
      });
    } catch (cause) {
      notification.error({
        title: translateNotificationMessage(cause instanceof Error ? cause.message : "Unable to send the Telegram test message.", t),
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
          {t("Public group ID or username")}
        </label>
        <Input
          id="telegram-group-id"
          aria-label={t("Telegram public group ID or username")}
          value={settings.telegramChatId}
          maxLength={255}
          disabled={loading || saving}
          onChange={(event) => {
            setSettings((current) => ({ ...current, telegramChatId: event.target.value }));
            setSaved(false);
          }}
          placeholder={t("@yourgroup or -1001234567890")}
        />
        <p className="text-xs text-slate-500">
          {t("This destination is used for OT Record notifications, water reminders, eye-break reminders, movement reminders, and logged drinks. Add the bot to the group and allow it to send messages. Leave blank to use the app’s default Telegram destination, if configured.")}
        </p>
      </div>

      <section className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-label={t("Telegram delivery settings")}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{t("Telegram delivery")}</h2>
          <p className="mt-1 text-xs text-slate-500">{t("Choose which notifications the app sends to your Telegram group.")}</p>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <label htmlFor="telegram-delivery-switch" className="text-sm font-medium text-slate-800">{t("Send notifications to Telegram")}</label>
            <p className="mt-0.5 text-xs text-slate-500">{t("OT Records, drink logs, and scheduled reminders.")}</p>
          </div>
          <Switch
            id="telegram-delivery-switch"
            checked={settings.telegramEnabled}
            disabled={loading || saving}
            onChange={(telegramEnabled) => {
              setSettings((current) => ({ ...current, telegramEnabled }));
              setSaved(false);
            }}
          />
        </div>
      </section>

      <section className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-label={t("Notification quiet hours")}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{t("Quiet hours")}</h2>
          <p className="mt-1 text-xs text-slate-500">{t("Scheduled water, eye care, and movement reminders wait until quiet hours end. Times match OT records ({timezone}).").replace("{timezone}", APP_TZ)}</p>
        </div>
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="quiet-hours-switch" className="text-sm font-medium text-slate-800">{t("Pause scheduled reminders overnight")}</label>
          <Switch id="quiet-hours-switch" checked={settings.quietHoursEnabled} disabled={loading || saving} onChange={(quietHoursEnabled) => { setSettings((current) => ({ ...current, quietHoursEnabled })); setSaved(false); }} />
        </div>
        {settings.quietHoursEnabled && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium text-slate-700">{t("From")}<TimePicker format="hh:mm A" use12Hours allowClear={false} value={dayjs(`2000-01-01T${settings.quietHoursStart}`)} disabled={loading || saving} onChange={(time) => { if (time) { setSettings((current) => ({ ...current, quietHoursStart: time.format("HH:mm") })); setSaved(false); } }} className="w-full" /></label>
          <label className="space-y-1 text-sm font-medium text-slate-700">{t("Until")}<TimePicker format="hh:mm A" use12Hours allowClear={false} value={dayjs(`2000-01-01T${settings.quietHoursEnd}`)} disabled={loading || saving} onChange={(time) => { if (time) { setSettings((current) => ({ ...current, quietHoursEnd: time.format("HH:mm") })); setSaved(false); } }} className="w-full" /></label>
        </div>}
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="primary" loading={saving} disabled={loading || testing} onClick={() => void save()}>
          {t("Save settings")}
        </Button>
        <Button loading={testing} disabled={loading || saving || !saved || !settings.telegramChatId.trim()} onClick={() => void sendTestMessage()}>
          {t("Send test message")}
        </Button>
      </div>
    </div>
  );
}
