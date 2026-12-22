"use client";

import { useMemo } from "react";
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
  const totals = days.map(({ date, label }) => ({
    date,
    label,
    minutes: (query.data?.data ?? [])
      .filter((record) => record.workDate === date)
      .reduce((total, record) => total + (record.totalMinutes ?? 0), 0),
  }));
  const weeklyMinutes = totals.reduce((total, day) => total + day.minutes, 0);
  const maximumHours = Math.max(4, Math.ceil(Math.max(...totals.map((day) => day.minutes / 60)) / 2) * 2);
  const chartTop = 20;
  const chartBottom = 172;
  const chartHeight = chartBottom - chartTop;
  const barWidth = 24;
  const step = 42;
  const chartWidth = 350;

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
        <div className="px-2 pb-3 pt-2 sm:px-4">
          <svg role="img" aria-label={t("Work hours for the last seven days")}
            viewBox={`0 0 ${chartWidth} 210`} className="h-48 w-full overflow-visible sm:h-56">
            {[0, 1, 2, 3, 4].map((line) => {
              const value = maximumHours * (1 - line / 4);
              const y = chartTop + (chartHeight * line) / 4;
              return <g key={line}>
                <line x1="34" y1={y} x2={chartWidth - 6} y2={y} stroke="#e8edf3" strokeDasharray={line === 4 ? undefined : "3 5"} />
                <text x="28" y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="8">{Number.isInteger(value) ? value : value.toFixed(1)}h</text>
              </g>;
            })}
            {totals.map((day, index) => {
              const x = 38 + index * step;
              const hours = day.minutes / 60;
              const height = Math.max(day.minutes > 0 ? 5 : 0, (hours / maximumHours) * chartHeight);
              const y = chartBottom - height;
              const isToday = index === totals.length - 1;
              return <g key={day.date}>
                <title>{`${day.label}, ${formatDuration(day.minutes)}`}</title>
                <rect x={x} y={chartTop} width={barWidth} height={chartHeight} rx="10" fill="#f4f6f9" />
                {day.minutes > 0 && <rect x={x} y={y} width={barWidth} height={height} rx="10" fill={isToday ? "#4f46e5" : "#818cf8"} />}
                <text x={x + barWidth / 2} y="195" textAnchor="middle" fill={isToday ? "#4338ca" : "#64748b"} fontSize="8" fontWeight={isToday ? 700 : 500}>{day.label}</text>
              </g>;
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
