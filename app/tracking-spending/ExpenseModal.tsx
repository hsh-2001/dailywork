"use client";

import { useEffect } from "react";
import { App as AntdApp, Button, DatePicker, Form, Grid, Input, InputNumber, Modal, Radio, Select, Upload } from "antd";
import type { UploadChangeParam, UploadFile } from "antd/es/upload/interface";
import dayjs, { type Dayjs } from "dayjs";
import { Paperclip } from "lucide-react";
import {
  PAYMENT_METHODS,
  type Expense,
  type ExpenseCategoryId,
  type ExpenseCurrency,
  type ExpenseInput,
  type PaymentMethod,
  type SpendingCategory,
  type TransactionType,
} from "./spending-data";
import { useLanguage } from "@/i18n/LanguageProvider";
import MobileDatePicker from "@/components/MobileDatePicker";
import MobileSelect from "@/components/MobileSelect";

type ExpenseFormValues = {
  name: string;
  amount: number;
  currency: ExpenseCurrency;
  transactionType: TransactionType;
  category: ExpenseCategoryId;
  date: Dayjs;
  time: string;
  paymentMethod: PaymentMethod;
  note?: string;
  receipt?: UploadFile[];
};

const MAX_RECEIPT_SIZE_BYTES = 1_048_576;

function readReceipt(file: File, readErrorMessage: string) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error(readErrorMessage));
    };
    reader.onerror = () => reject(new Error(readErrorMessage));
    reader.readAsDataURL(file);
  });
}

type ExpenseModalProps = {
  open: boolean;
  expense: Expense | null;
  categories: SpendingCategory[];
  onClose: () => void;
  onSave: (expense: ExpenseInput) => Promise<void>;
};

