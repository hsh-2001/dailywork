"use client";

import { Form, Input, DatePicker, TimePicker, FormInstance, Grid, Radio, Select } from "antd";
import type { Dayjs } from "dayjs";
import type { IProjectResponse } from "@/shares/dtos/project/projectResponse";
import type { WorkDaySelection } from "@/shares/dtos/record/recordResponse";
import { CalendarDays } from "lucide-react";
import MobileDatePicker from "./MobileDatePicker";
import MobileTimePicker from "./MobileTimePicker";
import MobileSelect from "./MobileSelect";
import MobileMultiSelect from "./MobileMultiSelect";
import { useLanguage } from "@/i18n/LanguageProvider";

export interface OTRecordFormValues {
  workDate: Dayjs;
  startTime: Dayjs;
  endTime?: Dayjs;
  breakStartTime?: Dayjs;
  breakEndTime?: Dayjs;
  projects?: string[];
  task?: string;
  note?: string;
  dayType: WorkDaySelection;
  bookingStatus: "PENDING" | "BOOKED" | "CANCELLED";
  submitStatus: "NOT_SUBMITTED" | "SUBMITTED" | "APPROVED" | "REJECTED";
}

interface OTRecordFormProps {
  form: FormInstance<OTRecordFormValues>;
  projects: IProjectResponse[];
  projectsLoading: boolean;
  currentProjects?: string[];
}

