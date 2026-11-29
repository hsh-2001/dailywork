import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  ChartNoAxesCombined,
  ClipboardList,
  Droplets,
  FolderKanban,
  HeartPulse,
} from "lucide-react";

const pageTitle = "Daily Work — Work Hours and Wellness Tracker";
const pageDescription = "Track work hours and projects, review overtime estimates, and build daily water, eye-break, and movement reminders in one personal workspace.";

export const metadata: Metadata = {
  title: { absolute: pageTitle },
  description: pageDescription,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: "/",
  },
};

const features = [
  {
    title: "Work logs",
    description: "Record daily work hours and review recent entries from one clear workspace.",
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
    title: "Overtime estimates",
    description: "Review overtime and bonus estimates using your salary and calculation settings.",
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

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50 via-white to-slate-50">
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pb-20 sm:pt-24 lg:px-8 lg:pt-28">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm">
            <span className="size-2 rounded-full bg-emerald-500" />
            Work and wellbeing, in one place
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            Make your workday easier to track and easier to balance.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
            Daily Work brings together work-hour logs, project tracking, overtime estimates, and personal wellness reminders in a simple workspace.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/auth/sign-up" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
              Create your account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/auth/sign-in" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3 font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
              Sign in
            </Link>
          </div>
        </div>

        <section aria-labelledby="features-heading" className="mt-20 sm:mt-24">
          <div className="mx-auto mb-9 max-w-2xl text-center">
            <h2 id="features-heading" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Tools for a more organized workday
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600">
              Keep your work records and small daily wellbeing habits together, with reminders you can adjust to your routine.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ title, description, icon: Icon, color }) => (
              <article key={title} className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm shadow-slate-900/[0.025] transition hover:-translate-y-0.5 hover:shadow-md">
                <span className={`inline-flex size-11 items-center justify-center rounded-xl ${color}`}>
                  <Icon size={21} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-3xl border border-indigo-100 bg-white/85 px-6 py-8 text-center shadow-sm sm:mt-20 sm:px-10 sm:py-10">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Start with a clearer view of your day</h2>
          <p className="mx-auto mt-3 max-w-xl leading-7 text-slate-600">
            Organize work records, estimate overtime, and make room for water, eye-rest, and movement breaks.
          </p>
          <Link href="/auth/sign-up" className="mt-6 inline-flex items-center gap-2 font-semibold text-indigo-700 hover:text-indigo-800">
            Get started <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </section>
    </main>
  );
}
