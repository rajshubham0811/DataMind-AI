import React, { useEffect, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { formatStatNumber } from '../../services/dataProfiling';
import type { DatasetEmpiricalStatistics } from '../../types/analytics';

interface GroupAndTrendChartPanelProps {
  empirical: DatasetEmpiricalStatistics;
  titlePrefix?: string;
}

export const GroupAndTrendChartPanel: React.FC<GroupAndTrendChartPanelProps> = ({
  empirical,
  titlePrefix = 'Observed',
}) => {
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    empirical.groupComparisons[0]?.id ?? '',
  );
  const [selectedTrendId, setSelectedTrendId] = useState<string>(
    empirical.timeTrends[0]?.id ?? '',
  );

  useEffect(() => {
    setSelectedGroupId(empirical.groupComparisons[0]?.id ?? '');
    setSelectedTrendId(empirical.timeTrends[0]?.id ?? '');
  }, [empirical]);

  const activeGroup =
    empirical.groupComparisons.find((g) => g.id === selectedGroupId) ??
    empirical.groupComparisons[0] ??
    null;

  const activeTrend =
    empirical.timeTrends.find((t) => t.id === selectedTrendId) ??
    empirical.timeTrends[0] ??
    null;

  if (!activeGroup && !activeTrend) {
    return null;
  }

  const renderTrendSvg = () => {
    if (!activeTrend || activeTrend.points.length < 2) {
      return (
        <p className="text-xs text-slate-500">
          At least 2 distinct time periods are required to render a trend chart.
        </p>
      );
    }
    const width = 520;
    const height = 180;
    const padLeft = 56;
    const padRight = 20;
    const padTop = 18;
    const padBottom = 26;
    const usableW = width - padLeft - padRight;
    const usableH = height - padTop - padBottom;

    const vals = activeTrend.points.map((p) => p.value);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = maxVal - minVal || 1;

    const coords = activeTrend.points.map((pt, idx) => {
      const x =
        padLeft +
        (idx / Math.max(1, activeTrend.points.length - 1)) * usableW;
      const y =
        padTop + usableH - ((pt.value - minVal) / span) * usableH;
      return { x, y, pt };
    });

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const firstLabel = activeTrend.points[0]?.label ?? '';
    const lastLabel = activeTrend.points[activeTrend.points.length - 1]?.label ?? '';

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 overflow-visible"
        role="img"
        aria-label={`Observed time trend of ${activeTrend.valueColumn} over ${activeTrend.dateColumn}`}
      >
        {[0, 0.5, 1].map((tick) => {
          const y = padTop + usableH * (1 - tick);
          return (
            <line
              key={tick}
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="#E2E8F0"
              strokeWidth="1"
            />
          );
        })}

        <text
          x={padLeft - 6}
          y={padTop + 4}
          textAnchor="end"
          className="fill-slate-400 font-mono text-[10px]"
        >
          {formatStatNumber(maxVal)}
        </text>
        <text
          x={padLeft - 6}
          y={padTop + usableH + 3}
          textAnchor="end"
          className="fill-slate-400 font-mono text-[10px]"
        >
          {formatStatNumber(minVal)}
        </text>

        <polyline
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />

        {coords.map((c, idx) => (
          <circle
            key={`${c.pt.label}_${idx}`}
            cx={c.x}
            cy={c.y}
            r="3"
            fill="#1D4ED8"
          >
            <title>{`${c.pt.label}: ${formatStatNumber(c.pt.value)} (n=${c.pt.count})`}</title>
          </circle>
        ))}

        <text
          x={padLeft}
          y={height - 6}
          textAnchor="start"
          className="fill-slate-500 font-mono text-[10px]"
        >
          {firstLabel}
        </text>
        <text
          x={width - padRight}
          y={height - 6}
          textAnchor="end"
          className="fill-slate-500 font-mono text-[10px]"
        >
          {lastLabel}
        </text>
      </svg>
    );
  };

  return (
    <div
      className={`grid grid-cols-1 gap-6 items-stretch ${
        activeGroup && activeTrend ? 'lg:grid-cols-2' : ''
      }`}
    >
      {activeGroup && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <BarChart3 className="mt-0.5 h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {titlePrefix} Group Means
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Observed average {activeGroup.numericColumn} grouped by{' '}
                    {activeGroup.categoricalColumn}.
                  </p>
                </div>
              </div>

              {empirical.groupComparisons.length > 1 && (
                <select
                  aria-label="Select group comparison pair"
                  value={activeGroup.id}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {empirical.groupComparisons.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.numericColumn} by {g.categoricalColumn}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="p-5 space-y-3.5">
              {(() => {
                const maxMean = Math.max(
                  1e-9,
                  ...activeGroup.groups.map((g) => Math.abs(g.mean)),
                );
                return activeGroup.groups.map((grp) => {
                  const pct =
                    grp.mean === 0
                      ? 0
                      : Math.max(4, Math.min(100, (Math.abs(grp.mean) / maxMean) * 100));
                  const isNegative = grp.mean < 0;
                  return (
                    <div key={grp.category} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-slate-800 truncate">
                          {grp.category}
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums shrink-0">
                          mean {formatStatNumber(grp.mean)} · median{' '}
                          {formatStatNumber(grp.median)} · n={grp.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            isNegative ? 'bg-indigo-600' : 'bg-blue-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[11px] text-slate-500">
            Observed sample averages — supports ANOVA or T-test group comparison checks.
          </div>
        </div>
      )}

      {activeTrend && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <TrendingUp className="mt-0.5 h-4 w-4 text-indigo-700 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    {titlePrefix} Temporal Trend
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Chronological mean of {activeTrend.valueColumn} along {activeTrend.dateColumn}.
                  </p>
                </div>
              </div>

              {empirical.timeTrends.length > 1 && (
                <select
                  aria-label="Select time trend series"
                  value={activeTrend.id}
                  onChange={(e) => setSelectedTrendId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  {empirical.timeTrends.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.valueColumn} over {t.dateColumn}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="p-5">{renderTrendSvg()}</div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[11px] text-slate-500 tabular-nums">
            <span>
              {activeTrend.points.length} chronological periods observed
            </span>
            {activeTrend.changePercent !== null && (
              <span className="font-mono font-medium text-slate-700">
                First-to-last delta: {activeTrend.changePercent >= 0 ? '+' : ''}
                {activeTrend.changePercent.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
