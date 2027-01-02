"use client";

import { fetchWithAuthGuard } from "@/modules/auth/client/clear-session-and-redirect";
import { useState } from "react";
import {
  useDeleteRecord,
  useRecords,
  useUpdateRecordStatuses,
} from "@/modules/overtime/hooks/record.hook";
import { Alert, App, Button, Checkbox, DatePicker, Grid, Modal, Select, Spin } from "antd";
import RecordList from "@/modules/overtime/components/RecordList";
import RecordStatusBadges from "@/modules/overtime/components/RecordStatusBadges";
import { CalendarDays, Check, ChevronDown, ClipboardList, Coffee, Download, Filter, LoaderCircle, Plus, RotateCcw, Send } from "lucide-react";
import MobileDatePicker from "@/components/MobileDatePicker";
import MobileSelect from "@/components/MobileSelect";
import type {
  IRecordResponse,
} from "@/modules/overtime/dtos/record/recordResponse";
import type { BookingStatus, SubmitStatus } from "@/modules/overtime/dtos/record/recordResponse";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useProjects } from "@/modules/overtime/hooks/project.hook";
import type { RecordFilters } from "@/modules/overtime/dtos/record/recordFilters";
import type { Dayjs } from "dayjs";
import { formatTime } from "@/utils/datetime";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";

const formatTotal = (minutes: number | null) =>
  minutes == null ? "—" : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

