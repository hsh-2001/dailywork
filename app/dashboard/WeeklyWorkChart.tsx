"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useRecords } from "@/hooks/record.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import { APP_TZ } from "@/utils/datetime";

function getLastSevenDays(language: "en" | "km") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const today = new Date(Date.UTC(getPart("year"), getPart("month") - 1, getPart("day")));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - 6 + index);
    return {
      date: date.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
    };
  });
}

const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export default function WeeklyWorkChart() {
  const { t, language } = useLanguage();
  const days = useMemo(() => getLastSevenDays(language), [language]);
  const query = useRecords({ page: 1, pageSize: 100, dateFrom: days[0].date, dateTo: days[6].date });
  const totals = days.map(({ date, label }) => {
    const minutes = (query.data?.data ?? [])
      .filter((record) => record.workDate === date)
      .reduce((total, record) => total + (record.totalMinutes ?? 0), 0);
    return { date, label, minutes, hours: minutes / 60 };
  });
  const weeklyMinutes = totals.reduce((total, day) => total + day.minutes, 0);
  const maximumHours = Math.max(4, Math.ceil(Math.max(...totals.map((day) => day.minutes / 60)) / 2) * 2);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 pb-1 pt-4 sm:px-5 sm:pt-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{t("Work hours")}</h2>
          <p className="mt-1 text-xs text-slate-500">{t("Daily hours over the last 7 days")}</p>
        </div>
        <p className="text-right text-lg font-semibold tabular-nums tracking-tight text-slate-900">
          {query.isLoading ? "—" : formatDuration(weeklyMinutes)}
          <span className="ml-1.5 text-xs font-medium text-slate-500">{t("this week")}</span>
        </p>
      </div>

      {query.isError ? (
        <p className="px-4 py-10 text-center text-sm text-slate-500">{t("Couldn't load weekly work hours.")}</p>
      ) : query.isLoading ? (
        <div className="flex h-52 items-end gap-3 px-5 pb-7 pt-6" aria-label={t("Loading work hours chart")}>
          {days.map(({ date }, index) => <div key={date} className="flex-1 animate-pulse rounded-t-lg bg-slate-100" style={{ height: `${38 + ((index * 31) % 49)}%` }} />)}
        </div>
      ) : (
        <div className="h-48 px-2 pb-3 pt-2 sm:h-56 sm:px-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={totals} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e8edf3" strokeDasharray="3 5" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} tick={{ fill: "#64748b", fontSize: 11 }} />
              <YAxis domain={[0, maximumHours]} tickCount={5} axisLine={false} tickLine={false} tickMargin={7} width={38} tick={{ fill: "#94a3b8", fontSize: 10 }} tickFormatter={(value: number) => `${value}h`} />
              <Tooltip
                cursor={{ fill: "rgba(99, 102, 241, 0.07)" }}
                labelFormatter={(label) => String(label)}
                formatter={(value) => [formatDuration(Math.round(Number(value) * 60)), t("Work hours")]}
                contentStyle={{ border: "1px solid #e2e8f0", borderRadius: 14, boxShadow: "0 12px 28px rgba(15, 23, 42, 0.12)", fontSize: 12 }}
              />
              <Bar dataKey="hours" radius={[7, 7, 2, 2]} maxBarSize={34}>
                {totals.map((day, index) => <Cell key={day.date} fill={index === totals.length - 1 ? "#4f46e5" : "#a5b4fc"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
