import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { formatStatNumber } from '../../services/dataProfiling';
import type { NumericalColumnStats } from '../../types/analytics';
import { EmptyState } from '../ui/EmptyState';
import { StatusIndicator } from '../ui/StatusIndicator';

interface NumericalDistributionPanelProps {
  numericalStats: NumericalColumnStats[];
}

export const NumericalDistributionPanel: React.FC<NumericalDistributionPanelProps> = ({
  numericalStats,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(
    numericalStats[0]?.columnKey ?? '',
  );
  const [hoveredBinIdx, setHoveredBinIdx] = useState<number | null>(null);

  const activeStat = useMemo(() => {
    if (numericalStats.length === 0) return null;
    return (
      numericalStats.find((s) => s.columnKey === selectedKey) ?? numericalStats[0]
    );
  }, [numericalStats, selectedKey]);

  const activeColumnKey = activeStat?.columnKey ?? null;
  useEffect(() => {
    setHoveredBinIdx(null);
  }, [activeColumnKey]);

  if (!activeStat) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No numerical columns detected"
        description="This dataset contains no continuous or discrete numerical features eligible for quartile and histogram analysis."
      />
    );
  }

  const maxBinCount = Math.max(
    1,
    ...activeStat.histogram.map((b) => b.count),
  );

  const chartHeight = 180;
  const chartWidth = 560;
  const padX = 12;
  const padTop = 14;
  const padBottom = 22;
  const usableHeight = chartHeight - padTop - padBottom;
  const binCount = Math.max(1, activeStat.histogram.length);
  const slotWidth = (chartWidth - padX * 2) / binCount;
  const barWidth = Math.max(12, slotWidth - 8);

  const statItems = [
    { label: 'Valid Count', value: activeStat.count.toLocaleString() },
    { label: 'Mean', value: formatStatNumber(activeStat.mean) },
    { label: 'Median', value: formatStatNumber(activeStat.median) },
    { label: 'Std. Dev', value: formatStatNumber(activeStat.stdDev) },
    { label: 'Minimum', value: formatStatNumber(activeStat.min) },
    { label: 'Q1 (25%)', value: formatStatNumber(activeStat.q1) },
    { label: 'Q3 (75%)', value: formatStatNumber(activeStat.q3) },
    { label: 'Maximum', value: formatStatNumber(activeStat.max) },
    { label: 'IQR', value: formatStatNumber(activeStat.iqr) },
    {
      label: 'Outliers',
      value: `${activeStat.outlierCount.toLocaleString()} (${activeStat.outlierPercentage.toFixed(1)}%)`,
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Numerical Analysis & Distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Descriptive statistics, interquartile ranges, and frequency histogram.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label htmlFor="num-col-select" className="text-xs font-medium text-slate-600">
            Column:
          </label>
          <select
            id="num-col-select"
            value={activeStat.columnKey}
            onChange={(e) => {
              setSelectedKey(e.target.value);
              setHoveredBinIdx(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {numericalStats.map((stat) => (
              <option key={stat.columnKey} value={stat.columnKey}>
                {stat.columnName}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-y-0 lg:divide-x">
        {/* Left: SVG Histogram */}
        <div className="p-5 lg:col-span-7 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-slate-700">
              Distribution of <span className="text-slate-900 font-semibold">{activeStat.columnName}</span>
            </div>
            <div className="flex items-center gap-3">
              {activeStat.isSkewed && (
                <StatusIndicator label="Skewed distribution" tone="info" />
              )}
              {activeStat.outlierCount > 0 ? (
                <StatusIndicator
                  label={`${activeStat.outlierCount} potential ${
                    activeStat.outlierCount === 1 ? 'outlier' : 'outliers'
                  }`}
                  tone="warning"
                />
              ) : (
                <StatusIndicator label="No IQR outliers" tone="success" />
              )}
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-48 overflow-visible"
              role="img"
              aria-label={`Histogram for ${activeStat.columnName}`}
            >
              {/* Subtle horizontal gridlines */}
              {[0.25, 0.5, 0.75, 1].map((tick) => {
                const y = padTop + usableHeight * (1 - tick);
                return (
                  <line
                    key={tick}
                    x1={padX}
                    x2={chartWidth - padX}
                    y1={y}
                    y2={y}
                    stroke="#F1F5F9"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Baseline */}
              <line
                x1={padX}
                x2={chartWidth - padX}
                y1={padTop + usableHeight}
                y2={padTop + usableHeight}
                stroke="#CBD5E1"
                strokeWidth="1"
              />

              {activeStat.histogram.map((bin, idx) => {
                const barHeight = Math.max(
                  bin.count > 0 ? 3 : 0,
                  (bin.count / maxBinCount) * usableHeight,
                );
                const x = padX + idx * slotWidth + (slotWidth - barWidth) / 2;
                const y = padTop + usableHeight - barHeight;
                const isHovered = hoveredBinIdx === idx;

                return (
                  <g
                    key={bin.label}
                    onMouseEnter={() => setHoveredBinIdx(idx)}
                    onMouseLeave={() => setHoveredBinIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx="3"
                      fill={isHovered ? '#1D4ED8' : '#2563EB'}
                      opacity={hoveredBinIdx === null || isHovered ? 0.9 : 0.45}
                    />
                    {isHovered && (
                      <text
                        x={x + barWidth / 2}
                        y={Math.max(10, y - 5)}
                        textAnchor="middle"
                        className="fill-slate-900 font-mono text-[10px] font-semibold"
                      >
                        {bin.count}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Min / Max Axis Labels */}
              <text
                x={padX}
                y={chartHeight - 4}
                textAnchor="start"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {formatStatNumber(activeStat.min)}
              </text>
              <text
                x={chartWidth / 2}
                y={chartHeight - 4}
                textAnchor="middle"
                className="fill-slate-500 font-mono text-[10px]"
              >
                Median: {formatStatNumber(activeStat.median)}
              </text>
              <text
                x={chartWidth - padX}
                y={chartHeight - 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {formatStatNumber(activeStat.max)}
              </text>
            </svg>

            <div className="mt-2 min-h-[18px] text-xs text-slate-600 tabular-nums">
              {hoveredBinIdx !== null && activeStat.histogram[hoveredBinIdx] ? (
                <span>
                  Bin <span className="font-mono text-slate-900">{activeStat.histogram[hoveredBinIdx].label}</span> ·{' '}
                  <span className="font-semibold text-slate-900">
                    {activeStat.histogram[hoveredBinIdx].count.toLocaleString()}
                  </span>{' '}
                  records
                </span>
              ) : (
                <span className="text-slate-400">
                  Hover any bar to inspect bin interval and record count.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Exact Descriptive Statistics Grid */}
        <div className="p-5 lg:col-span-5 flex flex-col justify-between">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs">
            {statItems.map((item) => (
              <div key={item.label} className="border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{item.label}</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div>
              Tukey fence range:{' '}
              <span className="font-mono text-slate-800">
                [{formatStatNumber(activeStat.lowerFence)}, {formatStatNumber(activeStat.upperFence)}]
              </span>
            </div>
            {activeStat.sampleOutliers.length > 0 && (
              <div className="truncate">
                Sample outliers:{' '}
                <span className="font-mono text-amber-800">
                  {activeStat.sampleOutliers.map(formatStatNumber).join(', ')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
