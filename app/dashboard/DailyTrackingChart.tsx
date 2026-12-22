"use client";

import { useDailyTrackingSummary } from "@/hooks/daily-tracking-summary.hook";
import { useLanguage } from "@/i18n/LanguageProvider";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const formatNumber = (value: number) => new Intl.NumberFormat().format(value);

export default function DailyTrackingChart() {
  const { t, language } = useLanguage();
  const query = useDailyTrackingSummary();
  const days = query.data?.data ?? [];
  const metrics = [
    {
      key: "waterMl",
      label: "Water",
      unit: "mL",
      color: "#0ea5e9",
      value: (day: (typeof days)[number]) => day.waterMl,
    },
    {
      key: "eyeBreaks",
      label: "Eye breaks",
      unit: "",
      color: "#8b5cf6",
      value: (day: (typeof days)[number]) => day.eyeBreaks,
    },
    {
      key: "movementMinutes",
      label: "Movement",
      unit: "min",
      color: "#10b981",
      value: (day: (typeof days)[number]) => day.movementMinutes,
    },
  ];
  const weekday = (date: string) => new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
      <div className="px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <h2 className="text-sm font-semibold text-slate-900">{t("Daily Tracking")}</h2>
        <p className="mt-1 text-xs text-slate-500">{t("Your activity over the last 7 days")}</p>
      </div>

      {query.isError ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">{t("Couldn't load daily tracking history.")}</p>
      ) : query.isLoading ? (
        <div className="space-y-4 px-4 pb-5" aria-label={t("Loading daily tracking chart")}>
          {metrics.map(({ key }) => <div key={key} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 px-4 pb-2 sm:px-5">
          {metrics.map((metric) => {
            const total = days.reduce((sum, day) => sum + metric.value(day), 0);
            const maxValue = Math.max(1, ...days.map(metric.value));
            return (
              <div key={metric.key} className="py-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-600">{t(metric.label)}</p>
                  <p className="text-xs font-semibold tabular-nums text-slate-800">
                    {formatNumber(total)} {metric.unit && <span className="font-normal text-slate-500">{metric.unit}</span>}
                  </p>
                </div>
                <div className="h-12 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={days.map((day) => ({ ...day, label: weekday(day.date) }))} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                      <XAxis dataKey="label" hide />
                      <YAxis hide domain={[0, maxValue]} />
                      <Tooltip
                        cursor={{ fill: "rgba(15, 23, 42, 0.04)" }}
                        labelFormatter={(label) => String(label)}
                        formatter={(value) => [`${formatNumber(Number(value))} ${metric.unit}`, t(metric.label)]}
                        contentStyle={{ border: "1px solid #e2e8f0", borderRadius: 12, boxShadow: "0 10px 24px rgba(15, 23, 42, 0.12)", fontSize: 11 }}
                      />
                      <Bar dataKey={metric.key} fill={metric.color} radius={[5, 5, 1, 1]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            );
          })}
          <div className="grid grid-cols-7 pb-2 pt-1" aria-hidden="true">
            {days.map((day, index) => <span key={day.date} className={`text-center text-[9px] sm:text-[10px] ${index === days.length - 1 ? "font-semibold text-indigo-700" : "text-slate-500"}`}>{weekday(day.date)}</span>)}
          </div>
        </div>
      )}
    </section>
  );
}
