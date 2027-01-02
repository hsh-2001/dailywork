"use client";

import { useEffect, useRef, useState } from "react";
import { App as AntdApp, Button, DatePicker, Form, Input, InputNumber, Segmented, Select, Upload } from "antd";
import type { UploadProps } from "antd";
import dayjs from "dayjs";
import { Mic, MicOff, Paperclip } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";
import MobileDatePicker from "@/components/MobileDatePicker";
import { KHR_PER_USD, PAYMENT_METHODS, type ExpenseCurrency, type SpendingCategory } from "./spending-data";
import type { ExpenseFormValues } from "./expense-form";

type SpeechResultEvent = {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type SpeechErrorEvent = { error: string };

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type ExpenseFormFieldsProps = {
  currency: ExpenseCurrency;
  categories: SpendingCategory[];
  beforeReceiptUpload: NonNullable<UploadProps["beforeUpload"]>;
  isMobile: boolean;
  recentTitles: string[];
  isLoadingRecentTitles: boolean;
  recentTitlesError: boolean;
  existingReceiptUrl?: string;
};

export default function ExpenseFormFields({
  currency,
  categories,
  beforeReceiptUpload,
  isMobile,
  recentTitles,
  isLoadingRecentTitles,
  recentTitlesError,
  existingReceiptUrl,
}: ExpenseFormFieldsProps) {
  const { message } = AntdApp.useApp();
  const { language, t } = useLanguage();
  const form = Form.useFormInstance<ExpenseFormValues>();
  const selectedReceiptFile = Form.useWatch("receipt", form)?.[0]?.originFileObj;
  const [localReceiptUrl, setLocalReceiptUrl] = useState<string>();
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const locale = language === "km" ? "km-KH" : "en-US";
  const equivalent = Form.useWatch("amount", form);
  const convertedAmount = typeof equivalent === "number" && equivalent > 0
    ? currency === "KHR"
      ? `≈ ${new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(equivalent / KHR_PER_USD)} USD`
      : `≈ ${new Intl.NumberFormat(locale).format(Math.round(equivalent * KHR_PER_USD))} KHR`
    : null;

  useEffect(() => {
    if (!selectedReceiptFile) {
      setLocalReceiptUrl(undefined);
      return;
    }
    const url = URL.createObjectURL(selectedReceiptFile);
    setLocalReceiptUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedReceiptFile]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
  }, []);

  const toggleVoiceInput = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const browser = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition) {
      message.error(t("Voice input is not supported in this browser."));
      return;
    }

    const recognition = new Recognition();
    recognition.lang = language === "km" ? "km-KH" : "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length }, (_, index) => event.results[index])
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript.trim())
        .filter(Boolean)
        .join(" ");
      if (transcript) {
        const currentName = form.getFieldValue("name") ?? "";
        form.setFieldValue("name", [currentName.trim(), transcript].filter(Boolean).join(" ").slice(0, 80));
      }
    };
    recognition.onerror = () => {
      recognitionRef.current = null;
      setIsListening(false);
      message.error(t("Voice input failed. Check microphone permission and try again."));
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      message.error(t("Voice input failed. Check microphone permission and try again."));
    }
  };

  const resetDateTime = () => {
    const now = dayjs();
    form.setFieldsValue({ date: now, time: now.format("HH:mm") });
  };
  const pairClassName = `grid min-w-0 gap-x-4 ${isMobile ? "grid-cols-1" : "grid-cols-2"}`;

  const categoryOptions = categories.map(({ id, label, isActive }) => ({
    value: id,
    label: isActive ? label : `${label} (${t("Archived")})`,
  }));

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden overscroll-contain pr-1">
      <div className={pairClassName}>
        <Form.Item name="transactionType" label={t("Transaction type")} rules={[{ required: true }]}>
          <Segmented
            block
            className="w-full"
            options={[
              { label: t("Expense"), value: "OUTCOME" },
              { label: t("Income"), value: "INCOME" },
            ]}
          />
        </Form.Item>

        <Form.Item label={t("Amount")} required>
          <div
            className="grid w-full min-w-0 grid-cols-[104px_minmax(0,1fr)] items-start gap-2"
            style={{ gridTemplateColumns: "104px minmax(0, 1fr)" }}
          >
            <Form.Item name="currency" noStyle rules={[{ required: true }]}>
              <Segmented
                aria-label={t("Currency")}
                block
                options={[
                  { value: "USD", label: "$" },
                  { value: "KHR", label: "៛" },
                ]}
              />
            </Form.Item>
            <Form.Item
              name="amount"
              noStyle
              rules={[
                { required: true, message: t("Enter an amount.") },
                {
                  validator: (_, value: unknown) =>
                    typeof value === "number" && Number.isFinite(value) && value > 0 &&
                    (currency === "USD" || Number.isInteger(value))
                      ? Promise.resolve()
                      : Promise.reject(new Error(
                        currency === "KHR"
                          ? "Enter a whole amount greater than zero for KHR."
                          : t("Amount must be greater than zero."),
                      )),
                },
              ]}
            >
              <InputNumber
                aria-label={t("Amount")}
                min={currency === "USD" ? 0.01 : 1}
                max={1_000_000}
                precision={currency === "USD" ? 2 : 0}
                step={currency === "USD" ? 0.01 : 1}
                inputMode={currency === "USD" ? "decimal" : "numeric"}
                controls={false}
                className="w-full"
                style={{ width: "100%" }}
                placeholder={t("Amount")}
              />
            </Form.Item>
          </div>
          {convertedAmount && <div className="mt-1 text-xs text-slate-500">{convertedAmount}</div>}
        </Form.Item>
      </div>

      <Form.Item
        label={t("Transaction name")}
        extra={recentTitlesError
          ? t("Unable to load recent transaction titles.")
          : isLoadingRecentTitles
            ? t("Loading recent transaction titles...")
            : recentTitles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {recentTitles.slice(0, 5).map((title) => (
                  <button
                    type="button"
                    key={title}
                    onClick={() => form.setFieldValue("name", title)}
                    className="max-w-full truncate rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 hover:border-indigo-200 hover:text-indigo-700"
                  >
                    {title}
                  </button>
                ))}
              </div>
            )}
      >
        <div className="flex min-w-0 gap-2">
          <Form.Item
            name="name"
            noStyle
            rules={[{ required: true, whitespace: true, message: t("Enter a transaction name.") }]}
          >
            <Input className="min-w-0 flex-1" maxLength={80} placeholder={t("Transaction name")} />
          </Form.Item>
          <Button
            type={isListening ? "primary" : "default"}
            aria-label={isListening ? t("Stop voice input") : t("Start voice input")}
            icon={isListening ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
            onClick={toggleVoiceInput}
          />
        </div>
      </Form.Item>

      <div className={pairClassName}>
        <Form.Item name="category" label={t("Category")} rules={[{ required: true }]}>
          <Select options={categoryOptions} showSearch optionFilterProp="label" />
        </Form.Item>
        <Form.Item name="paymentMethod" label={t("Payment method")} rules={[{ required: true }]}>
          <Select options={PAYMENT_METHODS.map((method) => ({ value: method, label: method }))} />
        </Form.Item>
      </div>

      <div className={pairClassName}>
        <Form.Item
          name="date"
          label={<span id="expense-date-label">{t("Date")}</span>}
          rules={[{ required: true, message: t("Choose a date.") }]}
          extra={
            <Button type="link" size="small" className="px-0" onClick={resetDateTime}>
              {t("Today")}
            </Button>
          }
        >
          {isMobile
            ? <MobileDatePicker title={t("Date")} ariaLabelledBy="expense-date-label" />
            : <DatePicker className="w-full" format="MMM D, YYYY" />}
        </Form.Item>
        <Form.Item name="time" label={t("Time")}>
          <Input type="time" step={60} />
        </Form.Item>
      </div>

      <div className={pairClassName}>
        <Form.Item name="note" label={t("Note")}>
          <Input.TextArea rows={2} maxLength={240} placeholder={t("Add a note")} showCount />
        </Form.Item>
        <Form.Item
          name="receipt"
          label={t("Receipt")}
          extra="PNG, JPEG, WebP, PDF (max 1 MB)"
          valuePropName="fileList"
          getValueFromEvent={(event: { fileList: ExpenseFormValues["receipt"] }) => event.fileList?.slice(-1)}
        >
          <Upload
            accept="image/png,image/jpeg,image/webp,application/pdf"
            maxCount={1}
            listType="text"
            beforeUpload={beforeReceiptUpload}
            className="w-full"
          >
            <Button block icon={<Paperclip size={16} aria-hidden="true" />}>
              {t("Attach receipt")}
            </Button>
          </Upload>
          {(localReceiptUrl || (existingReceiptUrl && !selectedReceiptFile)) && (
            <a
              href={localReceiptUrl ?? existingReceiptUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-sm font-medium text-indigo-600 underline underline-offset-2 hover:text-indigo-800"
            >
              {t("View receipt")}
            </a>
          )}
        </Form.Item>
      </div>
    </div>
  );
}
