"use client";

import { useLanguage } from "@/i18n/LanguageProvider";
import SpendingBudgetSettingsClient from "@/app/settings/money/SpendingBudgetSettingsClient";

export default function MoneySettingsPage() {
  const { t } = useLanguage();
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t("Your workspace")}</p>
        <h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">{t("Money settings")}</h1>
        <p className="mt-0.5 max-w-2xl text-xs text-slate-500 sm:text-sm">
          {t("Manage categories and budgets for your Tracking Spending dashboard.")}
        </p>
        <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <SpendingBudgetSettingsClient />
        </section>
      </div>
    </main>
  );
}
