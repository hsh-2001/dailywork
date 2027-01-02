"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import moneySettingsService from "@/modules/money-settings/services/money-settings.service";
import type { MoneySettingResponse, MoneySetting } from "@/modules/money-settings/dtos/money-settings/moneySetting";

export const moneySettingsQueryKey = ["money-settings"];

export const useMoneySettings = (enabled = true) =>
  useQuery({
    queryKey: moneySettingsQueryKey,
    queryFn: () => moneySettingsService.get(),
    enabled,
  });

export const useSaveMoneySettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (setting: MoneySetting) => moneySettingsService.save(setting),
    onSuccess: async (response) => {
      queryClient.setQueryData<MoneySettingResponse>(moneySettingsQueryKey, response);
      await queryClient.invalidateQueries({ queryKey: ["salary-settings"] });
    },
  });
};
