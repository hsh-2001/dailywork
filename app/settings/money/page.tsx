"use client";

import SpendingBudgetSettingsClient from "@/app/settings/money/SpendingBudgetSettingsClient";

export default function MoneySettingsPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <section className="overflow-hidden rounded-xl bg-white shadow-sm shadow-slate-900/[0.04]">
          <SpendingBudgetSettingsClient />
        </section>
      </div>
    </main>
  );
}
