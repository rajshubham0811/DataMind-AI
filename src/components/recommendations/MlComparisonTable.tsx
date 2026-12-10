import React, { useMemo, useState } from 'react';
import type { MlObjectiveRecommendation, RankedMlAlgorithm } from '../../types/analytics';
import { DataTable, type DataTableColumn } from '../ui/DataTable';
import { StatusIndicator } from '../ui/StatusIndicator';
import { getSuitabilityTone } from './MlRecommendationCard';

interface MlComparisonTableProps {
  objectives: MlObjectiveRecommendation[];
  selectedCompareKeys: Set<string>;
  onClearCompareSelection: () => void;
}

interface ComparisonRow extends Record<string, unknown> {
  rowKey: string;
  rank: number;
  algorithm_name: string;
  analytical_objective: string;
  suitability_rating: RankedMlAlgorithm['suitability_rating'];
  interpretability: string;
  computational_requirements: string;
  preprocessing_summary: string;
}

export const MlComparisonTable: React.FC<MlComparisonTableProps> = ({
  objectives,
  selectedCompareKeys,
  onClearCompareSelection,
}) => {
  const [onlySelected, setOnlySelected] = useState(false);

  const allRows: ComparisonRow[] = useMemo(() => {
    const list: ComparisonRow[] = [];
    objectives.forEach((obj) => {
      obj.ranked_algorithms.forEach((algo) => {
        const key = `${obj.objective_name}::${algo.algorithm_name}`;
        list.push({
          rowKey: key,
          rank: algo.rank,
          algorithm_name: algo.algorithm_name,
          analytical_objective: algo.analytical_objective || obj.objective_name,
          suitability_rating: algo.suitability_rating,
          interpretability: algo.interpretability,
          computational_requirements: algo.computational_requirements,
          preprocessing_summary: algo.preprocessing_requirements.slice(0, 2).join('; ') || 'Minimal',
        });
      });
    });
    return list;
  }, [objectives]);

  const displayedRows = useMemo(() => {
    if (onlySelected && selectedCompareKeys.size > 0) {
      return allRows.filter((row) => selectedCompareKeys.has(row.rowKey));
    }
    return allRows;
  }, [allRows, onlySelected, selectedCompareKeys]);

  const columns: DataTableColumn<ComparisonRow>[] = [
    {
      key: 'rank',
      header: 'Rank',
      numeric: true,
      sortable: true,
      render: (row) => <span className="font-semibold text-slate-900">#{row.rank}</span>,
    },
    {
      key: 'algorithm_name',
      header: 'Algorithm',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.algorithm_name}</span>,
    },
    {
      key: 'analytical_objective',
      header: 'Objective',
      sortable: true,
    },
    {
      key: 'suitability_rating',
      header: 'Advisory Suitability',
      sortable: true,
      render: (row) => (
        <StatusIndicator
          label={row.suitability_rating}
          tone={getSuitabilityTone(row.suitability_rating)}
        />
      ),
    },
    {
      key: 'interpretability',
      header: 'Interpretability',
      render: (row) => (
        <span className="block max-w-[180px] text-xs text-slate-600">
          {row.interpretability}
        </span>
      ),
    },
    {
      key: 'computational_requirements',
      header: 'Compute Cost',
      render: (row) => (
        <span className="block max-w-[180px] text-xs text-slate-600">
          {row.computational_requirements}
        </span>
      ),
    },
    {
      key: 'preprocessing_summary',
      header: 'Key Preprocessing',
      render: (row) => (
        <span className="block max-w-[220px] text-xs text-slate-600">
          {row.preprocessing_summary}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {selectedCompareKeys.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-3 text-xs">
          <span className="font-medium text-slate-800 tabular-nums">
            {selectedCompareKeys.size} {selectedCompareKeys.size === 1 ? 'algorithm' : 'algorithms'} checked for comparison
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOnlySelected((prev) => !prev)}
              className="font-medium text-blue-700 hover:text-blue-900"
            >
              {onlySelected ? 'Show all algorithms' : 'Filter to checked algorithms'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlySelected(false);
                onClearCompareSelection();
              }}
              className="text-slate-600 hover:text-slate-900"
            >
              Clear selection
            </button>
          </div>
        </div>
      )}

      <DataTable
        title="Algorithm Comparison Matrix"
        subtitle="Advisory suitability, interpretability, computational profile, and preparation requirements across recommended algorithms."
        columns={columns}
        data={displayedRows}
        rowKey={(row) => row.rowKey}
        searchable
        searchPlaceholder="Filter algorithms or objectives..."
      />
    </div>
  );
};
