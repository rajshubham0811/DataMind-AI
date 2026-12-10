import React, { useEffect, useState } from 'react';
import { Grid3X3 } from 'lucide-react';
import { formatStatNumber } from '../../services/dataProfiling';
import type { DatasetEmpiricalStatistics } from '../../types/analytics';
import { EmptyState } from '../ui/EmptyState';

interface CorrelationHeatmapPanelProps {
  empirical: DatasetEmpiricalStatistics;
}

function getCellSurfaceStyle(r: number | null, isDiagonal: boolean): string {
  if (isDiagonal) return 'bg-navy-900 text-white';
  if (r === null) return 'bg-slate-50 text-slate-400';
  const absR = Math.abs(r);
  if (r > 0) {
    if (absR >= 0.7) return 'bg-blue-700 text-white';
    if (absR >= 0.4) return 'bg-blue-200 text-slate-900';
    if (absR >= 0.2) return 'bg-blue-50 text-slate-800';
    return 'bg-slate-50 text-slate-600';
  }
  if (absR >= 0.7) return 'bg-indigo-700 text-white';
  if (absR >= 0.4) return 'bg-indigo-200 text-slate-900';
  if (absR >= 0.2) return 'bg-indigo-50 text-slate-800';
  return 'bg-slate-50 text-slate-600';
}

export const CorrelationHeatmapPanel: React.FC<CorrelationHeatmapPanelProps> = ({
  empirical,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{ i: number; j: number } | null>(null);

  useEffect(() => {
    setHoveredCell(null);
  }, [empirical]);

  if (empirical.matrixColumns.length < 2) {
    return (
      <EmptyState
        icon={Grid3X3}
        title="Correlation matrix requires at least 2 numerical columns"
        description="This dataset does not contain two or more non-constant numerical variables to compute Pearson correlation or sample covariance."
      />
    );
  }

  const cols = empirical.matrixColumns;
  const activeR =
    hoveredCell !== null
      ? empirical.correlationMatrix[hoveredCell.i]?.[hoveredCell.j] ?? null
      : null;
  const activeCov =
    hoveredCell !== null
      ? empirical.covarianceMatrix[hoveredCell.i]?.[hoveredCell.j] ?? null
      : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
      {/* Left: Pearson Correlation Heatmap */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden lg:col-span-7 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Observed Pearson Correlation Matrix
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Computed directly from uploaded records · Values range from -1.00 (inverse) to +1.00 (direct).
              </p>
            </div>
            <span className="text-xs font-medium text-emerald-700">
              Observed from data
            </span>
          </div>

          <div className="overflow-x-auto p-5">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="p-2 text-left font-medium text-slate-500 min-w-[100px]">
                    Variable
                  </th>
                  {cols.map((col) => (
                    <th
                      key={col.key}
                      className="p-1.5 text-center font-mono text-[11px] font-medium text-slate-600 max-w-[84px] truncate"
                      title={col.name}
                    >
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cols.map((rowCol, i) => (
                  <tr key={rowCol.key}>
                    <th
                      scope="row"
                      className="p-2 text-left font-mono text-[11px] font-medium text-slate-800 max-w-[130px] truncate"
                      title={rowCol.name}
                    >
                      {rowCol.name}
                    </th>
                    {cols.map((colCol, j) => {
                      const r = empirical.correlationMatrix[i]?.[j] ?? null;
                      const isDiag = i === j;
                      return (
                        <td key={colCol.key} className="p-1">
                          <button
                            type="button"
                            onMouseEnter={() => setHoveredCell({ i, j })}
                            onFocus={() => setHoveredCell({ i, j })}
                            onMouseLeave={() => setHoveredCell(null)}
                            className={`flex h-10 w-full min-w-[54px] items-center justify-center rounded-md font-mono text-[11px] font-semibold tabular-nums transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-blue-600 ${getCellSurfaceStyle(
                              r,
                              isDiag,
                            )}`}
                            aria-label={`${rowCol.name} vs ${colCol.name}: correlation ${
                              r !== null ? r.toFixed(2) : 'unavailable'
                            }`}
                          >
                            {r !== null ? r.toFixed(2) : '—'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-600 tabular-nums">
          {hoveredCell !== null ? (
            <span>
              <span className="font-mono font-semibold text-slate-900">
                {cols[hoveredCell.i]?.name}
              </span>{' '}
              ×{' '}
              <span className="font-mono font-semibold text-slate-900">
                {cols[hoveredCell.j]?.name}
              </span>{' '}
              · Pearson r ={' '}
              <span className="font-mono font-semibold text-slate-900">
                {activeR !== null ? activeR.toFixed(3) : 'N/A'}
              </span>{' '}
              · Sample covariance ={' '}
              <span className="font-mono font-semibold text-slate-900">
                {activeCov !== null ? formatStatNumber(activeCov) : 'N/A'}
              </span>
            </span>
          ) : (
            <span className="text-slate-500">
              Hover or focus any matrix cell to inspect exact correlation coefficient (r) and covariance.
            </span>
          )}
        </div>
      </div>

      {/* Right: Strongest Observed Pairs & Covariance Summary */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden lg:col-span-5 flex flex-col">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Strongest Observed Relationships
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Ranked by correlation magnitude (|r|) with sample covariance and valid pair count (n).
          </p>
        </div>

        {empirical.topCorrelations.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">
            Insufficient paired numeric rows (minimum 3 valid pairs required) to rank relationships.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-y-auto max-h-[380px] print:max-h-none print:overflow-visible">
            {empirical.topCorrelations.slice(0, 7).map((pair) => {
              const barPct = Math.max(4, Math.min(100, Math.abs(pair.pearsonR) * 100));
              const isPositive = pair.pearsonR >= 0;
              return (
                <li
                  key={`${pair.colAKey}_${pair.colBKey}`}
                  className="px-5 py-3.5 space-y-2"
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-900 truncate">
                      {pair.colA} ↔ {pair.colB}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                      r = {pair.pearsonR >= 0 ? '+' : ''}
                      {pair.pearsonR.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        isPositive ? 'bg-blue-600' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                    <span>
                      {pair.strength} {pair.direction.toLowerCase()} association
                    </span>
                    <span>
                      cov = {formatStatNumber(pair.covariance)} · n = {pair.sampleSize.toLocaleString()}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
