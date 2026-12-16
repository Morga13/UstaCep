import { formatTRYShort } from "../utils/format";
import type { MonthPoint } from "../utils/calc";

export function IncomeChart({ data, height = 160 }: { data: MonthPoint[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.amount));
  return (
    <div>
      <div className="flex items-end gap-2 sm:gap-3" style={{ height }}>
        {data.map((d) => {
          const ratio = d.amount / max;
          const barHeight = Math.max(d.amount > 0 ? 6 : 2, Math.round(ratio * (height - 28)));
          return (
            <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[10px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                {d.amount > 0 ? formatTRYShort(d.amount).replace(" ₺", "") : "—"}
              </span>
              <div
                className="w-full max-w-12 rounded-t-lg bg-gradient-to-t from-brand-600 to-sky-400 transition-all duration-500 dark:from-brand-500 dark:to-sky-400"
                style={{ height: barHeight }}
                title={`${d.label}: ${formatTRYShort(d.amount)}`}
              />
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
