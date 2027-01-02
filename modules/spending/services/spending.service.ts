import axios from "axios";
import type { Expense, ExpenseInput } from "@/modules/spending/dtos/expense";
import api from "@/lib/api-client";

type ApiResult<T> = {
  data: T;
  message: string;
};

async function requestData<T>(
  request: Promise<{ data: ApiResult<T> }>,
): Promise<T> {
  try {
    const response = await request;
    return response.data.data;
  } catch (error) {
    const apiMessage = axios.isAxiosError<ApiResult<unknown>>(error)
      ? error.response?.data?.message
      : undefined;
    throw new Error(
      apiMessage || (error instanceof Error ? error.message : "Spending request failed."),
    );
  }
}

const getExpenses = async (dateFrom: string, dateTo: string): Promise<Expense[]> => {
  return requestData(api.get("/spending", { params: { dateFrom, dateTo } }));
};

const getRecentTitles = async (): Promise<string[]> => {
  return requestData(api.get("/spending/recent-titles"));
};

const createExpense = async (expense: ExpenseInput): Promise<Expense> => {
  return requestData(api.post("/spending", expense));
};

const updateExpense = async (id: string, expense: ExpenseInput): Promise<Expense> => {
  return requestData(api.put(`/spending/${id}`, expense));
};

const deleteExpense = async (id: string): Promise<void> => {
  await requestData(api.delete<ApiResult<{ id: string }>>(`/spending/${id}`));
};

const spendingService = { getExpenses, getRecentTitles, createExpense, updateExpense, deleteExpense };

export default spendingService;
