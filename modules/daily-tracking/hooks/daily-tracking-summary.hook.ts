"use client";

import { useQuery } from "@tanstack/react-query";
import dailyTrackingSummaryService from "@/modules/daily-tracking/services/daily-tracking-summary.service";

export const dailyTrackingSummaryQueryKey = ["daily-tracking-summary"] as const;

export const useDailyTrackingSummary = () =>
  useQuery({
    queryKey: dailyTrackingSummaryQueryKey,
    queryFn: () => dailyTrackingSummaryService.get(),
  });
