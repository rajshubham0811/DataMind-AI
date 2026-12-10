import React from 'react';
import { Award, Layers, Target } from 'lucide-react';
import type { MlObjectiveRecommendation } from '../../types/analytics';
import { StatusIndicator } from '../ui/StatusIndicator';
import { MlRecommendationCard } from './MlRecommendationCard';

interface ObjectiveRecommendationSectionProps {
  objective: MlObjectiveRecommendation;
  selectedCompareKeys: Set<string>;
  onToggleCompare: (key: string) => void;
}

export const ObjectiveRecommendationSection: React.FC<ObjectiveRecommendationSectionProps> = ({
  objective,
  selectedCompareKeys,
  onToggleCompare,
}) => {
  return (
    <section className="space-y-4">
      {/* Objective Overview & Best Algorithm Spotlight */}
      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
        <div className="p-6 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Layers className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {objective.objective_name}
              </h3>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-xs text-slate-500">
                {objective.objective_category}
              </span>
              <StatusIndicator
                label={
                  objective.is_dataset_suitable
                    ? 'Dataset suitable'
                    : 'Unsuitable / needs data'
                }
                tone={objective.is_dataset_suitable ? 'success' : 'warning'}
              />
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {objective.suitability_summary}
          </p>

          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-900">Additional data considerations: </span>
            {objective.additional_data_needed}
          </p>
        </div>

        {/* Target & Input Variables for this Objective */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-2 lg:divide-y-0 lg:divide-x">
          <div className="p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Target className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
              <span>Target Variable(s)</span>
            </div>
            {objective.potential_target_variables.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Unsupervised objective — no supervised target variable required.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {objective.potential_target_variables.map((t, idx) => (
                  <li key={`${t.column_name}_${idx}`} className="space-y-0.5">
                    <div className="font-mono font-semibold text-slate-900">
                      {t.column_name}
                    </div>
                    <p className="text-slate-600 leading-relaxed">{t.role_rationale}</p>
                    <p className="text-[11px] text-slate-500">{t.distribution_note}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-900">
              Relevant Input Variables
            </div>
            {objective.relevant_input_variables.length === 0 ? (
              <p className="text-xs text-slate-500">
                No qualifying input predictors identified for this objective.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {objective.relevant_input_variables.map((v, idx) => (
                  <li key={`${v.column_name}_${idx}`} className="flex flex-col gap-0.5">
                    <span className="font-mono font-semibold text-slate-900">
                      {v.column_name}
                    </span>
                    <span className="text-slate-600 leading-relaxed">{v.why_it_matters}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Best Algorithm Highlight */}
        <div className="bg-slate-50/70 px-6 py-4 rounded-b-xl">
          <div className="flex items-start gap-3">
            <Award className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
            <div className="space-y-1">
              <div className="text-xs font-medium text-blue-800">
                Best Algorithm for {objective.objective_name}
              </div>
              <div className="font-display text-sm font-semibold text-slate-900">
                {objective.best_algorithm_name}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {objective.best_algorithm_justification}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Ranked Algorithm Cards */}
      {objective.ranked_algorithms.length > 0 && (
        <div className="space-y-3">
          {objective.ranked_algorithms.map((algo, idx) => {
            const compareKey = `${objective.objective_name}::${algo.algorithm_name}`;
            return (
              <MlRecommendationCard
                key={`${compareKey}_${algo.rank}`}
                algorithm={algo}
                isTopPick={objective.is_dataset_suitable && idx === 0}
                defaultExpanded={idx === 0}
                isSelectedForCompare={selectedCompareKeys.has(compareKey)}
                onToggleCompare={() => onToggleCompare(compareKey)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
