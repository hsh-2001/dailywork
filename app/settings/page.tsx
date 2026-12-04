"use client";

import Link from "next/link";
import AuthControls from "@/components/AuthControls";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  ArrowRight,
  Calculator,
  CircleDollarSign,
  FolderKanban,
  Settings2,
  Send,
  UserRound,
} from "lucide-react";

export default function SettingsPage() {
  const { t } = useLanguage();
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t("Your workspace")}</p>
        <h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">
          {t("Settings")}
        </h1>
        <p className="mt-0.5 max-w-2xl text-xs text-slate-500 sm:text-sm">
          {t("Manage your Daily Work preferences and account options.")}
        </p>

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
                  {t("Choose where work logs and health reminders are sent.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
          <Link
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
                  {t("Set default salary and overtime tax for bonus estimates.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
          <Link
            href="/settings/bonus-calculation"
            className="group flex min-h-14 items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:px-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Calculator size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-800">{t("Bonus calculation")}</span>
                <span className="mt-0.5 block text-xs text-slate-500 sm:text-sm">
                  {t("Set workdays, hours, weekday, holiday, and special-day rates.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
          <Link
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
                  {t("Create and update the projects available in work logs.")}
                </span>
              </span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true" />
          </Link>
        </section>
        <section className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5">
          <AuthControls variant="settings" />
        </section>
      </div>
    </main>
  );
}
