type ChartSkeletonProps = {
  variant: "line" | "bar" | "donut";
  label: string;
  className?: string;
  withLegend?: boolean;
};

export default function ChartSkeleton({
  variant,
  label,
  className = "",
  withLegend = false,
}: ChartSkeletonProps) {
  return (
    <div role="status" aria-label={label} className={`animate-pulse ${className}`}>
      {variant === "donut" ? (
        <div className={`flex h-full items-center justify-center gap-6 ${withLegend ? "flex-col sm:flex-row" : ""}`} aria-hidden="true">
          <div className={`relative shrink-0 rounded-full border-[18px] border-slate-100 ${withLegend ? "size-32 sm:size-40" : "size-40"}`}>
            <span className="absolute -right-4 top-2 size-7 rounded-full border-4 border-white bg-slate-200" />
            <span className="absolute -bottom-3 left-2 size-6 rounded-full border-4 border-white bg-slate-200" />
          </div>
          {withLegend && (
            <div className="grid w-full max-w-56 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-1">
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full bg-slate-200" />
                  <span className="h-2 flex-1 rounded bg-slate-100" />
                  <span className="h-2 w-10 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="relative h-full overflow-hidden" aria-hidden="true">
          <div className="absolute inset-x-0 top-[18%] border-t border-dashed border-slate-200" />
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200" />
          <div className="absolute inset-x-0 top-[82%] border-t border-dashed border-slate-200" />
          {variant === "line" ? (
            <svg viewBox="0 0 320 160" preserveAspectRatio="none" className="absolute inset-0 size-full">
              <path d="M0 132 C28 124 35 92 66 102 S105 128 133 83 S178 70 205 92 S242 105 266 53 S296 69 320 30 L320 160 L0 160Z" fill="#e2e8f0" opacity=".65" />
              <path d="M0 132 C28 124 35 92 66 102 S105 128 133 83 S178 70 205 92 S242 105 266 53 S296 69 320 30" fill="none" stroke="#cbd5e1" strokeWidth="5" strokeLinecap="round" />
              {[0, 66, 133, 205, 266, 320].map((x, index) => (
                <circle key={x} cx={x} cy={[132, 102, 83, 92, 53, 30][index]} r="5" fill="#cbd5e1" />
              ))}
            </svg>
          ) : (
            <div className="absolute inset-x-2 bottom-0 top-[12%] flex items-end justify-around gap-2">
              {[34, 58, 43, 76, 52, 88, 64].map((height, index) => (
                <span key={index} className="w-full max-w-9 rounded-t-md bg-slate-200" style={{ height: `${height}%` }} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
