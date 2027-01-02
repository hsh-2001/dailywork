"use client";

import { useAuthSession } from "@/modules/auth/hooks/auth-session.hook";
import { useBonusCalculationSettings } from "@/modules/overtime/hooks/bonus-calculation-settings.hook";
import type { IRecordResponse } from "@/modules/overtime/dtos/record/recordResponse";
import { calculateRecordBonus } from "@/utils/bonus-estimate";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function RecordBonusEstimate({ record, compact = false }: { record: IRecordResponse; compact?: boolean }) {
  const session = useAuthSession();
  const settings = useBonusCalculationSettings();
  const { t } = useLanguage();
  if (!session.data?.permissions.includes("overtime.view")) return null;
  const saved = settings.data?.data;
  const result = calculateRecordBonus(record, {
    weekday: saved?.weekdayMultiplier ?? 1,
    normalHoliday: saved?.normalHolidayMultiplier ?? 2,
    weekend: saved?.weekendMultiplier ?? 2,
    specialDay: saved?.specialDayMultiplier ?? 2,
  });
  if (!record.endTime || result.multiplied <= 0) return null;
  const minutes = Math.round(result.multiplied);
  return <p className={`${compact ? "text-[10px]" : "mt-1 text-[11px]"} font-medium text-emerald-700`}>{t("OT budget credit")}: {Math.floor(minutes / 60)}h {minutes % 60}m</p>;
}
