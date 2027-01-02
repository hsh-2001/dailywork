"use client";

import { useEffect } from "react";
import { App as AntdApp, Button, Form, Grid, Modal, Upload } from "antd";
import type { UploadProps } from "antd";
import dayjs from "dayjs";
import { CircleDollarSign } from "lucide-react";
import { useAuthSession } from "@/hooks/auth-session.hook";
import { useRecentSpendingTitles } from "@/hooks/tracking-spending.hook";
import {
  type Expense,
  type ExpenseInput,
  type SpendingCategory,
} from "./spending-data";
import { useLanguage } from "@/i18n/LanguageProvider";
import ExpenseFormFields from "./ExpenseFormFields";
import { MAX_RECEIPT_SIZE_BYTES, readReceipt, type ExpenseFormValues } from "./expense-form";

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
  const session = useAuthSession();
  const recentTitlesQuery = useRecentSpendingTitles(session.data?.id ?? null, open && !expense);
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

  const beforeReceiptUpload: NonNullable<UploadProps["beforeUpload"]> = (file) => {
    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      message.error(t("Receipt files must be 1 MB or smaller."));
      return Upload.LIST_IGNORE;
    }
    return false;
  };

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
      title={
        <div className="flex items-center gap-3 py-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <CircleDollarSign size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-5 text-slate-900">
              {expense ? t("Edit transaction") : t("Add income or outcome")}
            </span>
          </span>
        </div>
      }
      footer={null}
      width={600}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={handleSave} requiredMark={false}>
        <ExpenseFormFields
          currency={currency}
          categories={selectableCategories}
          beforeReceiptUpload={beforeReceiptUpload}
          isMobile={isMobile}
          recentTitles={recentTitlesQuery.data ?? []}
          isLoadingRecentTitles={recentTitlesQuery.isLoading}
          recentTitlesError={recentTitlesQuery.isError}
        />
        <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row">
          <Button size="large" onClick={onClose} className="sm:min-w-28">{t("Cancel")}</Button>
          <Button size="large" type="primary" htmlType="submit" className="sm:min-w-40">
            {expense ? t("Save changes") : t("Save transaction")}
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
