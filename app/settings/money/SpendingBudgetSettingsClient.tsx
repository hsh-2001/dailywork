"use client";

import { useState } from "react";
import { Alert, App, Button, InputNumber } from "antd";
import { useMoneySettings, useSaveMoneySettings } from "@/hooks/money-settings.hook";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function SpendingBudgetSettingsClient() {
  const { t } = useLanguage();
  const settingsQuery = useMoneySettings();

  if (settingsQuery.isLoading) {
    return <p className="px-4 py-6 text-sm text-slate-500 sm:px-5">{t("Loading money settings…")}</p>;
  }
  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <div className="p-4 sm:p-5">
        <Alert
          type="error"
          showIcon
          message={t("Unable to load money settings.")}
          action={<Button size="small" onClick={() => settingsQuery.refetch()}>{t("Try again")}</Button>}
        />
      </div>
    );
  }

  return <SpendingBudgetForm monthlyBudgetCents={settingsQuery.data.data.monthlyBudgetCents} />;
}

function SpendingBudgetForm({ monthlyBudgetCents }: { monthlyBudgetCents: number }) {
  const { t } = useLanguage();
  const { notification } = App.useApp();
  const saveSettings = useSaveMoneySettings();
  const [budget, setBudget] = useState(monthlyBudgetCents / 100);

  const saveBudget = () => {
    if (!Number.isFinite(budget) || budget < 0) {
      notification.error({ title: t("Enter a valid monthly budget.") });
      return;
    }
    saveSettings.mutate(
      { currency: "USD", monthlyBudgetCents: Math.round(budget * 100) },
      {
        onSuccess: () => notification.success({ title: t("Monthly spending budget saved.") }),
        onError: () => notification.error({ title: t("Unable to save monthly spending budget.") }),
      },
    );
  };

  return (
    <div className="space-y-5 px-4 py-4 sm:px-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">{t("Monthly spending budget")}</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {t("This budget is used for the monthly spending summary and category progress.")}
        </p>
      </div>
      <label className="block space-y-1.5 sm:max-w-md">
        <span className="text-sm font-medium text-slate-700">{t("Monthly budget (USD)")}</span>
        <InputNumber
          aria-label={t("Monthly budget (USD)")}
          min={0}
          max={10_000_000}
          precision={2}
          step={100}
          prefix="$"
          value={budget}
          onChange={(value) => setBudget(value ?? 0)}
          className="w-full!"
        />
      </label>
      <Button
        type="primary"
        onClick={saveBudget}
        loading={saveSettings.isPending}
        disabled={saveSettings.isPending}
      >
        {t("Save budget")}
      </Button>
    </div>
  );
}