export default function OTRecordForm({
  form,
  projects,
  projectsLoading,
  currentProjects = [],
}: OTRecordFormProps) {
  const { t } = useLanguage();
  const screens = Grid.useBreakpoint();
  // `screens` is {} on the first render, so only treat as mobile once md is explicitly false
  const isMobile = screens.md === false;
  const size = isMobile ? "large" : "middle";
  const projectOptions = projects
    .filter((project) => project.status === "ACTIVE")
    .map((project) => ({ value: project.name, label: project.name }));
  for (const currentProject of currentProjects) if (currentProject && !projectOptions.some((option) => option.value === currentProject)) {
    projectOptions.push({
      value: currentProject,
      label: `${currentProject} (inactive)`,
    });
  }

  return (
    <Form
      form={form}
      layout="vertical"
      className="[&_.ant-form-item]:!mb-3 [&_.ant-form-item-label]:!pb-1"
      initialValues={{
        bookingStatus: "PENDING",
        submitStatus: "NOT_SUBMITTED",
        dayType: "NORMAL",
      }}
      requiredMark
      size={size}
      autoComplete="off"
      scrollToFirstError={{ behavior: "smooth", block: "center" }}
    >
      <Form.Item
        name="workDate"
        label={t("Work Date")}
        rules={[{ required: true, message: t("Please select work date") }]}
      >
        {isMobile ? (
          <MobileDatePicker title={t("Work date")} />
        ) : (
          <DatePicker className="w-full" suffixIcon={<CalendarDays size={16} />} />
        )}
      </Form.Item>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Form.Item
          name="startTime"
          label={t("Start Time")}
          rules={[{ required: true, message: t("Select start time") }]}
        >
          {isMobile ? (
            <MobileTimePicker title={t("Start time")} placeholder={t("Start")} />
          ) : (
            <TimePicker className="w-full" format="hh:mm A" use12Hours />
          )}
        </Form.Item>

        <Form.Item
          name="endTime"
          label={t("End Time")}
          dependencies={["startTime"]}
          rules={[
            { required: true, message: t("Select end time") },
            ({ getFieldValue }) => ({
              validator(_, value) {
                const start = getFieldValue("startTime");
                if (
                  !value ||
                  !start ||
                  value.hour() !== start.hour() ||
                  value.minute() !== start.minute()
                ) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(t("End time must differ from start time")));
              },
            }),
          ]}
        >
          {isMobile ? (
            <MobileTimePicker title={t("End time")} placeholder={t("End")} />
          ) : (
            <TimePicker className="w-full" format="hh:mm A" use12Hours />
          )}
        </Form.Item>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Form.Item name="breakStartTime" label={t("Break Start")}>
          {isMobile ? (
            <MobileTimePicker title={t("Break start")} placeholder={t("Optional")} />
          ) : (
            <TimePicker className="w-full" format="hh:mm A" use12Hours placeholder={t("Optional")} />
          )}
        </Form.Item>
        <Form.Item
          name="breakEndTime"
          label={t("Break End")}
          dependencies={["startTime", "endTime", "breakStartTime"]}
          rules={[({ getFieldValue }) => ({
            validator(_, value) {
              const breakStart = getFieldValue("breakStartTime");
              const start = getFieldValue("startTime");
              const end = getFieldValue("endTime");
              if (!breakStart && !value) return Promise.resolve();
              if (!breakStart || !value) {
                return Promise.reject(new Error(t("Enter both break start and break end times")));
              }
              if (!start) return Promise.resolve();

              const minutes = (time: Dayjs) => time.hour() * 60 + time.minute();
              const workStart = minutes(start);
              const breakStartMinute = minutes(breakStart) < workStart
                ? minutes(breakStart) + 1440
                : minutes(breakStart);
              const breakEndMinute = minutes(value) <= minutes(breakStart)
                ? minutes(value) + 1440
                : minutes(value);
              if (breakStartMinute < workStart || breakEndMinute <= breakStartMinute) {
                return Promise.reject(new Error(t("Break time must be after work starts")));
              }
              if (end) {
                const workEnd = minutes(end) <= workStart ? minutes(end) + 1440 : minutes(end);
                if (breakEndMinute > workEnd) {
                  return Promise.reject(new Error(t("Break time must finish before work ends")));
                }
              }
              return Promise.resolve();
            },
          })]}
        >
          {isMobile ? (
            <MobileTimePicker title={t("Break end")} placeholder={t("Optional")} />
          ) : (
            <TimePicker className="w-full" format="hh:mm A" use12Hours placeholder={t("Optional")} />
          )}
        </Form.Item>
      </div>

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Form.Item name="projects" label={t("Projects")}>
          {isMobile ? (
            <MobileMultiSelect
              title={t("Projects")}
              allowClear
              placeholder={t("Select a project")}
              options={projectOptions}
              loading={projectsLoading}
            />
          ) : (
            <Select
              mode="multiple"
              maxTagCount="responsive"
              allowClear
              placeholder={t("Select a project")}
              options={projectOptions}
              loading={projectsLoading}
            />
          )}
        </Form.Item>

        <Form.Item name="task" label={t("Task")}>
          <Input placeholder={t("Enter task")} enterKeyHint="next" allowClear />
        </Form.Item>
      </div>

      <Form.Item name="note" label={t("Description")}>
        <Input.TextArea
          autoSize={{ minRows: 2, maxRows: 6 }}
          placeholder={t("Enter description")}
          enterKeyHint="done"
        />
      </Form.Item>

      <Form.Item name="dayType" label={t("Day type")}>
        <Radio.Group
          optionType="button"
          size="small"
          buttonStyle="solid"
          options={[
            { value: "NORMAL", label: t("Normal day") },
            { value: "NORMAL_HOLIDAY", label: t("Normal holiday") },
            { value: "SPECIAL_DAY", label: t("Special day") },
          ]}
          className="flex flex-wrap"
        />
      </Form.Item>

      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <Form.Item name="bookingStatus" label={t("Booking status")} rules={[{ required: true }]}>
          {isMobile ? (
            <MobileSelect
              title={t("Booking status")}
              options={[
                { value: "PENDING", label: t("Pending") },
                { value: "BOOKED", label: t("Booked") },
                { value: "CANCELLED", label: t("Cancelled") },
              ]}
            />
          ) : (
            <Select options={[
              { value: "PENDING", label: t("Pending") },
              { value: "BOOKED", label: t("Booked") },
              { value: "CANCELLED", label: t("Cancelled") },
            ]} />
          )}
        </Form.Item>
        <Form.Item name="submitStatus" label={t("Submit status")} rules={[{ required: true }]}>
          {isMobile ? (
            <MobileSelect
              title={t("Submit status")}
              options={[
                { value: "NOT_SUBMITTED", label: t("Not submitted") },
                { value: "SUBMITTED", label: t("Submitted") },
                { value: "APPROVED", label: t("Approved") },
                { value: "REJECTED", label: t("Rejected") },
              ]}
            />
          ) : (
            <Select options={[
              { value: "NOT_SUBMITTED", label: t("Not submitted") },
              { value: "SUBMITTED", label: t("Submitted") },
              { value: "APPROVED", label: t("Approved") },
              { value: "REJECTED", label: t("Rejected") },
            ]} />
          )}
        </Form.Item>
      </div>
    </Form>
  );
}
