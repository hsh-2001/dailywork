import Link from "next/link";
import { Button, Checkbox, Grid, Pagination, Skeleton } from "antd";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, FolderKanban, ListTodo, Pencil, Trash2 } from "lucide-react";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";
import { formatTime } from "@/utils/datetime";
import { getRecordDayType } from "@/utils/workday-type";
import RecordStatusBadges from "@/modules/overtime/components/RecordStatusBadges";
import { useLanguage } from "@/i18n/LanguageProvider";

interface RecordListProps {
  data: IRecordResponse[];
  isLoading: boolean;
  total: number;
  selectedIds: number[];
  selectionDisabled: boolean;
  onSelectionChange: (ids: number[]) => void;
  pagination: {
    page: number;
    pageSize: number;
  };
  onPaginationChange: (pagination: { page: number; pageSize: number }) => void;
  onEdit?: (id: number) => void;
  onView: (record: IRecordResponse) => void;
  onDelete?: (id: number) => void;
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const formatTotal = (value: number | null) => {
  if (value == null) return "—";
  return `${Math.floor(value / 60)}h ${value % 60}m`;
};

function ProjectTaskDetails({ record }: { record: IRecordResponse }) {
  const { t } = useLanguage();
  const projects = record.projects?.length
    ? record.projects
    : record.project
      ? [record.project]
      : [];
  const visibleProjects = projects.slice(0, 2);
  const additionalProjectCount = projects.length - visibleProjects.length;

  return (
    <div className="min-w-0 space-y-1" title={[...projects, record.task].filter(Boolean).join(" · ") || undefined}>
      <div className="flex min-w-0 items-start gap-2">
        <span className="flex shrink-0 items-center gap-1 pt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
          <FolderKanban size={11} aria-hidden="true" />{t("Project")}
        </span>
        <div className="flex min-w-0 flex-wrap gap-1">
          {visibleProjects.length ? visibleProjects.map((name, index) => (
            <span key={`${name}-${index}`} className="max-w-full truncate rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold leading-4 text-indigo-700 ring-1 ring-inset ring-indigo-100">
              {name}
            </span>
          )) : <span className="text-[11px] text-slate-400">{t("No project")}</span>}
          {additionalProjectCount > 0 && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold leading-4 text-slate-600" aria-label={`${additionalProjectCount} ${t("more projects")}`}>
              +{additionalProjectCount}
            </span>
          )}
        </div>
      </div>
      <div className="flex min-w-0 items-start gap-2">
        <span className="flex shrink-0 items-center gap-1 pt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
          <ListTodo size={11} aria-hidden="true" />{t("Task")}
        </span>
        <p className="min-w-0 text-[11px] leading-4 text-slate-600">
          {record.task || t("No task details")}
        </p>
      </div>
    </div>
  );
}

function LoadingRecords() {
  const { t } = useLanguage();
  return (
    <div aria-label={t("Loading OT Records")} className="divide-y divide-slate-100">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,1.55fr)_minmax(0,1.2fr)_auto] md:items-center md:px-5"
        >
          <Skeleton active title={{ width: "45%" }} paragraph={{ rows: 1, width: "65%" }} />
          <Skeleton active title={false} paragraph={{ rows: 1, width: "75%" }} />
          <Skeleton active title={{ width: "35%" }} paragraph={{ rows: 1, width: "70%" }} />
          <Skeleton active title={false} paragraph={{ rows: 1, width: "80%" }} />
          <Skeleton.Button active size="small" />
        </div>
      ))}
    </div>
  );
}

