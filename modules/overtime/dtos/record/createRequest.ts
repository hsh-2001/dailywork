import type { WorkDaySelection } from "@/modules/overtime/dtos/record/recordResponse";

export interface ICreateRecordRequest {
  workDate: string;
  startTime: string;
  endTime?: string | null;
  breakStartTime?: string | null;
  breakEndTime?: string | null;
  project?: string;
  projects?: string[];
  task?: string;
  note?: string;
  dayType?: WorkDaySelection;
  bookingStatus?: "PENDING" | "BOOKED" | "CANCELLED";
  submitStatus?: "NOT_SUBMITTED" | "SUBMITTED" | "APPROVED" | "REJECTED";
}
