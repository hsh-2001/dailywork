"use client";

import Link from "next/link";
import { Select } from "antd";
import AuthControls from "@/components/AuthControls";
import { useAuthSession } from "@/hooks/auth-session.hook";
import { FONT_FAMILIES, useFontFamily, type FontFamily } from "@/i18n/FontProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  ArrowRight,
  Calculator,
  CircleDollarSign,
  FolderKanban,
  Settings2,
  Send,
  Type,
  UserRound,
  UsersRound,
  WalletCards,
} from "lucide-react";

export default function SettingsPage() {
  const { t } = useLanguage();
  const session = useAuthSession();
  const isUseBonus = session.data?.isUseBonus === true;
  const { fontFamily, setFontFamily } = useFontFamily();
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t("Your workspace")}</p>
        <h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">
          {t("Settings")}
        </h1>
        <p className="mt-0.5 max-w-2xl text-xs text-slate-500 sm:text-sm">
          {t("Manage your preferences and account options in Your Daily.")}
        </p>

        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Type size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Font family")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">{t("Choose a font for the app.")}</span>
              </span>
            </div>
            <div className="w-full sm:max-w-xs">
              <Select<FontFamily>
                aria-label={t("Font family")}
                value={fontFamily}
                onChange={(value) => setFontFamily(value)}
                options={FONT_FAMILIES.map(({ value, label }) => ({ value, label }))}
                size="large"
                style={{ width: "100%" }}
              />
            </div>
          </div>
        </section>

        <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <Link
            href="/settings/profile"
            className="group flex min-h-14 items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <UserRound size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Profile")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Update your name and account details.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
        </section>

        <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Settings2 size={16} className="text-slate-500" aria-hidden="true" />
              {t("Workspace")}
            </div>
          </div>
          <Link
            href="/settings/money"
            className="group flex min-h-14 items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <WalletCards size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Spending categories")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Manage spending categories and budgets.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
          <Link
            href="/settings/telegram"
            className="group flex min-h-14 items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Send size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Telegram")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Choose where OT Record notifications and health reminders are sent.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
          {isUseBonus && <Link
            href="/settings/salary"
            className="group flex min-h-14 items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <CircleDollarSign size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Salary & tax")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Set default salary and overtime tax for OT budget estimates.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>}
          {isUseBonus && <Link
            href="/settings/bonus-calculation"
            className="group flex min-h-14 items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Calculator size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("OT budget calculation")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Set workdays, hours, weekday, holiday, and special-day rates.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>}
          {isUseBonus && <Link
            href="/projects"
            className="group flex min-h-14 items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <FolderKanban size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Projects")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Create and update the projects available in OT Records.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>}
        </section>
        {session.data?.role === "ADMIN" && (
          <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <Link
              href="/settings/users"
              className="group flex min-h-14 items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
            >
              <span className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <UsersRound size={18} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-slate-800">{t("User management")}</span>
                  <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                    {t("Manage account status, display names, and access to workspace tools.")}
                  </span>
                </span>
              </span>
              <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
            </Link>
          </section>
        )}
        <section className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5">
          <AuthControls variant="settings" />
        </section>
      </div>
    </main>
  );
}
