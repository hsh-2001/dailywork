export interface DailyTrackingSummaryDay {
  date: string;
  waterMl: number;
  eyeBreaks: number;
  movementMinutes: number;
}

export interface DailyWaterSummaryDay {
  date: string;
  waterMl: number;
}

export interface DailyTrackingSummaryResponse {
  data: DailyTrackingSummaryDay[];
  waterDays: DailyWaterSummaryDay[];
}
