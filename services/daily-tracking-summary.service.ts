import api from "@/services/api";
import type { DailyTrackingSummaryResponse } from "@/shares/dtos/daily-tracking-summary";

const get = async (): Promise<DailyTrackingSummaryResponse> => {
  const response = await api.get<{ data: DailyTrackingSummaryResponse }>("/daily-tracking-summary");
  return response.data.data;
};

const dailyTrackingSummaryService = { get };
export default dailyTrackingSummaryService;