const statusLabel = (status: string) =>
  status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function OTRecordClient() {
  const { t } = useLanguage();
  const authSession = useAuthSession();
  const canCreate = authSession.data?.role === "ADMIN" || authSession.data?.permissions.includes("overtime.create") === true;
  const canUpdate = authSession.data?.role === "ADMIN" || authSession.data?.permissions.includes("overtime.update") === true;
  const canDelete = authSession.data?.role === "ADMIN" || authSession.data?.permissions.includes("overtime.delete") === true;
  const { modal, notification } = App.useApp();
  const router = useRouter();
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10 });
  const [filters, setFilters] = useState<RecordFilters>({});
  const [project, setProject] = useState<string>();
  const [bookingStatus, setBookingStatus] = useState<string>();
  const [submitStatus, setSubmitStatus] = useState<string>();
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isWeekdaySummaryOpen, setIsWeekdaySummaryOpen] = useState(false);
  const [selectedWeekday, setSelectedWeekday] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [bulkBookingStatus, setBulkBookingStatus] = useState<BookingStatus>();
  const [bulkSubmitStatus, setBulkSubmitStatus] = useState<SubmitStatus>();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { data, isLoading, isFetching, isError, refetch } = useRecords({ ...pagination, ...filters });
  const weekdayRecordsQuery = useRecords(
    { page: 1, pageSize: 100, ...filters },
    selectedWeekday !== null,
  );
  const activeFilterCount = [
    filters.dateFrom || filters.dateTo,
    filters.project,
    filters.bookingStatus,
    filters.submitStatus,
  ].filter(Boolean).length;
  const activeFilterLabels = [
    filters.dateFrom || filters.dateTo
      ? `Date: ${filters.dateFrom ?? "…"} – ${filters.dateTo ?? "…"}`
      : null,
    filters.project ? `Project: ${filters.project}` : null,
    filters.bookingStatus ? `Booking: ${statusLabel(filters.bookingStatus)}` : null,
    filters.submitStatus ? `Submit: ${statusLabel(filters.submitStatus)}` : null,
  ].filter((label): label is string => Boolean(label));
  const projectsQuery = useProjects();

  const { mutateAsync: deleteRecord } = useDeleteRecord();
  const { mutate: updateStatuses, isPending: isUpdatingStatuses } = useUpdateRecordStatuses();

  const clearSelection = () => {
    setSelectedIds([]);
    setBulkBookingStatus(undefined);
    setBulkSubmitStatus(undefined);
  };

  const handlePaginationChange = (pagination: {
    page: number;
    pageSize: number;
  }) => {
    clearSelection();
    setPagination(pagination);
  };

  const applyFilters = () => {
    clearSelection();
    setFilters({
      dateFrom: dateRange?.[0]?.format("YYYY-MM-DD"),
      dateTo: dateRange?.[1]?.format("YYYY-MM-DD"),
      project,
      bookingStatus,
      submitStatus,
    });
    setPagination((current) => ({ ...current, page: 1 }));
  };

  const clearFilters = () => {
    clearSelection();
    setDateRange(null);
    setProject(undefined);
    setBookingStatus(undefined);
    setSubmitStatus(undefined);
    setFilters({});
    setPagination((current) => ({ ...current, page: 1 }));
  };

  const handleEdit = (record: IRecordResponse) => {
    const query = new URLSearchParams({ record: JSON.stringify(record) });
    router.push(`/ot-record/add?${query.toString()}`);
  };

  const selectCurrentPage = (checked: boolean) => {
    if (!checked) {
      clearSelection();
      return;
    }
    setSelectedIds((data?.data ?? []).map((record: IRecordResponse) => record.id));
  };

  const handleSelectionChange = (ids: number[]) => {
    setSelectedIds(ids);
    if (ids.length === 0) {
      setBulkBookingStatus(undefined);
      setBulkSubmitStatus(undefined);
    }
  };

  const applyBulkStatuses = () => {
    if (selectedIds.length === 0 || (!bulkBookingStatus && !bulkSubmitStatus)) return;

    updateStatuses(
      {
        ids: selectedIds,
        ...(bulkBookingStatus ? { bookingStatus: bulkBookingStatus } : {}),
        ...(bulkSubmitStatus ? { submitStatus: bulkSubmitStatus } : {}),
      },
      {
        onSuccess: () => {
          clearSelection();
          notification.success({ title: t("Selected OT Record statuses updated") });
        },
        onError: () => {
          notification.error({
            title: t("Couldn't update OT Record statuses. Please try again."),
          });
        },
      },
    );
  };

  const exportWorkLogs = async (sendToTelegram: boolean) => {
    setIsExporting(true);
    try {
      const response = await fetchWithAuthGuard("/api/v1/record/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters, sendToTelegram }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message ?? t("Unable to export OT Records."));
      }
      if (sendToTelegram) {
        notification.success({ title: t("Filtered OT Record CSV sent to Telegram.") });
        setIsExportDialogOpen(false);
        return;
      }
      const csv = await response.blob();
      const url = URL.createObjectURL(csv);
      const link = document.createElement("a");
      link.href = url;
      const contentDisposition = response.headers.get("Content-Disposition");
      const filename = contentDisposition?.match(/filename="?([^";]+)"?/i)?.[1];
      link.download = filename || "ot-record.csv";
      link.click();
      URL.revokeObjectURL(url);
      setIsExportDialogOpen(false);
    } catch (error) {
      notification.error({ title: error instanceof Error ? error.message : t("Unable to export OT Records.") });
    } finally {
      setIsExporting(false);
    }
  };

  const total = data?.pagination?.total ?? 0;
  const totalMinutes = data?.summary?.totalMinutes ?? 0;
  const totalHoursLabel = `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
  const currentPageRecords = data?.data ?? [];
  const allCurrentPageSelected =
    currentPageRecords.length > 0 && selectedIds.length === currentPageRecords.length;
  const selectedWeekdayRecords = (weekdayRecordsQuery.data?.data ?? []).filter((record) => {
    if (!selectedWeekday) return false;
    const weekday = new Date(`${record.workDate}T00:00:00Z`).getUTCDay();
    const weekdayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday];
    return weekdayName === selectedWeekday;
  });

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        <header className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">
              {t("OT Records")}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              {t("Track overtime by date and project.")}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              icon={<Download size={16} />}
              size="middle"
              aria-label={t("Export CSV")}
              title={t("Export CSV")}
              disabled={total === 0}
              onClick={() => setIsExportDialogOpen(true)}
              className="h-10! rounded-xl! px-3! sm:px-4!"
            >
              <span className="hidden sm:inline">{t("Export CSV")}</span>
            </Button>
            {canCreate && <Link href="/ot-record/add" className="shrink-0">
              <Button
                type="primary"
                icon={<Plus size={16} />}
                size="middle"
                aria-label={t("Add OT Record")}
                title={t("Add OT Record")}
                className="h-10! rounded-xl! px-3! sm:px-4!"
              >
                {t("Add OT Record")}
              </Button>
            </Link>}
          </div>
        </header>

        {isError ? (
          <Alert
            type="error"
            showIcon
            title={t("Couldn't load overtime records")}
            description={t("Check your connection and try again.")}
            action={
              <Button size="small" danger onClick={() => refetch()}>
                {t("Try again")}
              </Button>
            }
          />
        ) : (
          <section aria-labelledby="ot-record-list-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3.5 py-2 sm:px-5">
              <div>
                <h2 id="ot-record-list-title" className="flex items-center gap-2 text-[13px] font-semibold text-slate-900">
                  <ClipboardList size={15} className="text-slate-600" aria-hidden="true" />
                  {t("All entries")}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {isFetching && (
                  <span role="status" className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                    <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                    {t("Loading")}
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600">
                  {total} {t(total === 1 ? "entry" : "entries")}
                </span>
              </div>
            </div>

            <div className="border-b border-slate-100 bg-slate-50/50 px-3.5 py-3 sm:px-5">
              <button
                type="button"
                aria-expanded={isFilterOpen}
                aria-controls="ot-record-filters"
                aria-label={`${t(isFilterOpen ? "Hide" : "Show")} ${t("OT Record filters")}`}
                onClick={() => setIsFilterOpen((isOpen) => !isOpen)}
                className={`flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 ${isFilterOpen ? "mb-3" : ""}`}
              >
                <span className="flex items-center gap-1.5">
                  <Filter size={14} className="text-slate-500" aria-hidden="true" />
                  {t("Filter OT Records")}
                  {activeFilterCount > 0 && (
                    <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-800" aria-label={`${activeFilterCount} ${t("active filters")}`}>
                      {activeFilterCount} {t("active")}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  {t(isFilterOpen ? "Hide" : "Show")}
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={`transition-transform ${isFilterOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>
              {!isFilterOpen && activeFilterLabels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" aria-label={t("Applied filters")}>
                  {activeFilterLabels.map((label) => (
                    <span key={label} title={label} className="max-w-full truncate rounded-full border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-700">
                      {t(label)}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded px-1 py-1 text-[10px] font-semibold text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
                  >
                    {t("Clear")}
                  </button>
                </div>
              )}
              <div
                id="ot-record-filters"
                hidden={!isFilterOpen}
                className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-end"
              >
                <div className="min-w-0">
                  <span className="mb-1 block text-[10px] font-medium text-slate-500">{t("From date")}</span>
                  {isMobile ? (
                    <MobileDatePicker
                      allowClear
                      title={t("From date")}
                      placeholder={t("From date")}
                      value={dateRange?.[0] ?? null}
                      onChange={(value) => {
                        const to = dateRange?.[1] ?? null;
                        setDateRange([value, value && to && value.isAfter(to, "day") ? value : to]);
                      }}
                    />
                  ) : (
                    <DatePicker
                      allowClear
                      aria-label={t("From date")}
                      value={dateRange?.[0] ?? null}
                      onChange={(value) => {
                        const to = dateRange?.[1] ?? null;
                        setDateRange([value, value && to && value.isAfter(to, "day") ? value : to]);
                      }}
                      placeholder={t("From date")}
                      suffix={<CalendarDays size={15} />}
                      className="w-full!"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="mb-1 block text-[10px] font-medium text-slate-500">{t("To date")}</span>
                  {isMobile ? (
                    <MobileDatePicker
                      allowClear
                      title={t("To date")}
                      placeholder={t("To date")}
                      value={dateRange?.[1] ?? null}
                      onChange={(value) => {
                        const from = dateRange?.[0] ?? null;
                        setDateRange([value && from && value.isBefore(from, "day") ? value : from, value]);
                      }}
                    />
                  ) : (
                    <DatePicker
                      allowClear
                      aria-label={t("To date")}
                      value={dateRange?.[1] ?? null}
                      onChange={(value) => {
                        const from = dateRange?.[0] ?? null;
                        setDateRange([value && from && value.isBefore(from, "day") ? value : from, value]);
                      }}
                      placeholder={t("To date")}
                      suffix={<CalendarDays size={15} />}
                      className="w-full!"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="mb-1 block text-[10px] font-medium text-slate-500">{t("Project")}</span>
                  {isMobile ? (
                    <MobileSelect
                      title={t("Project")}
                      allowClear
                      placeholder={t("All projects")}
                      value={project}
                      onChange={setProject}
                      loading={projectsQuery.isLoading}
                      options={(projectsQuery.data?.data ?? []).map((item: { name: string }) => ({ value: item.name, label: item.name }))}
                    />
                  ) : (
                    <Select
                      size="middle"
                      className="w-full"
                      aria-label={t("Project")}
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      placeholder={t("All projects")}
                      value={project}
                      onChange={setProject}
                      loading={projectsQuery.isLoading}
                      options={(projectsQuery.data?.data ?? []).map((item: { name: string }) => ({ value: item.name, label: item.name }))}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="mb-1 block text-[10px] font-medium text-slate-500">{t("Booking status")}</span>
                  {isMobile ? (
                    <MobileSelect
                      title={t("Booking status")}
                      allowClear
                      placeholder={t("All booking statuses")}
                      value={bookingStatus}
                      onChange={setBookingStatus}
                      options={[
                        { value: "PENDING", label: t("Pending booking") },
                        { value: "BOOKED", label: t("Booked") },
                        { value: "CANCELLED", label: t("Booking cancelled") },
                      ]}
                    />
                  ) : (
                    <Select
                      size="middle"
                      className="w-full"
                      aria-label={t("Booking status")}
                      allowClear
                      placeholder={t("All booking statuses")}
                      value={bookingStatus}
                      onChange={setBookingStatus}
                      options={[
                        { value: "PENDING", label: t("Pending booking") },
                        { value: "BOOKED", label: t("Booked") },
                        { value: "CANCELLED", label: t("Booking cancelled") },
                      ]}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="mb-1 block text-[10px] font-medium text-slate-500">{t("Submit status")}</span>
                  {isMobile ? (
                    <MobileSelect
                      title={t("Submit status")}
                      allowClear
                      placeholder={t("All submit statuses")}
                      value={submitStatus}
                      onChange={setSubmitStatus}
                      options={[
                        { value: "NOT_SUBMITTED", label: t("Not submitted") },
                        { value: "SUBMITTED", label: t("Submitted") },
                        { value: "APPROVED", label: t("Approved") },
                        { value: "REJECTED", label: t("Rejected") },
                      ]}
                    />
                  ) : (
                    <Select
                      size="middle"
                      className="w-full"
                      aria-label={t("Submit status")}
                      allowClear
                      placeholder={t("All submit statuses")}
                      value={submitStatus}
                      onChange={setSubmitStatus}
                      options={[
                        { value: "NOT_SUBMITTED", label: t("Not submitted") },
                        { value: "SUBMITTED", label: t("Submitted") },
                        { value: "APPROVED", label: t("Approved") },
                        { value: "REJECTED", label: t("Rejected") },
                      ]}
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:items-end sm:justify-end lg:col-span-1">
                  <Button
                    size={isMobile ? "large" : "middle"}
                    type="primary"
                    onClick={applyFilters}
                    className="w-full sm:w-auto"
                  >
                    {t("Apply filters")}
                  </Button>
                  <Button
                    size={isMobile ? "large" : "middle"}
                    icon={<RotateCcw size={14} />}
                    onClick={clearFilters}
                    className="w-full sm:w-auto"
                  >
                    {t("Clear")}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 sm:px-5">
              <span className="text-xs font-medium text-slate-600">{t("Total hours")}{activeFilterCount > 0 ? ` (${t("filtered")})` : ""}</span>
              <span className="text-sm font-medium tabular-nums text-slate-800">{totalHoursLabel}</span>
            </div>
            {(data?.summary?.weekdays?.length ?? 0) > 0 && (
              <div className="border-b border-slate-100 px-3.5 py-3 sm:px-5">
                <button
                  type="button"
                  aria-expanded={isWeekdaySummaryOpen}
                  aria-controls="weekday-hours-summary"
                  onClick={() => setIsWeekdaySummaryOpen((isOpen) => !isOpen)}
                  className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700"
                >
                  <span>
                    <span className="block">{t("Hours by weekday")}{activeFilterCount > 0 ? ` (${t("filtered")})` : ""}</span>
                  </span>
                  <span className="flex items-center gap-1 font-medium text-slate-500">
                    {t(isWeekdaySummaryOpen ? "Hide" : "Show")}
                    <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${isWeekdaySummaryOpen ? "rotate-180" : ""}`} />
                  </span>
                </button>
                <ul id="weekday-hours-summary" hidden={!isWeekdaySummaryOpen} className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                  {data?.summary?.weekdays?.map((day) => (
                    <li key={day.day}>
                      <button
                        type="button"
                        onClick={() => setSelectedWeekday(day.day)}
                        aria-label={`${t("Show")} ${t(day.day)} ${t("OT Record details")}`}
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-left transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-500"
                      >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium text-slate-600">{day.day.slice(0, 3)}</span>
                        <span className="text-xs font-semibold tabular-nums text-slate-800">
                          {Math.floor(day.totalMinutes / 60)}h {day.totalMinutes % 60}m
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] leading-4 tabular-nums text-slate-500">
                        <Coffee size={11} aria-hidden="true" className="shrink-0 text-slate-500" />
                        <span>{t("Break")}</span>
                        <span className="ml-auto font-medium text-slate-700">
                          {day.breakMinutes > 0
                            ? `${Math.floor(day.breakMinutes / 60)}h ${day.breakMinutes % 60}m`
                            : "—"}
                        </span>
                      </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {currentPageRecords.length > 0 && (
              <div className="flex flex-col gap-2 border-b border-slate-100 px-3.5 py-3 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Checkbox
                    checked={allCurrentPageSelected}
                    indeterminate={selectedIds.length > 0 && !allCurrentPageSelected}
                    onChange={(event) => selectCurrentPage(event.target.checked)}
                    disabled={isUpdatingStatuses}
                    aria-label={t("Select all OT Records on this page")}
                  >
                    {t("Select page")}
                  </Checkbox>
                  {selectedIds.length > 0 && (
                    <span className="text-xs text-slate-500">
                      {selectedIds.length} {t("selected")}
                    </span>
                  )}
                </div>
                {selectedIds.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
                    {isMobile ? (
                      <MobileSelect
                        title={t("Booking status")}
                        allowClear
                        placeholder={t("Keep booking status")}
                        value={bulkBookingStatus}
                        disabled={isUpdatingStatuses}
                        onChange={(value) => setBulkBookingStatus(value as BookingStatus | undefined)}
                        options={[
                          { value: "PENDING", label: t("Pending booking") },
                          { value: "BOOKED", label: t("Booked") },
                          { value: "CANCELLED", label: t("Booking cancelled") },
                        ]}
                      />
                    ) : (
                      <Select
                        allowClear
                        placeholder={t("Keep booking status")}
                        value={bulkBookingStatus}
                        disabled={isUpdatingStatuses}
                        onChange={(value: BookingStatus | undefined) => setBulkBookingStatus(value)}
                        options={[
                          { value: "PENDING", label: t("Pending booking") },
                          { value: "BOOKED", label: t("Booked") },
                          { value: "CANCELLED", label: t("Booking cancelled") },
                        ]}
                      />
                    )}
                    {isMobile ? (
                      <MobileSelect
                        title={t("Submit status")}
                        allowClear
                        placeholder={t("Keep submit status")}
                        value={bulkSubmitStatus}
                        disabled={isUpdatingStatuses}
                        onChange={(value) => setBulkSubmitStatus(value as SubmitStatus | undefined)}
                        options={[
                          { value: "NOT_SUBMITTED", label: t("Not submitted") },
                          { value: "SUBMITTED", label: t("Submitted") },
                          { value: "APPROVED", label: t("Approved") },
                          { value: "REJECTED", label: t("Rejected") },
                        ]}
                      />
                    ) : (
                      <Select
                        allowClear
                        placeholder={t("Keep submit status")}
                        value={bulkSubmitStatus}
                        disabled={isUpdatingStatuses}
                        onChange={(value: SubmitStatus | undefined) => setBulkSubmitStatus(value)}
                        options={[
                          { value: "NOT_SUBMITTED", label: t("Not submitted") },
                          { value: "SUBMITTED", label: t("Submitted") },
                          { value: "APPROVED", label: t("Approved") },
                          { value: "REJECTED", label: t("Rejected") },
                        ]}
                      />
                    )}
                    <Button
                      type="primary"
                      icon={<Check size={14} />}
                      onClick={applyBulkStatuses}
                      disabled={!bulkBookingStatus && !bulkSubmitStatus}
                      loading={isUpdatingStatuses}
                    >
                      {t("Update")} {selectedIds.length} {t("selected")}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div aria-busy={isFetching && !isLoading}>
              <Spin spinning={isFetching && !isLoading} description={t("Loading OT Records...")} delay={150}>
                <RecordList
                  data={data?.data ?? []}
                  selectedIds={selectedIds}
                  selectionDisabled={!canUpdate || isUpdatingStatuses}
                  onSelectionChange={handleSelectionChange}
                  pagination={pagination}
                  isLoading={isLoading}
                  total={total}
                  onPaginationChange={handlePaginationChange}
                  onEdit={canUpdate ? (id: number) => {
                    const record = data?.data.find((item: IRecordResponse) => item.id === id);
                    if (record) handleEdit(record);
                  } : undefined}
                  onView={(record: IRecordResponse) => {
                    const query = new URLSearchParams({ record: JSON.stringify(record) });
                    router.push(`/ot-record/detail?${query.toString()}`);
                  }}
                  onDelete={canDelete ? (id: number) => {
                    modal.confirm({
                      title: t("Delete OT Record?"),
                      content: t("This can't be undone."),
                      okText: t("Delete"),
                      cancelText: t("Cancel"),
                      okButtonProps: { danger: true },
                      onOk: async () => {
                        try {
                          await deleteRecord(id);
                        } catch (error) {
                          console.error("Error deleting record:", error);
                          notification.error({
                            title: t("Couldn't delete OT Record. Please try again."),
                          });
                          throw error;
                        }
                      },
                    });
                  } : undefined}
                />
              </Spin>
            </div>
          </section>
        )}
      </div>
      <Modal
        title={t("Export OT Records")}
        open={isExportDialogOpen}
        onCancel={() => setIsExportDialogOpen(false)}
        footer={null}
        closable={!isExporting}
        maskClosable={!isExporting}
        destroyOnHidden
        width={440}
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-slate-600">
            {t("Choose how to export {count} OT Record entries matching your filters.").replace("{count}", String(total))}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button block icon={<Download size={15} />} loading={isExporting} disabled={isExporting} onClick={() => exportWorkLogs(false)}>
              {t("Download CSV")}
            </Button>
            <Button block type="primary" icon={<Send size={15} />} loading={isExporting} disabled={isExporting} onClick={() => exportWorkLogs(true)}>
              {t("Send to Telegram")}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        title={
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t(selectedWeekday ?? "")} {t("OT Records")}</h2>
            <p className="mt-0.5 text-xs font-normal text-slate-500">{t("Daily entries matching your current filters")}</p>
          </div>
        }
        open={selectedWeekday !== null}
        onCancel={() => setSelectedWeekday(null)}
        footer={null}
        destroyOnHidden
        width={620}
      >
        {weekdayRecordsQuery.isFetching ? (
          <div role="status" className="flex flex-col items-center py-10 text-center">
            <LoaderCircle size={22} className="animate-spin text-slate-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-700">{t("Loading OT Record details…")}</p>
            <p className="mt-1 text-xs text-slate-500">{t("Gathering entries for {weekday}.").replace("{weekday}", t(selectedWeekday ?? ""))}</p>
          </div>
        ) : weekdayRecordsQuery.isError ? (
          <div className="py-4">
            <Alert type="error" showIcon message={t("Unable to load OT Record details.")} />
            <Button className="mt-3" onClick={() => weekdayRecordsQuery.refetch()}>{t("Try again")}</Button>
          </div>
        ) : selectedWeekdayRecords.length ? (
          <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">
            {selectedWeekdayRecords.map((record) => (
              <li key={record.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="text-xs font-semibold text-slate-900">{record.workDate}</p>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-800">
                    {formatTotal(record.totalMinutes)}
                  </span>
                  <p className="w-full text-[11px] tabular-nums text-slate-600">
                    {formatTime(record.startTime)} – {record.endTime ? formatTime(record.endTime) : "In progress"}
                  </p>
                </div>
                <p className="mt-1.5 text-xs font-medium text-slate-800">
                  {[...(record.projects?.length ? record.projects : record.project ? [record.project] : []), record.task].filter(Boolean).join(" · ") || "No project or task"}
                </p>
                {(record.breakStartTime || record.breakEndTime) && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Break: {record.breakStartTime ? formatTime(record.breakStartTime) : "—"} – {record.breakEndTime ? formatTime(record.breakEndTime) : "—"}
                  </p>
                )}
                <RecordStatusBadges bookingStatus={record.bookingStatus} submitStatus={record.submitStatus} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-slate-500">{t("No {weekday} OT Records match the current filters.").replace("{weekday}", t(selectedWeekday?.toLowerCase() ?? ""))}</p>
        )}
        {(weekdayRecordsQuery.data?.pagination.total ?? 0) > 100 && (
          <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">{t("Showing up to 100 matching OT Records.")}</p>
        )}
      </Modal>
    </main>
  );
}
