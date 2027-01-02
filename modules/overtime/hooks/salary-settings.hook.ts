"use client";

import salarySettingsService from "@/modules/overtime/services/salary-settings.service";
import type {
  SalarySettings,
  SalarySettingsListResponse,
} from "@/modules/overtime/dtos/salary-settings/salarySettings";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const salarySettingsQueryKey = ["salary-settings"];

export const useSalarySettings = (enabled = true) =>
  useQuery({
    queryKey: salarySettingsQueryKey,
    queryFn: () => salarySettingsService.get(),
    enabled,
  });

export const useSaveSalarySettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: SalarySettings) => salarySettingsService.save(settings),
    onSuccess: (response) => {
      queryClient.setQueryData<SalarySettingsListResponse>(
        salarySettingsQueryKey,
        (current) => ({
          data: [
            ...(current?.data ?? []).filter(
              (setting) => setting.currency !== response.data.currency,
            ),
            response.data,
          ],
        }),
      );
    },
  });
};