export default function RecordList({
  data,
  total,
  isLoading,
  selectedIds,
  selectionDisabled,
  onSelectionChange,
  pagination,
  onPaginationChange,
  onEdit,
  onView,
  onDelete,
}: RecordListProps) {
  const { t } = useLanguage();
  const hasRecords = data.length > 0;
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const firstItem = hasRecords
    ? (pagination.page - 1) * pagination.pageSize + 1
    : 0;
  const lastItem = hasRecords ? firstItem + data.length - 1 : 0;
  const totalPages = Math.max(1, Math.ceil(total / pagination.pageSize));
  const toggleRecordSelection = (id: number, checked: boolean) => {
    onSelectionChange(
      checked ? [...selectedIds, id] : selectedIds.filter((selectedId) => selectedId !== id),
    );
  };

  return (
    <>
      {isLoading ? (
        <LoadingRecords />
      ) : hasRecords ? (
        <>
          <div className="hidden grid-cols-[minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,1.55fr)_minmax(0,1.2fr)_auto] gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500 md:grid">
            <span>{t("Work date")}</span>
            <span>{t("Hours")}</span>
            <span>{t("Project & task")}</span>
            <span>{t("Status")}</span>
            <span className="pr-1">{t("Duration")}</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {data.map((record) => (
              <li
                key={record.id}
                tabIndex={0}
                aria-label={`${t("View OT Record details for")} ${record.workDate}`}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("button, input, a, [role='checkbox']")) return;
                  onView(record);
                }}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onView(record);
                  }
                }}
                className="group flex cursor-pointer items-start gap-2 px-3.5 py-2 transition-colors hover:bg-slate-50/70 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-500 sm:gap-3 sm:px-5"
              >
                <Checkbox
                  aria-label={`Select OT Record from ${record.workDate}`}
                  checked={selectedIds.includes(record.id)}
                  onChange={(event) => toggleRecordSelection(record.id, event.target.checked)}
                  disabled={selectionDisabled}
                  className="!hidden md:!block md:self-center"
                />
                <div className="min-w-0 flex-1">
                <div className="md:hidden">
                  <div className="flex min-h-9 items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Checkbox
                        aria-label={`Select OT Record from ${record.workDate}`}
                        checked={selectedIds.includes(record.id)}
                        onChange={(event) => toggleRecordSelection(record.id, event.target.checked)}
                        disabled={selectionDisabled}
                        className="shrink-0 md:!hidden"
                      />
                      <p className="min-w-0 truncate text-[13px] font-semibold text-slate-900">
                        {record.workDate}
                      </p>
                      {(getRecordDayType(record) === "specialDay" ||
                        getRecordDayType(record) === "normalHoliday") && (
                        <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                          {getRecordDayType(record) === "specialDay"
                            ? t("Special day")
                            : t("Normal holiday")}
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                        {formatTotal(record.totalMinutes)}
                      </span>
                      {onEdit && <Button
                        size="small"
                        variant="text"
                        icon={<Pencil size={16} />}
                        aria-label={`Edit OT Record from ${record.workDate}`}
                        onClick={() => onEdit(record.id)}
                        title={t("Edit OT Record")}
                        className="!h-8 !w-8 !min-w-8 !border-0 !bg-transparent !p-0 !text-slate-500 !shadow-none hover:!bg-transparent hover:!text-slate-900"
                      />}
                      {onDelete && <Button
                        size="small"
                        color="danger"
                        variant="text"
                        icon={<Trash2 size={14} />}
                        aria-label={`Delete OT Record from ${record.workDate}`}
                        onClick={() => onDelete(record.id)}
                        className="!h-8 !min-w-8"
                      />}
                    </div>
                  </div>
                  <div className="mt-1.5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5">
                    <ProjectTaskDetails record={record} />
                    <p className="flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums text-slate-500">
                      <Clock3 size={12} aria-hidden="true" />
                      {formatTime(record.startTime)}–{record.endTime ? formatTime(record.endTime) : <span className="ml-1 inline-flex rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">{t("In progress")}</span>}
                    </p>
                    <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                      <RecordStatusBadges bookingStatus={record.bookingStatus} submitStatus={record.submitStatus} compact />
                    </div>
                  </div>
                </div>

                <div className="hidden md:grid md:grid-cols-[minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,1.55fr)_minmax(0,1.2fr)_auto] md:items-center md:gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <CalendarDays size={15} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-slate-900">{record.workDate}</p>
                      {(getRecordDayType(record) === "specialDay" ||
                        getRecordDayType(record) === "normalHoliday") && (
                        <span className="mt-1 inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                          {getRecordDayType(record) === "specialDay"
                            ? t("Special day")
                            : t("Normal holiday")}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[13px] text-slate-600 md:pl-0">
                    <Clock3 size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="tabular-nums">{formatTime(record.startTime)} – {record.endTime ? formatTime(record.endTime) : <span className="ml-1 inline-flex rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">{t("In progress")}</span>}</span>
                  </div>

                  <div className="min-w-0 md:pr-2">
                    <ProjectTaskDetails record={record} />
                  </div>

                  <div className="min-w-0">
                    <RecordStatusBadges bookingStatus={record.bookingStatus} submitStatus={record.submitStatus} compact />
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2 md:justify-end md:border-0 md:pt-0">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700">
                      {formatTotal(record.totalMinutes)}
                    </span>
                    <div className="ml-2 flex items-center gap-1 md:ml-2">
                      {onEdit && <Button
                        size="small"
                        variant="text"
                        icon={<Pencil size={16} />}
                        aria-label={`Edit OT Record from ${record.workDate}`}
                        onClick={() => onEdit(record.id)}
                        title={t("Edit OT Record")}
                        className="!h-8 !w-8 !min-w-8 !border-0 !bg-transparent !p-0 !text-slate-500 !shadow-none hover:!bg-transparent hover:!text-slate-900"
                      />}
                      {onDelete && <Button
                        size="small"
                        color="danger"
                        variant="text"
                        icon={<Trash2 size={14} />}
                        aria-label={`Delete OT Record from ${record.workDate}`}
                        onClick={() => onDelete(record.id)}
                        className="!h-8 !min-w-8"
                      />}
                    </div>
                  </div>

                </div>

                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2 border-t border-slate-100 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3">
            <p className="text-xs text-slate-500" aria-live="polite">
              {t("Showing")} {firstItem}–{lastItem} {t("of")} {total} {t("OT Records")}
            </p>
            {isMobile ? (
              <nav aria-label={t("OT Record pages")} className="flex items-center justify-between gap-3">
                <Button
                  aria-label={t("Previous page")}
                  icon={<ChevronLeft size={16} />}
                  disabled={pagination.page <= 1}
                  onClick={() => onPaginationChange({ ...pagination, page: pagination.page - 1 })}
                  className="!h-9 !w-9 !min-w-9 !p-0"
                />
                <span className="min-w-20 text-center text-xs font-medium tabular-nums text-slate-600" aria-current="page">
                  {t("Page")} {pagination.page} {t("of")} {totalPages}
                </span>
                <Button
                  aria-label={t("Next page")}
                  icon={<ChevronRight size={16} />}
                  disabled={pagination.page >= totalPages}
                  onClick={() => onPaginationChange({ ...pagination, page: pagination.page + 1 })}
                  className="!h-9 !w-9 !min-w-9 !p-0"
                />
              </nav>
            ) : (
              <Pagination
                size="small"
                current={pagination.page}
                pageSize={pagination.pageSize}
                total={total}
                showSizeChanger
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                onChange={(page, pageSize) => onPaginationChange({ page, pageSize })}
              />
            )}
          </div>
        </>
      ) : (
        <div className="px-5 py-12 text-center sm:py-16">
          <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <CalendarDays size={22} aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">{t("No OT Records yet")}</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
            {t("Add your first entry to keep your hours and project details together.")}
          </p>
          <Link href="/ot-record/add" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500">
            {t("Add OT Record")} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}
    </>
  );
}