export default function ExpenseModal({
  open,
  expense,
  categories,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const { message } = AntdApp.useApp();
  const { t } = useLanguage();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const [form] = Form.useForm<ExpenseFormValues>();
  const currency = Form.useWatch("currency", form) ?? "USD";
  const selectableCategories = categories.filter(
    ({ id, isActive }) => isActive || id === expense?.category,
  );

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      name: expense?.name ?? "",
      amount: expense ? expense.amountCents / 100 : undefined,
      currency: expense?.currency ?? "USD",
      transactionType: expense?.transactionType ?? "OUTCOME",
      category: expense?.category ?? categories.find(({ isActive }) => isActive)?.id ?? "food",
      date: expense ? dayjs(expense.date) : dayjs(),
      time: expense?.time ?? dayjs().format("HH:mm"),
      paymentMethod: expense?.paymentMethod ?? "Debit card",
      note: expense?.note ?? "",
      receipt: expense?.receiptName
        ? [{ uid: "saved-receipt", name: expense.receiptName, status: "done" }]
        : [],
    });
  }, [categories, expense, form, open]);

  const normalizeReceiptList = (event: UploadChangeParam) => event.fileList.slice(-1);

  const handleSave = async (values: ExpenseFormValues) => {
    const selectedReceipt = values.receipt?.[0];
    let receiptFields: Pick<ExpenseInput, "receiptDataUrl" | "receiptName"> = {};
    if (selectedReceipt?.originFileObj) {
      try {
        receiptFields = {
          receiptName: selectedReceipt.name,
          receiptDataUrl: await readReceipt(selectedReceipt.originFileObj, t("Could not read the selected receipt.")),
        };
      } catch (error) {
        message.error(error instanceof Error ? error.message : t("Could not read the selected receipt."));
        return;
      }
    } else if (expense?.receiptName && !selectedReceipt) {
      receiptFields = { receiptName: null, receiptDataUrl: null };
    }

    await onSave({
      name: values.name.trim(),
      amountCents: Math.round(values.amount * 100),
      currency: values.currency,
      transactionType: values.transactionType,
      category: values.category,
      date: values.date.format("YYYY-MM-DD"),
      time: values.time || undefined,
      paymentMethod: values.paymentMethod,
      note: values.note?.trim() || undefined,
      ...receiptFields,
    });
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={expense ? t("Edit transaction") : t("Add income or outcome")}
      footer={null}
      width={560}
      destroyOnHidden
    >
      <p className="mb-5 text-sm text-slate-500">
        {t("Enter the details of this transaction. Your records are saved to your account.")}
      </p>
      <Form form={form} layout="vertical" onFinish={handleSave} requiredMark={false}>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="transactionType"
            label={t("Transaction type")}
            rules={[{ required: true }]}
          >
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              size="large"
              style={{ display: "flex", width: "100%" }}
            >
              <Radio.Button value="INCOME" style={{ flex: 1, textAlign: "center", color: "inherit" }}>
                {t("Income")}
              </Radio.Button>
              <Radio.Button value="OUTCOME" style={{ flex: 1, textAlign: "center", color: "inherit" }}>
                {t("Outcome")}
              </Radio.Button>
            </Radio.Group>
          </Form.Item>
          <Form.Item
            name="name"
            label={t("Transaction name")}
            rules={[{ required: true, whitespace: true, message: t("Enter a transaction name.") }]}
          >
            <Input size="large" maxLength={80} placeholder={t("e.g. Weekly groceries")} />
          </Form.Item>
          <Form.Item name="currency" label={t("Currency")} rules={[{ required: true }]}>
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              size="large"
              style={{ display: "flex", width: "100%" }}
            >
              <Radio.Button value="USD" style={{ flex: 1, textAlign: "center" }}>
                USD · $
              </Radio.Button>
              <Radio.Button value="KHR" style={{ flex: 1, textAlign: "center" }}>
                KHR · ៛
              </Radio.Button>
            </Radio.Group>
          </Form.Item>
          <Form.Item
            name="amount"
            label={`${t("Amount")} (${currency})`}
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
              className="w-full!"
            />
          </Form.Item>
          <Form.Item name="category" label={t("Category")} rules={[{ required: true }]}>
            {isMobile ? (
              <MobileSelect
                title={t("Category")}
                options={selectableCategories.map(({ id, label, isActive }) => ({
                  value: id,
                  label: isActive ? label : `${label} (${t("Archived")})`,
                }))}
              />
            ) : (
              <Select
                size="large"
                options={selectableCategories.map(({ id, label, isActive }) => ({
                  value: id,
                  label: isActive ? label : `${label} (${t("Archived")})`,
                }))}
              />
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
          <Form.Item name="paymentMethod" label={t("Payment method")} rules={[{ required: true }]}>
            {isMobile ? (
              <MobileSelect
                title={t("Payment method")}
                options={PAYMENT_METHODS.map((method) => ({ value: method, label: method }))}
              />
            ) : (
              <Select
                size="large"
                options={PAYMENT_METHODS.map((method) => ({ value: method, label: method }))}
              />
            )}
          </Form.Item>
          <Form.Item
            name="receipt"
            label={t("Receipt (optional)")}
            valuePropName="fileList"
            getValueFromEvent={normalizeReceiptList}
          >
            <Upload
              accept="image/png,image/jpeg,image/webp,application/pdf"
              maxCount={1}
              beforeUpload={(file) => {
                if (file.size > MAX_RECEIPT_SIZE_BYTES) {
                  message.error(t("Receipt files must be 1 MB or smaller."));
                  return Upload.LIST_IGNORE;
                }
                return false;
              }}
            >
              <Button size="large" icon={<Paperclip size={15} />}>{t("Attach receipt")}</Button>
            </Upload>
            <p className="mt-1 text-xs text-slate-400">PNG, JPEG, WebP, or PDF up to 1 MB.</p>
          </Form.Item>
          <Form.Item name="note" label={t("Note")} className="sm:col-span-2">
            <Input.TextArea
              rows={3}
              maxLength={240}
              placeholder={t("Add a note (optional)")}
              showCount
            />
          </Form.Item>
        </div>
        <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row">
          <Button size="large" onClick={onClose}>{t("Cancel")}</Button>
          <Button size="large" type="primary" htmlType="submit">
            {expense ? t("Save changes") : t("Save transaction")}
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
