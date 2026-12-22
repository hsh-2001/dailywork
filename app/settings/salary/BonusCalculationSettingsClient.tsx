"use client";

import { useState } from "react";
import { Alert, App, Button, InputNumber, Space } from "antd";
import { Save } from "lucide-react";
import {
  useBonusCalculationSettings,
  useSaveBonusCalculationSettings,
} from "@/hooks/bonus-calculation-settings.hook";
import type { BonusCalculationSettings } from "@/shares/dtos/bonus-calculation-settings/bonusCalculationSettings";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function BonusCalculationSettingsClient() {
  const { t } = useLanguage();
  const settingsQuery = useBonusCalculationSettings();

  if (settingsQuery.isLoading) {
    return (
      <p className="px-4 py-6 text-sm text-slate-500 sm:px-5">
        {t("Loading calculation settings…")}
      </p>
    );
  }

  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <div className="p-4 sm:p-5">
        <Alert
          type="error"
          showIcon
          message={
            settingsQuery.isError
              ? t("Unable to load calculation settings.")
              : t("Calculation settings were not returned.")
          }
          action={
            <Button size="small" onClick={() => settingsQuery.refetch()}>
              {t("Try again")}
            </Button>
          }
        />
      </div>
    );
  }

  return <SettingsForm settings={settingsQuery.data.data} />;
}

function SettingsForm({ settings }: { settings: BonusCalculationSettings }) {
  const { t } = useLanguage();
  const { notification } = App.useApp();
  const saveSettings = useSaveBonusCalculationSettings();
  const [workingDaysPerMonth, setWorkingDaysPerMonth] = useState(settings.workingDaysPerMonth);
  const [hoursPerWorkday, setHoursPerWorkday] = useState(settings.hoursPerWorkday);
  const [weekdayMultiplier, setWeekdayMultiplier] = useState(settings.weekdayMultiplier);
  const [normalHolidayMultiplier, setNormalHolidayMultiplier] = useState(settings.normalHolidayMultiplier);
  const [weekendMultiplier, setWeekendMultiplier] = useState(settings.weekendMultiplier);
  const [specialDayMultiplier, setSpecialDayMultiplier] = useState(settings.specialDayMultiplier);

  const handleSave = () => {
    saveSettings.mutate({
      workingDaysPerMonth,
      hoursPerWorkday,
      weekdayMultiplier,
      normalHolidayMultiplier,
      weekendMultiplier,
      specialDayMultiplier,
      khrPerUsd: settings.khrPerUsd,
    }, {
      onSuccess: () => notification.success({ title: t("Bonus calculation settings saved.") }),
      onError: () => notification.error({ title: t("Unable to save bonus calculation settings.") }),
    });
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">{t("Work schedule")}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{t("These defaults are used to estimate your base hourly rate.")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label={t("Workdays per month")}
            ariaLabel={t("Default workdays per month")}
            value={workingDaysPerMonth}
            onChange={setWorkingDaysPerMonth}
            min={1}
            max={31}
            precision={0}
            unit={t("days")}
          />
          <NumberField
            label={t("Hours per workday")}
            ariaLabel={t("Default hours per workday")}
            value={hoursPerWorkday}
            onChange={setHoursPerWorkday}
            min={1}
            max={24}
            step={0.5}
            precision={2}
            unit={t("hrs")}
          />
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">{t("Overtime multipliers")}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">{t("Choose the pay multiplier for each workday type.")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <MultiplierField
            label="Weekday"
            description="Regular weekdays"
            value={weekdayMultiplier}
            onChange={setWeekdayMultiplier}
          />
          <MultiplierField
            label="Normal holiday"
            description="Remarks containing normal holiday"
            value={normalHolidayMultiplier}
            onChange={setNormalHolidayMultiplier}
          />
          <MultiplierField
            label="Weekend"
            description="Saturday and Sunday"
            value={weekendMultiplier}
            onChange={setWeekendMultiplier}
          />
          <MultiplierField
            label="Special day"
            description="Overrides the normal holiday rate"
            value={specialDayMultiplier}
            onChange={setSpecialDayMultiplier}
          />
        </div>
        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600">
          {t("Add “normal holiday” or “special day” to a work log remark to apply its rate.")}
          {" "}{t("Special day takes priority if both phrases are present.")}
        </p>
      </section>

      <div className="flex justify-end border-t border-slate-100 pt-4">
        <Button
          type="primary"
          size="large"
          icon={<Save size={16} aria-hidden="true" />}
          onClick={handleSave}
          loading={saveSettings.isPending}
          disabled={saveSettings.isPending}
        >
          {t("Save defaults")}
        </Button>
      </div>
    </div>
  );
}

function NumberField({
  label,
  ariaLabel,
  value,
  onChange,
  min,
  max,
  precision,
  unit,
  step,
}: {
  label: string;
  ariaLabel: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  precision: number;
  unit: string;
  step?: number;
}) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <Space.Compact block>
        <InputNumber
          aria-label={ariaLabel}
          min={min}
          max={max}
          step={step}
          precision={precision}
          value={value}
          onChange={(next) => onChange(next ?? min)}
          className="min-w-0 flex-1"
          size="large"
        />
        <span className="flex min-w-14 items-center justify-center rounded-r-lg border border-l-0 border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
          {unit}
        </span>
      </Space.Compact>
    </label>
  );
}

function MultiplierField({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <label className="block min-w-0 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
      <span className="block text-sm font-medium text-slate-700">{t(label)}</span>
      <span className="mt-0.5 block min-h-8 text-xs leading-4 text-slate-500">{t(description)}</span>
      <Space.Compact block className="mt-2">
        <InputNumber
          aria-label={t(`Default ${label.toLowerCase()} multiplier`)}
          min={0}
          max={10}
          step={0.25}
          precision={2}
          value={value}
          onChange={(next) => onChange(next ?? 0)}
          className="min-w-0 flex-1 bg-white"
          size="large"
        />
        <span className="flex min-w-12 items-center justify-center rounded-r-lg border border-l-0 border-slate-200 bg-white px-3 text-sm text-slate-500">
          ×
        </span>
      </Space.Compact>
    </label>
  );
}
