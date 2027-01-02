"use client";

import { AutoComplete, Button, DatePicker, Form, Input, InputNumber, Radio, Select, Upload } from "antd";
import type { UploadProps } from "antd";
import { Paperclip } from "lucide-react";
import { PAYMENT_METHODS, type ExpenseCurrency, type SpendingCategory } from "./spending-data";
import type { ExpenseFormValues } from "./expense-form";
import { useLanguage } from "@/i18n/LanguageProvider";
import MobileDatePicker from "@/components/MobileDatePicker";
import MobileSelect from "@/components/MobileSelect";

type ExpenseFormFieldsProps = {
  currency: ExpenseCurrency;
  categories: SpendingCategory[];
  beforeReceiptUpload: NonNullable<UploadProps["beforeUpload"]>;
  isMobile: boolean;
  recentTitles: string[];
  isLoadingRecentTitles: boolean;
  recentTitlesError: boolean;
};

export default function ExpenseFormFields({
  currency,
  categories,
  beforeReceiptUpload,
  isMobile,
  recentTitles,
  isLoadingRecentTitles,
  recentTitlesError,
}: ExpenseFormFieldsProps) {
  const { t } = useLanguage();
  const categoryOptions = categories.map(({ id, label, isActive }) => ({
    value: id,
    label: isActive ? label : `${label} (${t("Archived")})`,
  }));
  const paymentMethodOptions = PAYMENT_METHODS.map((method) => ({ value: method, label: method }));

  return (
    <div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="transactionType"
          label={t("Transaction type")}
          rules={[{ required: true }]}
        >
          <Radio.Group optionType="button" buttonStyle="solid" size="large" className="flex w-full">
            <Radio.Button value="INCOME" className="min-h-11 flex-1 text-center">{t("Income")}</Radio.Button>
            <Radio.Button value="OUTCOME" className="min-h-11 flex-1 text-center">{t("Outcome")}</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item name="currency" label={t("Currency")} rules={[{ required: true }]}>
          <Radio.Group optionType="button" buttonStyle="solid" size="large" className="flex w-full">
            <Radio.Button value="USD" className="min-h-11 flex-1 text-center">USD · $</Radio.Button>
            <Radio.Button value="KHR" className="min-h-11 flex-1 text-center">KHR · ៛</Radio.Button>
          </Radio.Group>
        </Form.Item>
      </div>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="amount"
          label={`${t("Amount")} (${currency})`}
          className="min-w-0 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3"
          rules={[
            { required: true, message: t("Enter an amount.") },
            {
              validator: (_, value: unknown) =>
                typeof value === "number" &&
                Number.isFinite(value) &&
                value > 0 &&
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
            min={currency === "USD" ? 0.01 : 1}
            max={1_000_000}
            precision={currency === "USD" ? 2 : 0}
            step={currency === "USD" ? 0.01 : 1}
            inputMode={currency === "USD" ? "decimal" : "numeric"}
            size="large"
            prefix={currency === "USD" ? "$" : "៛"}
            className="w-full! [&_.ant-input-number-input]:text-lg! [&_.ant-input-number-input]:font-semibold!"
          />
        </Form.Item>

        <Form.Item
          name="name"
          label={t("Transaction name")}
          extra={recentTitlesError
            ? t("Unable to load recent transaction titles.")
            : isLoadingRecentTitles
              ? t("Loading recent transaction titles...")
              : recentTitles.length > 0
                ? t("Select a recent title or enter a new one.")
                : undefined}
          rules={[{ required: true, whitespace: true, message: t("Enter a transaction name.") }]}
        >
          <AutoComplete
            options={recentTitles.map((title) => ({ value: title }))}
            filterOption={(input, option) => (option?.value ?? "").toLowerCase().includes(input.toLowerCase())}
          >
            <Input size="large" maxLength={80} placeholder={t("e.g. Weekly groceries")} />
          </AutoComplete>
        </Form.Item>

        <Form.Item name="category" label={t("Category")} rules={[{ required: true }]}>
          {isMobile ? (
            <MobileSelect title={t("Category")} options={categoryOptions} />
          ) : (
            <Select size="large" className="w-full" options={categoryOptions} />
          )}
        </Form.Item>

        <Form.Item name="paymentMethod" label={t("Payment method")} rules={[{ required: true }]}>
          {isMobile ? (
            <MobileSelect title={t("Payment method")} options={paymentMethodOptions} />
          ) : (
            <Select size="large" className="w-full" options={paymentMethodOptions} />
          )}
        </Form.Item>

        <Form.Item name="date" label={t("Date")} rules={[{ required: true, message: t("Choose a date.") }]}>
          {isMobile ? (
            <MobileDatePicker title={t("Date")} />
          ) : (
            <DatePicker size="large" className="w-full" format="MMM D, YYYY" />
          )}
        </Form.Item>

        <Form.Item name="time" label={t("Time")}>
          <Input type="time" size="large" step={60} />
        </Form.Item>

        <Form.Item
          name="receipt"
          label={t("Receipt (optional)")}
          valuePropName="fileList"
          getValueFromEvent={(event: { fileList: ExpenseFormValues["receipt"] }) => event.fileList?.slice(-1)}
        >
          <Upload
            accept="image/png,image/jpeg,image/webp,application/pdf"
            maxCount={1}
            beforeUpload={beforeReceiptUpload}
          >
            <Button size="large" icon={<Paperclip size={15} />}>{t("Attach receipt")}</Button>
          </Upload>
          <p className="mt-1 text-xs text-slate-400">PNG, JPEG, WebP, or PDF up to 1 MB.</p>
        </Form.Item>

        <Form.Item name="note" label={t("Note")}>
          <Input.TextArea rows={2} maxLength={240} placeholder={t("Add a note (optional)")} showCount />
        </Form.Item>
      </div>
    </div>
  );
}
