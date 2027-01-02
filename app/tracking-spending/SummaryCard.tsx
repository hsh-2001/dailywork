import type { ReactNode } from "react";
import { Skeleton } from "antd";
import type { LucideIcon } from "lucide-react";

type SummaryCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: ReactNode;
  tone?: "blue" | "green" | "red" | "amber";
  loading: boolean;
};

export default function SummaryCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "blue",
  loading,
}: SummaryCardProps) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    red: "bg-rose-50 text-rose-700",
    amber: "bg-amber-50 text-amber-700",
  };
  const accents = {
    blue: "bg-blue-500",
    green: "bg-emerald-500",
    red: "bg-rose-500",
    amber: "bg-amber-500",
  };

  return (
    <article className="relative min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.025] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5">
      <span className={`absolute inset-x-4 top-0 h-0.5 rounded-full opacity-70 ${accents[tone]}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      {loading ? (
        <Skeleton.Input active size="small" className="mt-3! w-32!" />
      ) : (
        <p className="mt-3 truncate text-2xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
      )}
      <div className="mt-2 min-h-5 text-xs text-slate-500">{detail}</div>
    </article>
  );
}
