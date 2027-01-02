"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Calculator, CircleDollarSign, Send } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

const icons = {
  calculator: Calculator,
  salary: CircleDollarSign,
  telegram: Send,
} as const;

type SettingsSubpageLayoutProps = {
  title: string;
  description: string;
  sectionTitle: string;
  sectionDescription?: string;
  icon: keyof typeof icons;
  children: ReactNode;
};

export default function SettingsSubpageLayout({
  title,
  description,
  sectionTitle,
  sectionDescription,
  icon,
  children,
}: SettingsSubpageLayoutProps) {
  const { t } = useLanguage();
  const Icon = icons[icon];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft size={14} aria-hidden="true" /> {t("Settings")}
        </Link>
        <div className="mt-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            {t("Your workspace")}
          </p>
          <h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">
            {t(title)}
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500 sm:text-sm">
            {t(description)}
          </p>
        </div>

        <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Icon size={16} className="text-slate-500" aria-hidden="true" />
              {t(sectionTitle)}
            </div>
            {sectionDescription && (
              <p className="mt-0.5 text-xs text-slate-500">{t(sectionDescription)}</p>
            )}
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}
