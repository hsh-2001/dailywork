"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChartNoAxesCombined,
  Check,
  ClipboardList,
  Droplets,
  FolderKanban,
  HeartPulse,
  Timer,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

const features = [
  {
    title: "OT Records",
    description: "Record daily overtime hours and review recent entries from one clear workspace.",
    icon: ClipboardList,
    color: "bg-indigo-50 text-indigo-600",
  },
  {
    title: "Projects",
    description: "Keep project details organized alongside the work connected to them.",
    icon: FolderKanban,
    color: "bg-violet-50 text-violet-600",
  },
  {
    title: "OT budget estimates",
    description: "Review OT hours and your OT budget estimates using salary and calculation settings.",
    icon: ChartNoAxesCombined,
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Daily tracking",
    description: "Track water intake, eye breaks, and movement goals through the day.",
    icon: Droplets,
    color: "bg-sky-50 text-sky-600",
  },
  {
    title: "Wellness reminders",
    description: "Set adjustable water, eye-rest, and movement prompts, with optional Telegram delivery.",
    icon: Bell,
    color: "bg-amber-50 text-amber-600",
  },
  {
    title: "Personal routines",
    description: "Choose reminder schedules and quiet hours that fit your workday.",
    icon: HeartPulse,
    color: "bg-rose-50 text-rose-600",
  },
];

export default function HomePageClient() {
  const { t } = useLanguage();

  return (
    <main className="min-h-screen bg-white text-slate-950">
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-48 -z-10 size-[34rem] rounded-full bg-indigo-50/80 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-16 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700">
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
              {t("Work and wellbeing, in one place")}
            </span>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-[3.5rem]">
              {t("Make your workday easier to track and easier to balance.")}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              {t("Your Daily brings together work-hour logs, project tracking, overtime estimates, and personal wellness reminders in a simple workspace.")}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/auth/sign-up"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {t("Create your account")}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                href="/auth/sign-in"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {t("Sign in")}
              </Link>
            </div>
          </div>

          <div aria-hidden="true" className="relative mx-auto w-full max-w-xl lg:mr-0">
            <div className="absolute -inset-3 rounded-[1.75rem] bg-indigo-100/60 blur-xl" />
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/[0.07]">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                    <Timer size={16} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Your Daily</p>
                    <p className="text-[10px] text-slate-500">{t("Workday overview")}</p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-medium text-slate-600">{t("Preview")}</span>
              </div>

              <div className="p-4 sm:p-5">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{t("This week")}</p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">32.5 <span className="text-sm font-medium text-slate-500">{t("hours")}</span></p>
                  </div>
                  <span className="mb-1 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                    <ArrowUpRight size={14} /> {t("On track")}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-7 items-end gap-2 border-b border-slate-100 pb-3">
                  {[38, 62, 48, 82, 68, 30, 18].map((height, index) => (
                    <div key={index} className="flex flex-col items-center gap-2">
                      <div className={`w-full max-w-9 rounded-t-md ${index === 3 ? "bg-indigo-500" : "bg-indigo-100"}`} style={{ height: `${height}px` }} />
                      <span className="text-[10px] text-slate-400">{"MTWTFSS"[index]}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600">{t("Recent work")}</span>
                      <ClipboardList size={15} className="text-indigo-500" />
                    </div>
                    <p className="mt-2 truncate text-sm font-semibold text-slate-900">{t("Project planning")}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{t("Today · 2h 15m")}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600">{t("Daily wellbeing")}</span>
                      <Droplets size={15} className="text-sky-500" />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check size={13} /></span>
                      <span className="text-xs font-medium text-slate-700">{t("Water goal in progress")}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full w-2/3 rounded-full bg-sky-500" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="features-heading" className="border-t border-slate-100 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-indigo-600">{t("A more balanced workday")}</p>
              <h2 id="features-heading" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                {t("Tools for a more organized workday")}
              </h2>
            </div>
            <p className="max-w-lg text-sm leading-6 text-slate-600">
              {t("Keep your work records and small daily wellbeing habits together, with reminders you can adjust to your routine.")}
            </p>
          </div>

          <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ title, description, icon: Icon, color }) => (
              <article key={title} className="group border-t border-slate-200 pt-4">
                <span className={`inline-flex size-9 items-center justify-center rounded-lg ${color}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-base font-semibold text-slate-900">{t(title)}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{t(description)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-indigo-50 px-5 py-6 sm:flex-row sm:items-center sm:px-8 sm:py-7">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
              {t("Start with a clearer view of your day")}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">
              {t("Organize work records, estimate overtime, and make room for water, eye-rest, and movement breaks.")}
            </p>
          </div>
          <Link
            href="/auth/sign-up"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {t("Get started")}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
