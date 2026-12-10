import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { ProfiledColumn } from '../../types/analytics';

interface MissingValueChartProps {
  columns: ProfiledColumn[];
  totalRows: number;
}

export const MissingValueChart: React.FC<MissingValueChartProps> = ({
  columns,
  totalRows,
}) => {
  const columnsWithMissing = [...columns]
    .filter((c) => c.missingCount > 0)
    .sort((a, b) => b.missingPercentage - a.missingPercentage);

  const displayed = columnsWithMissing.slice(0, 10);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Missing-Value Profile
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {columnsWithMissing.length} of {columns.length} affected
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Percentage of blank cells per column across {totalRows.toLocaleString()} rows.
        </p>
      </div>

      {columnsWithMissing.length === 0 ? (
        <div className="my-auto flex flex-col items-center justify-center py-8 text-center">
          <CheckCircle2 className="h-7 w-7 text-emerald-600" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-slate-900">
            Zero missing values detected
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-500">
            Every column across all {totalRows.toLocaleString()} rows is 100% populated.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {displayed.map((col) => {
            const barColor =
              col.missingPercentage >= 30
                ? 'bg-red-600'
                : col.missingPercentage >= 5
                  ? 'bg-amber-500'
                  : 'bg-blue-600';

            return (
              <div key={col.key} className="space-y-1">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-800 truncate">
                    {col.name}
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums shrink-0">
                    {col.missingCount.toLocaleString()} ({col.missingPercentage.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${Math.max(2, Math.min(100, col.missingPercentage))}%` }}
                  />
                </div>
              </div>
            );
          })}

          {columnsWithMissing.length > displayed.length && (
            <p className="pt-1 text-[11px] text-slate-500">
              Showing top {displayed.length} columns with highest missingness. Inspect the column table below for all {columnsWithMissing.length} columns.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
