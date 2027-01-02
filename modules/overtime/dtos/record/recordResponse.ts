import type { Pagination } from "@/shares/types/apiResponse";

export type BookingStatus = "PENDING" | "BOOKED" | "CANCELLED";
export type SubmitStatus = "NOT_SUBMITTED" | "SUBMITTED" | "APPROVED" | "REJECTED";
export type WorkDaySelection = "NORMAL" | "NORMAL_HOLIDAY" | "SPECIAL_DAY";

export interface IRecordResponse {
  id: number;
  workDate: string;
  startTime: string;
  endTime: string | null;
  totalMinutes: number | null;
  breakStartTime: string | null;
  breakEndTime: string | null;
  project: string | null;
  projects: string[];
  task: string | null;
  note: string | null;
  dayType: WorkDaySelection;
  bookingStatus: BookingStatus;
  submitStatus: SubmitStatus;
}

export interface IRecordPageResponse {
  data: IRecordResponse[];
  pagination: Pagination;
  summary: {
    totalMinutes: number;
    weekdays: { day: string; totalMinutes: number; breakMinutes: number }[];
  };
}
