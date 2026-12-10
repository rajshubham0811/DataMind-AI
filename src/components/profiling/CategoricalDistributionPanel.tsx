import React, { useMemo, useState } from 'react';
import { AlertTriangle, Tags } from 'lucide-react';
import type { CategoricalColumnStats } from '../../types/analytics';
import { EmptyState } from '../ui/EmptyState';

interface CategoricalDistributionPanelProps {
  categoricalStats: CategoricalColumnStats[];
}

export const CategoricalDistributionPanel: React.FC<CategoricalDistributionPanelProps> = ({
  categoricalStats,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(
    categoricalStats[0]?.columnKey ?? '',
  );

  const activeStat = useMemo(() => {
    if (categoricalStats.length === 0) return null;
    return (
      categoricalStats.find((s) => s.columnKey === selectedKey) ?? categoricalStats[0]
    );
  }, [categoricalStats, selectedKey]);

  if (!activeStat) {
    return (
      <EmptyState
        icon={Tags}
        title="No categorical or boolean columns detected"
        description="This dataset contains no discrete text or boolean label columns for category frequency analysis."
      />
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Categorical Frequency Analysis
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Unique categories, dominant values, and cardinality distribution.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label htmlFor="cat-col-select" className="text-xs font-medium text-slate-600">
            Column:
          </label>
          <select
            id="cat-col-select"
            value={activeStat.columnKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {categoricalStats.map((stat) => (
              <option key={stat.columnKey} value={stat.columnKey}>
                {stat.columnName} ({stat.uniqueCount})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Top Metrics Strip */}
        <div className="grid grid-cols-1 gap-4 border-b border-slate-100 pb-4 sm:grid-cols-3 text-xs">
          <div>
            <span className="text-slate-500">Unique Categories</span>
            <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
              {activeStat.uniqueCount.toLocaleString()}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Most Frequent Category</span>
            <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
              {activeStat.mostFrequentCategory}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Top Category Frequency</span>
            <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
              {activeStat.mostFrequentCount.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({activeStat.mostFrequentPercentage.toFixed(1)}%)
              </span>
            </p>
          </div>
        </div>

        {activeStat.highCardinalityWarning && activeStat.highCardinalityReason && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <span className="font-semibold">High-cardinality warning: </span>
              <span>{activeStat.highCardinalityReason} Consider grouping rare labels or avoiding naive one-hot encoding.</span>
            </div>
          </div>
        )}

        {/* Category Distribution Bars */}
        <div className="space-y-3">
          {activeStat.distribution.map((item) => (
            <div key={item.value} className="space-y-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-slate-800 truncate">
                  {item.value}
                </span>
                <span className="font-mono text-slate-600 tabular-nums shrink-0">
                  {item.count.toLocaleString()} ({item.percentage.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${Math.max(1.5, Math.min(100, item.percentage))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
