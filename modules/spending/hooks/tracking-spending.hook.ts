"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ExpenseInput } from "@/modules/spending/dtos/expense";
import spendingService from "@/modules/spending/services/spending.service";

export const recentSpendingTitlesQueryKey = ["spending-recent-titles"] as const;

export function useTrackingSpending(dateFrom: string, dateTo: string) {
  const queryClient = useQueryClient();
  const expensesQuery = useQuery({
    queryKey: ["spending-expenses", dateFrom, dateTo],
    queryFn: () => spendingService.getExpenses(dateFrom, dateTo),
  });
  const createMutation = useMutation({
    mutationFn: (expense: ExpenseInput) => spendingService.createExpense(expense),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["spending-expenses"] }),
        queryClient.invalidateQueries({ queryKey: recentSpendingTitlesQueryKey }),
      ]);
    },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, expense }: { id: string; expense: ExpenseInput }) =>
      spendingService.updateExpense(id, expense),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["spending-expenses"] }),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => spendingService.deleteExpense(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["spending-expenses"] }),
  });

  return {
    expenses: expensesQuery.data ?? [],
    isReady: !expensesQuery.isLoading,
    error: expensesQuery.error,
    refetch: expensesQuery.refetch,
    addExpense: createMutation.mutateAsync,
    updateExpense: updateMutation.mutateAsync,
    deleteExpense: deleteMutation.mutateAsync,
  };
}

export function useRecentSpendingTitles(userId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [...recentSpendingTitlesQueryKey, userId],
    queryFn: spendingService.getRecentTitles,
    enabled: enabled && userId !== null,
  });
}
