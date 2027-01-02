import type { Dayjs } from "dayjs";
import type { UploadFile } from "antd/es/upload/interface";
import type {
  ExpenseCategoryId,
  ExpenseCurrency,
  PaymentMethod,
  TransactionType,
} from "./spending-data";

export type ExpenseFormValues = {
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

export const MAX_RECEIPT_SIZE_BYTES = 1_048_576;

export function readReceipt(file: File, readErrorMessage: string) {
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
