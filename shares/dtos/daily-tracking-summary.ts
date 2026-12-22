export interface DailyTrackingSummaryDay {
  date: string;
  waterMl: number;
  eyeBreaks: number;
  movementMinutes: number;
}

export interface DailyTrackingSummaryResponse {
  data: DailyTrackingSummaryDay[];
}
