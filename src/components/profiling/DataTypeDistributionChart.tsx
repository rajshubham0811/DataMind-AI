import React from 'react';
import type { DatasetProfile } from '../../types/analytics';

interface DataTypeDistributionChartProps {
  overview: DatasetProfile['overview'];
}

interface TypeSlice {
  key: string;
  label: string;
  count: number;
  colorClass: string;
  dotColor: string;
}

export const DataTypeDistributionChart: React.FC<DataTypeDistributionChartProps> = ({
  overview,
}) => {
  const total = Math.max(1, overview.totalColumns);

  const slices: TypeSlice[] = [
    {
      key: 'numerical',
      label: 'Numerical',
      count: overview.numericalColumns,
      colorClass: 'bg-blue-600',
      dotColor: '#2563EB',
    },
    {
      key: 'categorical',
      label: 'Categorical',
      count: overview.categoricalColumns,
      colorClass: 'bg-indigo-600',
      dotColor: '#4F46E5',
    },
    {
      key: 'datetime',
      label: 'Date / Time',
      count: overview.datetimeColumns,
      colorClass: 'bg-slate-700',
      dotColor: '#334155',
    },
    {
      key: 'boolean',
      label: 'Boolean',
      count: overview.booleanColumns,
      colorClass: 'bg-emerald-600',
      dotColor: '#059669',
    },
    {
      key: 'identifier',
      label: 'Identifier',
      count: overview.identifierColumns,
      colorClass: 'bg-amber-600',
      dotColor: '#D97706',
    },
    {
      key: 'empty',
      label: 'Empty',
      count: overview.emptyColumns,
      colorClass: 'bg-red-500',
      dotColor: '#EF4444',
    },
  ];

  const activeSlices = slices.filter((s) => s.count > 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Data Type Distribution
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {overview.totalColumns} total columns
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Inferred semantic roles across all retained dataset columns.
        </p>

        {/* Stacked proportional SVG/bar */}
        <div
          className="mt-5 flex h-3.5 w-full overflow-hidden rounded-md bg-slate-100"
          role="img"
          aria-label="Column data type proportions"
        >
          {activeSlices.map((slice) => (
            <div
              key={slice.key}
              style={{ width: `${(slice.count / total) * 100}%` }}
              className={`${slice.colorClass} h-full transition-all duration-200 border-r border-white last:border-r-0`}
              title={`${slice.label}: ${slice.count} columns (${((slice.count / total) * 100).toFixed(1)}%)`}
            />
          ))}
        </div>
      </div>

      <dl className="mt-5 divide-y divide-slate-100 text-xs">
        {slices.map((slice) => {
          const pct = overview.totalColumns > 0 ? (slice.count / total) * 100 : 0;
          return (
            <div
              key={slice.key}
              className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
            >
              <dt className="flex items-center gap-2.5 text-slate-700">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: slice.dotColor }}
                  aria-hidden="true"
                />
                <span>{slice.label}</span>
              </dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {slice.count}{' '}
                <span className="text-slate-400">({pct.toFixed(0)}%)</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
};
