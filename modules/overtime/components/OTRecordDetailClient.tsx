"use client";

import { Alert, Button } from "antd";
import { ArrowLeft, Coffee, Pencil } from "lucide-react";
import Link from "next/link";
import RecordStatusBadges from "@/modules/overtime/components/RecordStatusBadges";
import { useLanguage } from "@/i18n/LanguageProvider";
import { formatTime } from "@/utils/datetime";
import { getRecordDayType } from "@/utils/workday-type";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useMemo } from "react";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";
import RecordBonusEstimate from "@/modules/overtime/components/RecordBonusEstimate";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";

const formatTotal = (minutes: number | null) =>
  minutes == null ? "—" : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

const formatStatus = (value: string) =>
  value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function OTRecordDetailClient({ recordParam }: { recordParam: string | null }) {
  const { t } = useLanguage();
  const router = useRouter();
  const authSession = useAuthSession();
  const canUpdate = authSession.data?.role === "ADMIN" || authSession.data?.permissions.includes("overtime.update") === true;
  const record = useMemo<IRecordResponse | null>(() => {
    if (!recordParam) return null;
    try {
      const parsed = JSON.parse(recordParam) as IRecordResponse;
      return Number.isInteger(parsed.id) && typeof parsed.workDate === "string" ? parsed : null;
    } catch {
      return null;
    }
  }, [recordParam]);

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-8">
        <Link href="/ot-record" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950">
          <ArrowLeft size={16} aria-hidden="true" /> {t("Back to OT Records")}
        </Link>

        {!record ? (
          <Alert
            className="mt-5"
            type="error"
            showIcon
            title={t("Couldn't load OT Record")}
            description={t("Open an OT Record from the list to view its details.")}
          />
        ) : (
          <article className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-7">
              <div>
                <p className="text-xs font-medium text-slate-500">{t("OT Record details")}</p>
                <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{record.workDate}</h1>
                <div className="mt-2"><RecordStatusBadges bookingStatus={record.bookingStatus} submitStatus={record.submitStatus} /></div>
              </div>
              {canUpdate && <Button icon={<Pencil size={15} />} onClick={() => {
                const query = new URLSearchParams({ record: JSON.stringify(record) });
                router.push(`/ot-record/add?${query.toString()}`);
              }}>{t("Edit OT Record")}</Button>}
            </header>

            <div className="grid gap-x-8 sm:grid-cols-2">
              <Detail label={t("Hours")} value={`${formatTime(record.startTime)} – ${record.endTime ? formatTime(record.endTime) : t("In progress")}`} />
              <Detail label={t("Total time")} value={formatTotal(record.totalMinutes)} prominent />
              <div className="border-b border-slate-100 px-5 py-4 sm:px-7"><p className="text-xs font-medium text-slate-500">{t("OT budget credit")}</p><RecordBonusEstimate record={record} /></div>
              <Detail label={t("Projects")} value={record.projects?.length ? record.projects.join(", ") : record.project || "—"} />
              <Detail label={t("Task")} value={record.task || "—"} />
              <Detail label={t("Day type")} value={t(getRecordDayType(record) === "specialDay" ? "Special day" : getRecordDayType(record) === "normalHoliday" ? "Normal holiday" : getRecordDayType(record) === "weekend" ? "Weekend" : "Normal day")} />
              <Detail label={t("Booking status")} value={t(formatStatus(record.bookingStatus))} />
              <Detail label={t("Submit status")} value={t(formatStatus(record.submitStatus))} />
              {(record.breakStartTime || record.breakEndTime) && (
                <Detail label={t("Break")} value={<span className="inline-flex items-center gap-2"><Coffee size={15} aria-hidden="true" />{record.breakStartTime ? formatTime(record.breakStartTime) : "—"} – {record.breakEndTime ? formatTime(record.breakEndTime) : "—"}</span>} />
              )}
            </div>

            {record.note && (
              <section className="border-t border-slate-100 px-5 py-5 sm:px-7">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Description")}</h2>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{record.note}</p>
              </section>
            )}
          </article>
        )}
      </div>
    </main>
  );
}

function Detail({ label, value, prominent = false }: { label: string; value: ReactNode; prominent?: boolean }) {
  return (
    <div className="border-b border-slate-100 px-5 py-4 sm:px-7">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className={`mt-1 text-sm ${prominent ? "font-semibold text-slate-950" : "font-medium text-slate-800"}`}>{value}</div>
    </div>
  );
}
