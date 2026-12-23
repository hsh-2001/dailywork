"use client";

import { useMemo, useState } from "react";
import { Input } from "antd";
import { Picker } from "antd-mobile";
import { ChevronDown, X } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

export interface MobileSelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

interface MobileSelectProps<T extends string | number = string> {
  value?: T | null;
  onChange?: (value: T | undefined) => void;
  options: MobileSelectOption<T>[];
  placeholder?: string;
  title?: string;
  allowClear?: boolean;
  loading?: boolean;
  disabled?: boolean;
}

export default function MobileSelect<T extends string | number = string>({
  value,
  onChange,
  options,
  placeholder = "Select",
  title,
  allowClear = false,
  loading = false,
  disabled = false,
}: MobileSelectProps<T>) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const selected = options.find((option) => option.value === value);
  const columns = useMemo(
    () => [options.map((option) => ({ label: t(option.label), value: String(option.value) }))],
    [options, t],
  );

  return (
    <>
      <Input
        readOnly
        size="large"
        disabled={disabled}
        placeholder={t(placeholder)}
        value={selected ? t(selected.label) : ""}
        suffix={
          <span className="flex items-center gap-1">
            {allowClear && value != null && (
              <button
                type="button"
                aria-label={`${t("Clear")} ${title ? t(title).toLowerCase() : t("selection")}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onChange?.(undefined);
                }}
                className="flex size-6 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
            <ChevronDown size={16} className="text-gray-400" aria-hidden="true" />
          </span>
        }
        onClick={() => {
          if (!disabled && !loading) setVisible(true);
        }}
        className="cursor-pointer"
      />
      <Picker
        title={title ? t(title) : undefined}
        cancelText={t("Cancel")}
        confirmText={t("Confirm")}
        columns={columns}
        visible={visible}
        loading={loading}
        value={value == null ? [] : [String(value)]}
        onClose={() => setVisible(false)}
        onConfirm={(next) => {
          const selectedValue = next[0];
          const option = options.find((item) => String(item.value) === selectedValue);
          if (option) onChange?.(option.value);
        }}
      />
    </>
  );
}
