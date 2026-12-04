"use client";

import { useMemo, useState } from "react";
import { Input } from "antd";
import { Picker } from "antd-mobile";
import dayjs, { Dayjs } from "dayjs";
import { Clock } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

interface MobileTimePickerProps {
  value?: Dayjs | null;
  onChange?: (value: Dayjs | null) => void;
  placeholder?: string;
  title?: string;
  timeSuffix?: string;
  /** Minute wheel step. 5 is quick to scroll; the current value's minute is always kept. */
  minuteStep?: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function MobileTimePicker({
  value,
  onChange,
  placeholder = "Select time",
  title,
  timeSuffix,
  minuteStep = 5,
}: MobileTimePickerProps) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);

  const hours = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({ label: pad(i + 1), value: pad(i + 1) })),
    [],
  );
  const periods = useMemo(() => [
    { label: "AM", value: "AM" },
    { label: "PM", value: "PM" },
  ], []);

  const minutes = useMemo(() => {
    const set = new Set<number>();
    for (let m = 0; m < 60; m += minuteStep) set.add(m);
    // Editing a record saved with e.g. 08:07 must still show 07 on the wheel
    if (value) set.add(dayjs(value).minute());
    return [...set]
      .sort((a, b) => a - b)
      .map((m) => ({ label: pad(m), value: pad(m) }));
  }, [minuteStep, value]);

  const pickerValue = value
    ? [
        pad((dayjs(value).hour() % 12) || 12),
        pad(dayjs(value).minute()),
        dayjs(value).hour() >= 12 ? "PM" : "AM",
      ]
    : ["09", "00", "AM"];

  return (
    <>
      <Input
        readOnly
        size="large"
        placeholder={t(placeholder)}
        value={value ? dayjs(value).format("hh:mm A") : ""}
        suffix={
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            {timeSuffix && <span className="text-sm text-slate-500">{timeSuffix}</span>}
            <Clock size={16} className="text-gray-400" />
          </span>
        }
        onClick={() => setVisible(true)}
        className="cursor-pointer"
      />
      <Picker
        title={title ? t(title) : undefined}
        columns={[hours, minutes, periods]}
        visible={visible}
        value={pickerValue}
        onClose={() => setVisible(false)}
        onConfirm={(v) => {
          const [hourValue, minuteValue, period] = v;
          let hour = Number(hourValue) % 12;
          if (period === "PM") hour += 12;
          onChange?.(dayjs().hour(hour).minute(Number(minuteValue)).second(0).millisecond(0));
        }}
      />
    </>
  );
}
