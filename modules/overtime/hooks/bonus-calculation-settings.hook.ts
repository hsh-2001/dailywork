"use client";

import bonusCalculationSettingsService from "@/modules/overtime/services/bonus-calculation-settings.service";
import type { BonusCalculationSettings } from "@/modules/overtime/dtos/bonus-calculation-settings/bonusCalculationSettings";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const bonusCalculationSettingsQueryKey = ["bonus-calculation-settings"];

export const useBonusCalculationSettings = (enabled = true) =>
  useQuery({
    queryKey: bonusCalculationSettingsQueryKey,
    queryFn: () => bonusCalculationSettingsService.get(),
    enabled,
  });

export const useSaveBonusCalculationSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: BonusCalculationSettings) =>
      bonusCalculationSettingsService.save(settings),
    onSuccess: (response) => {
      queryClient.setQueryData(bonusCalculationSettingsQueryKey, response);
    },
  });
};
