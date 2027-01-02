"use client";

import OTRecordForm from "@/modules/overtime/components/OTRecordForm";
import type { OTRecordFormValues } from "@/modules/overtime/components/OTRecordForm";
import {
  useCreateRecord,
  useUpdateRecord,
} from "@/modules/overtime/hooks/record.hook";
import { useProjects } from "@/modules/overtime/hooks/project.hook";
import type { ICreateRecordRequest } from "@/modules/overtime/dtos/record/createRequest";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";
import { APP_TZ, toDateString, toGmt7Timestamp } from "@/utils/datetime";
import { ArrowLeft, Save } from "lucide-react";
import { Alert, Button, Form, Spin } from "antd";
import dayjs from "dayjs";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { getRemarkDayType } from "@/utils/workday-type";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";

export default function AddRecordClient() {
  const { t } = useLanguage();
  const authSession = useAuthSession();
  const router = useRouter();
  const recordParam = useSearchParams().get("record");
  const record = useMemo<IRecordResponse | null>(() => {
    if (!recordParam) return null;
    try {
      const parsed = JSON.parse(recordParam) as IRecordResponse;
      return typeof parsed.id === "number" ? parsed : null;
    } catch {
      return null;
    }
  }, [recordParam]);
  const canModifyRecord = authSession.data?.role === "ADMIN" || authSession.data?.permissions.includes(record ? "overtime.update" : "overtime.create") === true;
  const [form] = Form.useForm<OTRecordFormValues>();
  const createMutation = useCreateRecord();
  const updateMutation = useUpdateRecord();
  const projectsQuery = useProjects();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (authSession.isSuccess && authSession.data && !canModifyRecord) router.replace("/ot-record");
  }, [authSession.data, authSession.isSuccess, canModifyRecord, router]);

  useEffect(() => {
    if (record) {
      const remarkDayType = getRemarkDayType(record.note);
      form.setFieldsValue({
        ...record,
        workDate: dayjs.tz(record.workDate, APP_TZ),
        startTime: dayjs(record.startTime).tz(APP_TZ),
        endTime: record.endTime ? dayjs(record.endTime).tz(APP_TZ) : undefined,
        breakStartTime: record.breakStartTime ? dayjs(record.breakStartTime).tz(APP_TZ) : undefined,
        breakEndTime: record.breakEndTime ? dayjs(record.breakEndTime).tz(APP_TZ) : undefined,
        projects: record.projects?.length ? record.projects : record.project ? [record.project] : [],
        task: record.task ?? undefined,
        note: record.note ?? undefined,
        dayType:
          remarkDayType === "specialDay"
            ? "SPECIAL_DAY"
            : remarkDayType === "normalHoliday"
              ? "NORMAL_HOLIDAY"
              : record.dayType ?? "NORMAL",
        bookingStatus: record.bookingStatus ?? "PENDING",
        submitStatus: record.submitStatus ?? "NOT_SUBMITTED",
      });
    }
  }, [form, record]);

  const handleSubmit = async () => {
    setSubmitError(null);
    try {
      const values = await form.validateFields();
      const startTime = toGmt7Timestamp(values.workDate, values.startTime);
      const selectedEndTime = values.endTime;
      let endTime = selectedEndTime
        ? toGmt7Timestamp(values.workDate, selectedEndTime)
        : null;
      let breakStartTime = values.breakStartTime
        ? toGmt7Timestamp(values.workDate, values.breakStartTime)
        : null;
      let breakEndTime = values.breakEndTime
        ? toGmt7Timestamp(values.workDate, values.breakEndTime)
        : null;
      if (
        endTime &&
        selectedEndTime &&
        (selectedEndTime.hour() < values.startTime.hour() ||
          (selectedEndTime.hour() === values.startTime.hour() &&
            selectedEndTime.minute() < values.startTime.minute()))
      ) {
        endTime = dayjs(endTime).add(1, "day").toISOString();
      }
      if (breakStartTime && values.breakStartTime &&
        (values.breakStartTime.hour() < values.startTime.hour() ||
          (values.breakStartTime.hour() === values.startTime.hour() && values.breakStartTime.minute() < values.startTime.minute()))) {
        breakStartTime = dayjs(breakStartTime).add(1, "day").toISOString();
      }
      if (breakEndTime && values.breakEndTime && values.breakStartTime &&
        (values.breakEndTime.hour() < values.breakStartTime.hour() ||
          (values.breakEndTime.hour() === values.breakStartTime.hour() && values.breakEndTime.minute() <= values.breakStartTime.minute()))) {
        breakEndTime = dayjs(breakEndTime).add(1, "day").toISOString();
      } else if (breakEndTime && breakStartTime && dayjs(breakEndTime).isBefore(dayjs(breakStartTime))) {
        breakEndTime = dayjs(breakEndTime).add(1, "day").toISOString();
      }
      const payload: ICreateRecordRequest = {
        workDate: toDateString(values.workDate),
        startTime,
        endTime,
        breakStartTime,
        breakEndTime,
        projects: values.projects,
        project: values.projects?.[0],
        task: values.task,
        note: values.note,
        dayType: values.dayType,
        bookingStatus: values.bookingStatus,
        submitStatus: values.submitStatus,
      };

      if (!values.endTime) {
        setSubmitError("Select an end time to save this OT Record.");
        return;
      }

      if (record) {
        await updateMutation.mutateAsync({ id: record.id, data: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      router.push("/ot-record");
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) return;
      if (
        isAxiosError<{ errorCode?: string; message?: string }>(error) &&
        error.response?.data.errorCode === "DUPLICATE_WORK_DATE"
      ) {
        setSubmitError(error.response.data.message ?? "An OT Record already exists for this date.");
        return;
      }
      if (isAxiosError<{ errorCode?: string; message?: string }>(error)) {
        const { errorCode, message } = error.response?.data ?? {};
        if (errorCode === "DB_ERROR") {
          setSubmitError("Couldn't save the OT Record. Check that the latest database migration has been applied, then try again.");
          return;
        }
        if (message) {
          setSubmitError(message);
          return;
        }
      }
      setSubmitError("Couldn't save this record. Please try again.");
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-3xl px-4 py-3 sm:px-6 sm:py-5">
        <Link
          href="/ot-record"
          className="mb-2 inline-flex min-h-8 items-center gap-2 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900 focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
        >
          <ArrowLeft size={16} aria-hidden="true" /> {t("OT Records")}
        </Link>

        <header className="mb-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">{t("OT Records")}</p>
          <h1 className="mt-0.5 text-xl font-medium tracking-tight text-slate-950 sm:text-2xl">
            {t(record ? "Edit OT Record" : "Add OT Record")}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {t("Enter your work hours and add any useful details.")}
          </p>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
          {submitError && <Alert className="mb-3" type="error" showIcon message={t(submitError)} />}
          {projectsQuery.isError && (
            <Alert
              className="mb-3"
              type="warning"
              showIcon
              message={t("Couldn't load projects")}
              action={
                <Button size="small" onClick={() => projectsQuery.refetch()}>
                  {t("Try again")}
                </Button>
              }
            />
          )}
          {(!recordParam || record) ? (
            <Spin spinning={isPending}>
              <OTRecordForm
                form={form}
                projects={projectsQuery.data?.data ?? []}
                projectsLoading={projectsQuery.isLoading}
                currentProjects={record?.projects?.length ? record.projects : record?.project ? [record.project] : []}
              />
              <div className="mt-3 flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                <Button onClick={() => router.push("/ot-record")}>
                  {t("Cancel")}
                </Button>
                <Button type="primary" icon={<Save size={16} />} loading={isPending} onClick={handleSubmit}>
                  {t(record ? "Save changes" : "Save record")}
                </Button>
              </div>
            </Spin>
          ) : (
            <Alert
              type="error"
              showIcon
              message={t("This OT Record link is invalid.")}
            />
          )}
        </section>
      </div>
    </main>
  );
}
