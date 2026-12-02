"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, App, Button, Card, Checkbox, Col, DatePicker, Divider, Empty, Flex, Form, Grid, Input, Modal, Popconfirm, Radio, Row, Select, Skeleton, Space, Switch, Tag, TimePicker, Typography } from "antd";
import { Bell, Clock3, Pencil, Plus, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { APP_TZ } from "@/utils/datetime";
import { CUSTOM_SCHEDULE_ICONS, DEFAULT_CUSTOM_SCHEDULE_ICON, type CustomScheduleIcon } from "@/utils/custom-schedule-icons";
import TelegramMessageInput from "@/components/TelegramMessageInput";
import MobileDatePicker from "@/components/MobileDatePicker";
import MobileTimePicker from "@/components/MobileTimePicker";
import { useLanguage } from "@/i18n/LanguageProvider";

type CustomSchedule = {
  id: number;
  title: string;
  icon: CustomScheduleIcon;
  description: string;
  scheduledTime: string;
  scheduleDate: string | null;
  repeatIntervalMinutes: number | null;
  repeatUntilTime: string | null;
  daysOfWeek: number[];
  notificationEnabled: boolean;
  doneButtonEnabled: boolean;
  enabled: boolean;
  lastTriggeredOn: string | null;
  completedOn: string | null;
};

type ScheduleDraft = Omit<CustomSchedule, "id" | "lastTriggeredOn" | "completedOn">;
type RepeatPreset = "once" | "daily" | "weekdays" | "weekends" | "custom" | "interval";

const DAYS = [
  { value: 1, label: "Mon", fullLabel: "Monday" },
  { value: 2, label: "Tue", fullLabel: "Tuesday" },
  { value: 3, label: "Wed", fullLabel: "Wednesday" },
  { value: 4, label: "Thu", fullLabel: "Thursday" },
  { value: 5, label: "Fri", fullLabel: "Friday" },
  { value: 6, label: "Sat", fullLabel: "Saturday" },
  { value: 7, label: "Sun", fullLabel: "Sunday" },
];
const DAILY_DAYS = [1, 2, 3, 4, 5, 6, 7];
const WEEKDAY_DAYS = [1, 2, 3, 4, 5];
const WEEKEND_DAYS = [6, 7];
const EMPTY_DRAFT: ScheduleDraft = {
  title: "",
  icon: DEFAULT_CUSTOM_SCHEDULE_ICON,
  description: "",
  scheduledTime: "09:00",
  scheduleDate: null,
  repeatIntervalMinutes: null,
  repeatUntilTime: null,
  daysOfWeek: DAILY_DAYS,
  notificationEnabled: true,
  doneButtonEnabled: false,
  enabled: true,
};
const { Text, Title } = Typography;
const neutralTagStyle = { background: "#f1f5f9", color: "#475569" };

function getRepeatPreset(days: number[]): RepeatPreset {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === DAILY_DAYS.length && sorted.every((day, i) => day === DAILY_DAYS[i])) return "daily";
  if (sorted.length === WEEKDAY_DAYS.length && sorted.every((day, i) => day === WEEKDAY_DAYS[i])) return "weekdays";
  if (sorted.length === WEEKEND_DAYS.length && sorted.every((day, i) => day === WEEKEND_DAYS[i])) return "weekends";
  return "custom";
}

function formatDays(days: number[], translate: (text: string) => string = (text) => text) {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return "Every day";
  if (sorted.length === 5 && sorted.every((day, i) => day === WEEKDAY_DAYS[i])) return "Weekdays";
  if (sorted.length === 2 && sorted.every((day, i) => day === WEEKEND_DAYS[i])) return "Weekends";
  return sorted.map((day) => {
    const label = DAYS.find((item) => item.value === day)?.label;
    return label ? translate(label) : "";
  }).filter(Boolean).join(", ");
}

function getTimeOfDay(time: string) {
  const hour = Number(time.slice(0, 2));
  if (hour >= 5 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 17) return "Afternoon";
  if (hour >= 17 && hour < 21) return "Evening";
  return "Night";
}

