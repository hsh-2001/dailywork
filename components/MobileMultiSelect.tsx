"use client";

import { useState } from "react";
import { Input } from "antd";
import { CheckList, Popup } from "antd-mobile";
import { ChevronDown, X } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

export interface MobileMultiSelectOption {
  value: string;
  label: string;
}

interface MobileMultiSelectProps {
  value?: string[];
  onChange?: (value: string[]) => void;
  options: MobileMultiSelectOption[];
  placeholder?: string;
  title?: string;
  allowClear?: boolean;
  loading?: boolean;
  disabled?: boolean;
}

export default function MobileMultiSelect({
  value = [],
  onChange,
  options,
  placeholder = "Select",
  title,
  allowClear = false,
  loading = false,
  disabled = false,
}: MobileMultiSelectProps) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const displayValue = value
    .map((item) => options.find((option) => option.value === item)?.label ?? item)
    .map((label) => t(label))
    .join(", ");

  return (
    <>
      <Input
        readOnly
        size="large"
        disabled={disabled}
        placeholder={t(placeholder)}
        value={displayValue}
        suffix={
          <span className="flex items-center gap-1">
            {allowClear && value.length > 0 && (
              <button
                type="button"
                aria-label={`${t("Clear")} ${title ? t(title).toLowerCase() : t("selection")}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onChange?.([]);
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
      <Popup
        visible={visible}
        position="bottom"
        closeOnMaskClick
        onClose={() => setVisible(false)}
        bodyStyle={{ maxHeight: "70vh", borderRadius: "16px 16px 0 0" }}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <button type="button" className="text-sm font-medium text-slate-500" onClick={() => setVisible(false)}>
            {t("Cancel")}
          </button>
          <span className="text-sm font-semibold text-slate-900">{title ? t(title) : t("Select")}</span>
          <button type="button" className="text-sm font-semibold text-[var(--app-accent)]" onClick={() => setVisible(false)}>
            {t("Confirm")}
          </button>
        </div>
        <CheckList
          multiple
          value={value}
          onChange={(next) => onChange?.(next.map(String))}
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {options.map((option) => (
            <CheckList.Item key={option.value} value={option.value}>
              {t(option.label)}
            </CheckList.Item>
          ))}
        </CheckList>
      </Popup>
    </>
  );
}
