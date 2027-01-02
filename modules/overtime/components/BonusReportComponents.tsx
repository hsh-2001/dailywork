"use client";

import { useId, type ReactNode } from "react";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";
import { formatTime } from "@/utils/datetime";
import { getRecordDayType } from "@/utils/workday-type";
import { formatBonusMoney } from "@/utils/bonus-estimate";
import { useLanguage } from "@/i18n/LanguageProvider";

const prettyDate = (value: string, language: "en" | "km") =>
  new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));

const weekdayShort = (value: string, language: "en" | "km") =>
  new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));

const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const remaining = Math.round(minutes % 60);
  if (!hours && !remaining) return "0h";
  if (!hours) return `${remaining}m`;
  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
};

export function AmountMask({ visible, children }: { visible: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden={!visible}
      className={visible
        ? "transition-all duration-200"
        : "inline-block select-none rounded bg-slate-100 px-1 text-slate-600 blur-[10px] transition-all duration-200"}
    >
      {children}
    </span>
  );
}

export function Stat({ label, value, blurred = false }: { label: string; value: string; blurred?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 min-w-0 text-[clamp(0.7rem,2.8vw,0.875rem)] font-semibold tabular-nums text-slate-900 [overflow-wrap:anywhere]">
        <AmountMask visible={!blurred}>{value}</AmountMask>
      </dd>
    </div>
  );
}

export function FormGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="mt-5 border-t border-slate-100 pt-4">
      <legend className="sr-only">{title}</legend>
      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</h3>
      <div className="space-y-3">{children}</div>
    </fieldset>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,150px)] items-center gap-3 ${className ?? ""}`}>
      <span id={id} className="text-sm text-slate-700">{label}</span>
      <div aria-labelledby={id} className="min-w-0">{children}</div>
    </div>
  );
}

function Chip({ tone, children }: { tone: "base" | "high" | "weekend" | "inProgress"; children: ReactNode }) {
  const tones = {
    base: "bg-slate-50 text-slate-700 ring-slate-200",
    high: "bg-slate-100 text-slate-800 ring-slate-300",
    weekend: "bg-slate-200/70 text-slate-700 ring-slate-300",
    inProgress: "bg-amber-50 text-amber-700 ring-amber-200",
  };
  return (
    <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function LogRow({
  record,
  minutes,
  pay,
  weekdayRate,
  normalHolidayRate,
  weekendRate,
  specialDayRate,
  currency,
  amountsVisible,
}: {
  record: IRecordResponse;
  minutes: number;
  pay: number;
  weekdayRate: number;
  normalHolidayRate: number;
  weekendRate: number;
  specialDayRate: number;
  currency: string;
  amountsVisible: boolean;
}) {
  const { t, language } = useLanguage();
  const inProgress = record.totalMinutes === null;
  const dayType = getRecordDayType(record);
  const chips = dayType === "specialDay" ? (
    <>
      <Chip tone="high">{t("Special day")} {specialDayRate}×</Chip>
      {inProgress && <Chip tone="inProgress">{t("In progress")}</Chip>}
    </>
  ) : dayType === "normalHoliday" ? (
    <>
      <Chip tone="high">{t("Normal holiday")} {normalHolidayRate}×</Chip>
      {inProgress && <Chip tone="inProgress">{t("In progress")}</Chip>}
    </>
  ) : inProgress ? (
    <Chip tone="inProgress">{t("In progress")}</Chip>
  ) : dayType === "weekend" ? (
    <Chip tone="weekend">{t("Weekend")} {weekendRate}×</Chip>
  ) : (
    <Chip tone="base">{t("Weekday")} {weekdayRate}×</Chip>
  );

  return (
    <li className="grid min-w-0 grid-cols-1 items-start gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-slate-50 sm:grid-cols-[minmax(0,1fr)_minmax(0,40%)] sm:px-5">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{weekdayShort(record.workDate, language)}, {prettyDate(record.workDate, language)}</p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-900">
          {(record.projects?.length ? record.projects.join(", ") : record.project) || record.task || "OT Record"}
        </p>
        <p className="mt-0.5 text-xs tabular-nums text-slate-500">
          {formatTime(record.startTime)} – {formatTime(record.endTime ?? record.startTime)}
          {!inProgress && <span className="text-slate-300"> · </span>}
          {!inProgress && formatDuration(minutes)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">{chips}</div>
      </div>
      <div className="flex min-w-0 items-baseline justify-between gap-2 border-t border-slate-100 pt-2 text-right sm:block sm:border-0 sm:pt-0">
        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400 sm:hidden">Estimated pay</p>
        <p className={`min-w-0 text-xs font-semibold tabular-nums [overflow-wrap:anywhere] sm:text-sm ${inProgress ? "text-slate-400" : "text-slate-900"}`}>
          <AmountMask visible={amountsVisible}>
            {inProgress ? "—" : formatBonusMoney(pay, currency)}
          </AmountMask>
        </p>
      </div>
    </li>
  );
}