async function readResponse(response: Response) {
  const result = await response.json().catch(() => null) as { message?: string; data?: unknown } | null;
  if (!response.ok) throw new Error(result?.message || "Unable to save this schedule.");
  return result?.data;
}

async function fetchSchedules(): Promise<CustomSchedule[]> {
  const data = await readResponse(await fetch("/api/v1/custom-schedules"));
  return Array.isArray(data) ? data as CustomSchedule[] : [];
}

function hasDuplicate(candidate: ScheduleDraft, schedules: CustomSchedule[], excludeId?: number) {
  const candidateDays = [...candidate.daysOfWeek].sort((a, b) => a - b);
  return schedules.some((schedule) =>
    schedule.id !== excludeId &&
    schedule.title.trim().toLocaleLowerCase() === candidate.title.trim().toLocaleLowerCase() &&
    schedule.scheduledTime === candidate.scheduledTime &&
    schedule.scheduleDate === candidate.scheduleDate &&
    schedule.repeatIntervalMinutes === candidate.repeatIntervalMinutes &&
    schedule.repeatUntilTime === candidate.repeatUntilTime &&
    schedule.daysOfWeek.length === candidateDays.length &&
    [...schedule.daysOfWeek].sort((a, b) => a - b).every((day, index) => day === candidateDays[index]),
  );
}

