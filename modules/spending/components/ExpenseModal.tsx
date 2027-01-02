"use client";

import { useEffect, useRef, useState } from "react";
import { App as AntdApp, Button, Form, Grid, Modal, Switch, Upload } from "antd";
import type { UploadProps } from "antd";
import dayjs from "dayjs";
import { ArrowLeftRight, X } from "lucide-react";
import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";
import { useRecentSpendingTitles } from "@/modules/spending/hooks/tracking-spending.hook";
import {
  type Expense,
  type ExpenseInput,
  type SpendingCategory,
} from "./spending-data";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAppTheme } from "@/i18n/ThemeProvider";
import ExpenseFormFields from "./ExpenseFormFields";
import { MAX_RECEIPT_SIZE_BYTES, readReceipt, type ExpenseFormValues } from "./expense-form";

type ExpenseModalProps = {
  open: boolean;
  expense: Expense | null;
  categories: SpendingCategory[];
  onClose: () => void;
  onSave: (expense: ExpenseInput, keepOpen: boolean) => Promise<boolean>;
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
  const { theme } = useAppTheme();
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false ||
    (screens.md === undefined && typeof window !== "undefined" && window.innerWidth < 768);
  const session = useAuthSession();
  const recentTitlesQuery = useRecentSpendingTitles(session.data?.id ?? null, open && !expense);
  const [form] = Form.useForm<ExpenseFormValues>();
  const currency = Form.useWatch("currency", form) ?? "USD";
  const [saveAndAddAnother, setSaveAndAddAnother] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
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

  const handleClose = () => {
    setSaveAndAddAnother(false);
    onClose();
  };

  const beforeReceiptUpload: NonNullable<UploadProps["beforeUpload"]> = (file) => {
    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      message.error(t("Receipt files must be 1 MB or smaller."));
      return Upload.LIST_IGNORE;
    }
    if (!["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type)) {
      message.error(t("Use a PNG, JPEG, WebP, or PDF file."));
      return Upload.LIST_IGNORE;
    }
    return false;
  };

  const handleSave = async (values: ExpenseFormValues) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);

    try {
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

      const keepOpen = saveAndAddAnother && !expense;
      const saved = await onSave({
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
      }, keepOpen);

      if (saved && keepOpen) {
        const now = dayjs();
        form.resetFields();
        form.setFieldsValue({
          name: "",
          amount: undefined,
          currency: values.currency,
          transactionType: values.transactionType,
          category: values.category,
          date: now,
          time: now.format("HH:mm"),
          paymentMethod: values.paymentMethod,
          note: "",
          receipt: [],
        });
        await recentTitlesQuery.refetch();
      } else if (saved) {
        setSaveAndAddAnother(false);
      }
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={isSaving ? undefined : handleClose}
      keyboard={!isSaving}
      closable={!isSaving}
      centered={!isMobile}
      width={isMobile ? "100vw" : 720}
      styles={{
        wrapper: isMobile ? { display: "flex", alignItems: "flex-end", padding: 0 } : undefined,
        container: {
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          maxHeight: isMobile ? "94dvh" : "min(calc(100dvh - 32px), 800px)",
          overflow: "hidden",
          padding: isMobile ? "28px 20px calc(16px + env(safe-area-inset-bottom))" : "24px 32px 12px",
          border: `1px solid ${theme === "midnight" ? "#293548" : "var(--app-line)"}`,
          borderRadius: isMobile ? "20px 20px 0 0" : 16,
          background: theme === "midnight" ? "#151b27" : "#fff",
        },
        header: { flex: "0 0 auto", marginBottom: 0, padding: "0 36px 12px 0", background: "transparent" },
        body: { display: "flex", minWidth: 0, minHeight: 0, overflow: "hidden", padding: 0 },
      }}
      closeIcon={<X size={19} className="text-slate-500" aria-hidden="true" />}
      title={
        <div className="flex items-center gap-3 py-1">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              color: "var(--app-accent)",
              background: "color-mix(in srgb, var(--app-accent) 10%, white)",
            }}
          >
            <ArrowLeftRight size={21} aria-hidden="true" />
          </span>
          <span className="min-w-0 text-xl font-semibold leading-7 text-slate-900">
            {expense ? t("Edit transaction") : t("Add transaction")}
          </span>
        </div>
      }
      footer={null}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={handleSave} requiredMark={false} className="flex min-h-0 min-w-0 w-full flex-1 flex-col">
        <ExpenseFormFields
          currency={currency}
          categories={selectableCategories}
          beforeReceiptUpload={beforeReceiptUpload}
          isMobile={isMobile}
          recentTitles={recentTitlesQuery.data ?? []}
          isLoadingRecentTitles={recentTitlesQuery.isLoading}
          recentTitlesError={recentTitlesQuery.isError}
          existingReceiptUrl={expense?.receiptName ? `/api/v1/spending/${expense.id}/receipt` : undefined}
        />
        <div className={`mt-2 flex flex-col gap-3 border-t pt-4 md:flex-row md:items-center md:justify-between ${theme === "midnight" ? "border-slate-700" : "border-slate-100"}`}>
          {!expense && (
            <div className={`flex min-h-11 items-center gap-2 text-sm ${theme === "midnight" ? "text-slate-300" : "text-slate-600"}`}>
              <Switch
                size="small"
                checked={saveAndAddAnother}
                onChange={setSaveAndAddAnother}
                aria-label={t("Save & add another")}
              />
              <span>{t("Save & add another")}</span>
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 md:flex-row md:justify-end">
            <Button size="large" onClick={handleClose} disabled={isSaving} className="md:min-w-28">{t("Cancel")}</Button>
            <Button size="large" type="primary" htmlType="submit" loading={isSaving} className="expense-save-button app-primary-action md:min-w-40">
              {expense ? t("Save changes") : t("Save transaction")}
            </Button>
          </div>
        </div>
      </Form>
    </Modal>
  );
}