export default function CustomSchedulesPanel() {
  const { notification } = App.useApp();
  const { t } = useLanguage();
  const screens = Grid.useBreakpoint();
  // Match the OT work log: use wheel pickers only after the mobile breakpoint is known.
  const isMobile = screens.md === false;
  const [schedules, setSchedules] = useState<CustomSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ScheduleDraft>(EMPTY_DRAFT);
  const [repeatPreset, setRepeatPreset] = useState<RepeatPreset>("daily");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyScheduleId, setBusyScheduleId] = useState<number | null>(null);

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await readResponse(await fetch("/api/v1/custom-schedules"));
      setSchedules(Array.isArray(data) ? data as CustomSchedule[] : []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load your schedules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSchedules()
      .then((data) => {
        if (active) setSchedules(data);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Unable to load your schedules.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const sortedSchedules = useMemo(() => [...schedules].sort((a, b) =>
    a.scheduledTime.localeCompare(b.scheduledTime) || a.title.localeCompare(b.title),
  ), [schedules]);

  const openCreate = () => {
    setEditingId(null);
    setDraft({ ...EMPTY_DRAFT, daysOfWeek: [...DAILY_DAYS] });
    setRepeatPreset("daily");
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (schedule: CustomSchedule) => {
    setEditingId(schedule.id);
    setDraft({
      title: schedule.title,
      icon: schedule.icon || DEFAULT_CUSTOM_SCHEDULE_ICON,
      description: schedule.description,
      scheduledTime: schedule.scheduledTime,
      scheduleDate: schedule.scheduleDate,
      repeatIntervalMinutes: schedule.repeatIntervalMinutes,
      repeatUntilTime: schedule.repeatUntilTime,
      daysOfWeek: [...schedule.daysOfWeek],
      notificationEnabled: schedule.notificationEnabled,
      doneButtonEnabled: schedule.doneButtonEnabled,
      enabled: schedule.enabled,
    });
    setRepeatPreset(schedule.scheduleDate ? "once" : schedule.repeatIntervalMinutes ? "interval" : getRepeatPreset(schedule.daysOfWeek));
    setFormError("");
    setModalOpen(true);
  };

  const saveSchedule = async () => {
    const title = draft.title.trim();
    if (!title) return setFormError("Enter a schedule name.");
    if (!draft.scheduledTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.scheduledTime)) {
      return setFormError("Choose a valid schedule time.");
    }
    if (repeatPreset === "once" && !draft.scheduleDate) return setFormError("Choose a schedule date.");
    if (repeatPreset === "interval" && (!draft.repeatIntervalMinutes || !draft.repeatUntilTime)) return setFormError("Choose an interval and end time.");
    if (repeatPreset === "interval" && draft.repeatUntilTime! <= draft.scheduledTime) return setFormError("The end time must be later than the start time.");
    if (!draft.scheduleDate && !draft.daysOfWeek.length) return setFormError("Select at least one day.");
    if (draft.scheduleDate && draft.scheduleDate < dayjs().tz(APP_TZ).format("YYYY-MM-DD")) {
      return setFormError("Choose today or a future date.");
    }
    if (hasDuplicate({ ...draft, title }, schedules, editingId ?? undefined)) {
      return setFormError("A schedule with this name, time, and date or repeat days already exists.");
    }

    setSaving(true);
    setFormError("");
    try {
      const response = await fetch(editingId === null
        ? "/api/v1/custom-schedules"
        : `/api/v1/custom-schedules/${editingId}`, {
        method: editingId === null ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, title, description: draft.description.trim() }),
      });
      const saved = await readResponse(response) as CustomSchedule;
      setSchedules((current) => editingId === null
        ? [...current, saved]
        : current.map((schedule) => schedule.id === saved.id ? saved : schedule));
      setModalOpen(false);
      notification.success({
        title: editingId === null ? "Schedule created" : "Schedule updated",
        placement: "topRight",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save this schedule.";
      setFormError(message);
      notification.error({ title: message, placement: "topRight" });
    } finally {
      setSaving(false);
    }
  };

  const toggleSchedule = async (schedule: CustomSchedule, enabled: boolean) => {
    setBusyScheduleId(schedule.id);
    try {
      const response = await fetch(`/api/v1/custom-schedules/${schedule.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...schedule, enabled }),
      });
      const saved = await readResponse(response) as CustomSchedule;
      setSchedules((current) => current.map((item) => item.id === saved.id ? saved : item));
      notification.success({
        title: enabled ? "Schedule enabled" : "Schedule disabled",
        placement: "topRight",
      });
    } catch (error) {
      notification.error({
        title: error instanceof Error ? error.message : "Unable to update this schedule.",
        placement: "topRight",
      });
    } finally {
      setBusyScheduleId(null);
    }
  };

  const deleteSchedule = async (schedule: CustomSchedule) => {
    setBusyScheduleId(schedule.id);
    try {
      await readResponse(await fetch(`/api/v1/custom-schedules/${schedule.id}`, { method: "DELETE" }));
      setSchedules((current) => current.filter((item) => item.id !== schedule.id));
      notification.success({ title: "Schedule deleted", placement: "topRight" });
    } catch (error) {
      notification.error({
        title: error instanceof Error ? error.message : "Unable to delete this schedule.",
        placement: "topRight",
      });
    } finally {
      setBusyScheduleId(null);
    }
  };

  const changeRepeatPreset = (preset: RepeatPreset) => {
    setRepeatPreset(preset);
    if (preset === "once") {
      setDraft((current) => ({ ...current, scheduleDate: dayjs().tz(APP_TZ).format("YYYY-MM-DD"), repeatIntervalMinutes: null, repeatUntilTime: null, daysOfWeek: [] }));
    } else if (preset === "interval") {
      setDraft((current) => ({ ...current, scheduleDate: null, repeatIntervalMinutes: current.repeatIntervalMinutes ?? 60, repeatUntilTime: current.repeatUntilTime ?? "17:00", daysOfWeek: current.daysOfWeek.length ? current.daysOfWeek : [...DAILY_DAYS] }));
    } else if (preset === "daily") {
      setDraft((current) => ({ ...current, scheduleDate: null, repeatIntervalMinutes: null, repeatUntilTime: null, daysOfWeek: [...DAILY_DAYS] }));
    } else if (preset === "weekdays") {
      setDraft((current) => ({ ...current, scheduleDate: null, repeatIntervalMinutes: null, repeatUntilTime: null, daysOfWeek: [...WEEKDAY_DAYS] }));
    } else if (preset === "weekends") {
      setDraft((current) => ({ ...current, scheduleDate: null, repeatIntervalMinutes: null, repeatUntilTime: null, daysOfWeek: [...WEEKEND_DAYS] }));
    } else {
      setDraft((current) => ({
        ...current,
        scheduleDate: null,
        repeatIntervalMinutes: null,
        repeatUntilTime: null,
        daysOfWeek: current.daysOfWeek.length ? current.daysOfWeek : [...DAILY_DAYS],
      }));
    }
  };

  const selectedDaysLabel = formatDays(draft.daysOfWeek, t);
  const repeatDescription: Record<RepeatPreset, string> = {
    once: t("Send once on the date you choose, then pause this schedule."),
    daily: t("Send every day at the selected time."),
    weekdays: t("Send Monday through Friday."),
    weekends: t("Send on Saturday and Sunday."),
    custom: t("Choose the days of the week for this routine."),
    interval: t("Repeat from the scheduled time through the end time on selected days."),
  };

  return (
    <Space orientation="vertical" size={16} style={{ display: "flex", width: "100%", minWidth: 0 }}>
      <Card variant="borderless" style={{ borderRadius: 20 }}>
        <Flex wrap="wrap" justify="space-between" align="center" gap={16}>
          <Flex vertical gap={8}>
            <Title level={4} style={{ margin: 0 }}>{t("Your routines")}</Title>
            <Text type="secondary">{t("Build reminders around the activities that make your day work better.")}</Text>
            {!loading && !loadError && (
              <Space size={8} wrap>
                <Tag variant="filled" style={neutralTagStyle}>{schedules.length} {t(schedules.length === 1 ? "schedule" : "schedules")}</Tag>
                <Tag variant="filled" style={neutralTagStyle}>
                  {schedules.filter((schedule) => schedule.enabled).length} {t("active")}
                </Tag>
              </Space>
            )}
          </Flex>
          <Button type="primary" size="middle" icon={<Plus size={16} />} onClick={openCreate}>{t("Add schedule")}</Button>
        </Flex>
      </Card>

      {loadError && <Alert type="error" showIcon title={t("Schedules could not load")} description={loadError} action={<Button size="middle" onClick={() => void loadSchedules()}>{t("Retry")}</Button>} />}

      {loading ? (
        <Card variant="borderless" style={{ borderRadius: 20 }}><Skeleton active paragraph={{ rows: 4 }} /></Card>
      ) : sortedSchedules.length === 0 ? (
        <Card variant="borderless" style={{ borderRadius: 20 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t("No custom schedules yet. Add a routine to create your first reminder.")}
          >
            <Button type="primary" size="middle" icon={<Plus size={16} />} onClick={openCreate}>{t("Add your first schedule")}</Button>
          </Empty>
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {sortedSchedules.map((schedule) => (
            <Col key={schedule.id} xs={24} lg={12}>
              <Card variant="borderless" styles={{ body: { padding: 20 } }} style={{ borderRadius: 20, height: "100%", opacity: schedule.enabled ? 1 : 0.72 }}>
                <Flex align="flex-start" justify="space-between" gap={12}>
                  <Flex align="flex-start" gap={12} style={{ minWidth: 0 }}>
                    <span style={{ display: "inline-flex", flexShrink: 0, alignItems: "center", justifyContent: "center", width: 42, height: 42, borderRadius: 14, background: "#f1f5f9", color: "#475569" }}>
                      <span aria-hidden="true" style={{ fontSize: 22, lineHeight: 1 }}>{schedule.icon || DEFAULT_CUSTOM_SCHEDULE_ICON}</span>
                    </span>
                    <Flex vertical gap={4} style={{ minWidth: 0 }}>
                      <Text strong style={{ fontSize: 16, overflowWrap: "anywhere" }}>{schedule.title}</Text>
                      {schedule.description && <Text type="secondary" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.55 }}>{schedule.description}</Text>}
                    </Flex>
                  </Flex>
                  <Space size={4} style={{ flexShrink: 0 }}>
                    <Button type="text" size="middle" icon={<Pencil size={16} />} aria-label={`Edit ${schedule.title}`} title={`Edit ${schedule.title}`} onClick={() => openEdit(schedule)} />
                    <Popconfirm
                      title="Delete this schedule?"
                      description="This action cannot be undone."
                      okText="Delete"
                      okButtonProps={{ danger: true, size: "middle" }}
                      cancelButtonProps={{ size: "middle" }}
                      onConfirm={() => deleteSchedule(schedule)}
                    >
                      <Button type="text" size="middle" className="text-slate-500 hover:text-slate-900" icon={<Trash2 size={16} />} aria-label={`Delete ${schedule.title}`} title={`Delete ${schedule.title}`} loading={busyScheduleId === schedule.id} />
                    </Popconfirm>
                  </Space>
                </Flex>
                <Flex wrap="wrap" gap={8} style={{ marginTop: 18 }}>
                  <Tag variant="filled" icon={<Clock3 size={13} />} style={neutralTagStyle}>{schedule.scheduledTime}</Tag>
                  <Tag variant="filled" style={neutralTagStyle}>{schedule.scheduleDate ? `${t("Once")} · ${dayjs(schedule.scheduleDate).format("D MMM YYYY")}` : schedule.repeatIntervalMinutes && schedule.repeatUntilTime ? `${schedule.scheduledTime}–${schedule.repeatUntilTime} · ${t("every")} ${schedule.repeatIntervalMinutes >= 60 && schedule.repeatIntervalMinutes % 60 === 0 ? `${schedule.repeatIntervalMinutes / 60}h` : `${schedule.repeatIntervalMinutes}m`} · ${formatDays(schedule.daysOfWeek, t)}` : formatDays(schedule.daysOfWeek, t)}</Tag>
                  <Tag variant="filled" icon={<Bell size={13} />} style={neutralTagStyle}>
                    {t(schedule.notificationEnabled ? "Telegram on" : "No notification")}
                  </Tag>
                  <Tag variant="filled" style={neutralTagStyle}>
                    {t(schedule.enabled ? "Active" : "Inactive")}
                  </Tag>
                  {schedule.completedOn && <Tag variant="filled" color="success">{t("Done")} · {dayjs(schedule.completedOn).format("D MMM")}</Tag>}
                </Flex>
                <Divider style={{ margin: "16px 0 12px" }} />
                <Flex align="center" justify="space-between" gap={12}>
                  <Text type="secondary">{t(schedule.enabled ? "Schedule is active" : "Schedule is paused")}</Text>
                  <Switch
                    checked={schedule.enabled}
                    loading={busyScheduleId === schedule.id}
                    aria-label={`${schedule.enabled ? "Disable" : "Enable"} ${schedule.title}`}
                    onChange={(enabled) => void toggleSchedule(schedule, enabled)}
                  />
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        title={t(editingId === null ? "Add schedule" : "Edit schedule")}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => void saveSchedule()}
        okText={editingId === null ? "Create schedule" : "Save changes"}
        cancelText="Cancel"
        okButtonProps={{ size: "middle" }}
        cancelButtonProps={{ size: "middle" }}
        confirmLoading={saving}
        destroyOnHidden
        width={600}
      >
        <Form layout="vertical" style={{ marginTop: 16 }}>
          {formError && <Alert type="error" showIcon title={formError} style={{ marginBottom: 16 }} />}
          <Form.Item label={t("Schedule name")} required style={{ marginBottom: 16 }}>
            <Flex gap={8}>
              <Select
                size="middle"
                value={draft.icon}
                onChange={(icon: CustomScheduleIcon) => setDraft((current) => ({ ...current, icon }))}
                options={CUSTOM_SCHEDULE_ICONS.map((icon) => ({
                  value: icon,
                  label: <span style={{ fontSize: 20, lineHeight: 1 }}>{icon}</span>,
                }))}
                optionRender={(option) => (
                  <span style={{ display: "inline-flex", alignItems: "center", minHeight: 28, fontSize: 20 }}>
                    {option.value as string}
                  </span>
                )}
                aria-label={t("Choose a reminder icon")}
                style={{ width: 76, flexShrink: 0 }}
              />
              <Input autoFocus size="middle" maxLength={100} value={draft.title} placeholder={t("e.g. Take a short walk")} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
            </Flex>
          </Form.Item>
          <div style={{ marginBottom: 16 }}>
            <TelegramMessageInput
              label={t("Telegram message (optional)")}
              ariaLabel={t("Custom schedule Telegram message")}
              rows={4}
              value={draft.description}
              placeholder={t("Write the message to send with this routine")}
              onChange={(description) => setDraft((current) => ({ ...current, description }))}
            />
          </div>
          <Row gutter={16}>
            <Col xs={24} sm={repeatPreset === "once" ? 12 : 24}>
              <Form.Item
                label={t(repeatPreset === "interval" ? "Start time" : "Schedule time")}
                extra={repeatPreset === "interval" ? t("The first reminder is sent at this time.") : undefined}
                required
                style={{ marginBottom: 16 }}
              >
                {isMobile ? (
                  <MobileTimePicker
                    title={t("Start time")}
                    timeSuffix={draft.scheduledTime ? t(getTimeOfDay(draft.scheduledTime)) : undefined}
                    value={draft.scheduledTime ? dayjs(`2000-01-01T${draft.scheduledTime}`) : null}
                    onChange={(time) => setDraft((current) => ({ ...current, scheduledTime: time?.format("HH:mm") ?? "" }))}
                  />
                ) : (
                  <TimePicker
                    size="middle"
                    format="HH:mm"
                    allowClear={false}
                    suffixIcon={<span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#64748b", fontSize: 13 }}><span>{draft.scheduledTime ? t(getTimeOfDay(draft.scheduledTime)) : ""}</span><Clock3 size={16} /></span>}
                    value={draft.scheduledTime ? dayjs(`2000-01-01T${draft.scheduledTime}`) : null}
                    onChange={(time) => setDraft((current) => ({ ...current, scheduledTime: time?.format("HH:mm") ?? "" }))}
                    style={{ width: "100%" }}
                  />
                )}
              </Form.Item>
            </Col>
            {repeatPreset === "once" && (
              <Col xs={24} sm={12}>
                <Form.Item label={t("Schedule date")} required style={{ marginBottom: 16 }}>
                  {isMobile ? (
                    <MobileDatePicker
                      title={t("Schedule date")}
                      value={draft.scheduleDate ? dayjs.tz(draft.scheduleDate, APP_TZ) : null}
                      min={(() => { const today = dayjs().tz(APP_TZ); return new Date(today.year(), today.month(), today.date()); })()}
                      onChange={(date) => setDraft((current) => ({ ...current, scheduleDate: date?.format("YYYY-MM-DD") ?? null }))}
                    />
                  ) : (
                    <DatePicker
                      size="middle"
                      value={draft.scheduleDate ? dayjs(draft.scheduleDate) : null}
                      format="DD MMM YYYY"
                      disabledDate={(date) => date.format("YYYY-MM-DD") < dayjs().tz(APP_TZ).format("YYYY-MM-DD")}
                      onChange={(date) => setDraft((current) => ({ ...current, scheduleDate: date?.format("YYYY-MM-DD") ?? null }))}
                      style={{ width: "100%" }}
                    />
                  )}
                </Form.Item>
              </Col>
            )}
          </Row>
          {repeatPreset === "interval" && (
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  label={t("Repeat interval")}
                  extra={t("How often to send the reminder.")}
                  required
                  style={{ marginBottom: 16 }}
                >
                  <Select
                    size="middle"
                    value={draft.repeatIntervalMinutes}
                    onChange={(repeatIntervalMinutes: number) => setDraft((current) => ({ ...current, repeatIntervalMinutes }))}
                    options={[15, 30, 60, 90, 120, 180, 240].map((minutes) => ({
                      value: minutes,
                      label: minutes < 60 ? `${minutes} minutes` : `${minutes / 60} hour${minutes === 60 ? "" : "s"}`,
                    }))}
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  label={t("Stop time")}
                  extra={t("No reminders will be sent after this time.")}
                  required
                  style={{ marginBottom: 16 }}
                >
                  {isMobile ? (
                    <MobileTimePicker
                      title={t("Stop time")}
                      value={draft.repeatUntilTime ? dayjs(`2000-01-01T${draft.repeatUntilTime}`) : null}
                      onChange={(time) => setDraft((current) => ({ ...current, repeatUntilTime: time?.format("HH:mm") ?? null }))}
                    />
                  ) : (
                    <TimePicker
                      size="middle"
                      format="HH:mm"
                      allowClear={false}
                      value={draft.repeatUntilTime ? dayjs(`2000-01-01T${draft.repeatUntilTime}`) : null}
                      onChange={(time) => setDraft((current) => ({ ...current, repeatUntilTime: time?.format("HH:mm") ?? null }))}
                      style={{ width: "100%" }}
                    />
                  )}
                </Form.Item>
              </Col>
            </Row>
          )}
          <Form.Item label={t("Repeat")} style={{ marginBottom: 8 }}>
            <Radio.Group
              size="middle"
              value={repeatPreset}
              optionType="button"
              buttonStyle="solid"
              style={{ display: "flex", flexWrap: "wrap" }}
              onChange={(event) => changeRepeatPreset(event.target.value as RepeatPreset)}
            >
              <Radio.Button value="once">{t("Once")}</Radio.Button>
              <Radio.Button value="daily">{t("Daily")}</Radio.Button>
              <Radio.Button value="weekdays">{t("Weekdays")}</Radio.Button>
              <Radio.Button value="weekends">{t("Weekends")}</Radio.Button>
              <Radio.Button value="custom">{t("Custom")}</Radio.Button>
              <Radio.Button value="interval">{t("Interval")}</Radio.Button>
            </Radio.Group>
          </Form.Item>
          <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>{repeatDescription[repeatPreset]}</Text>
          {(repeatPreset === "custom" || repeatPreset === "interval") && (
            <Form.Item label={t("Days of week")} required style={{ marginBottom: 16 }}>
              <Checkbox.Group
                value={draft.daysOfWeek}
                options={DAYS.map(({ value, label }) => ({ value, label }))}
                onChange={(values) => setDraft((current) => ({
                  ...current,
                  daysOfWeek: (values as number[]).sort((a, b) => a - b),
                }))}
              />
              {!draft.daysOfWeek.length && <Text type="danger">{t("Select at least one day.")}</Text>}
            </Form.Item>
          )}
          <Card variant="outlined" styles={{ body: { padding: 16 } }}>
            <Space orientation="vertical" size={12} style={{ display: "flex" }}>
              <Flex align="center" justify="space-between" gap={16}>
                <Flex vertical>
                  <Text strong>{t("Telegram notification")}</Text>
                  <Text type="secondary">{t("Send a message at the scheduled time.")}</Text>
                </Flex>
                <Switch checked={draft.notificationEnabled} onChange={(notificationEnabled) => setDraft((current) => ({ ...current, notificationEnabled }))} />
              </Flex>
              <Divider style={{ margin: 0 }} />
              <Flex align="center" justify="space-between" gap={16}>
                <Flex vertical>
                  <Text strong>{t("Add a Done button")}</Text>
                  <Text type="secondary">{t("Let me mark this reminder done from Telegram.")}</Text>
                </Flex>
                <Switch checked={draft.doneButtonEnabled} disabled={!draft.notificationEnabled} onChange={(doneButtonEnabled) => setDraft((current) => ({ ...current, doneButtonEnabled }))} />
              </Flex>
              <Divider style={{ margin: 0 }} />
              <Flex align="center" justify="space-between" gap={16}>
                <Flex vertical>
                  <Text strong>{t("Schedule status")}</Text>
                  <Text type="secondary">{t("Inactive schedules never send notifications.")}</Text>
                </Flex>
                <Switch checked={draft.enabled} onChange={(enabled) => setDraft((current) => ({ ...current, enabled }))} />
              </Flex>
            </Space>
          </Card>
          <Text type="secondary" style={{ display: "block", marginTop: 12 }}>{t("Times use {timezone}. Turn on Telegram delivery in Settings → Telegram to receive messages.").replace("{timezone}", APP_TZ)}</Text>
          {selectedDaysLabel && <span className="sr-only">Repeats on {selectedDaysLabel}</span>}
        </Form>
      </Modal>
    </Space>
  );
}
