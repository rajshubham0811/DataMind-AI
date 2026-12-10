import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type {
  AdvisorySuitabilityRating,
  RankedMlAlgorithm,
  StatusTone,
} from '../../types/analytics';
import { StatusIndicator } from '../ui/StatusIndicator';

interface MlRecommendationCardProps {
  algorithm: RankedMlAlgorithm;
  isTopPick: boolean;
  defaultExpanded?: boolean;
  isSelectedForCompare?: boolean;
  onToggleCompare?: () => void;
}

export function getSuitabilityTone(rating: AdvisorySuitabilityRating): StatusTone {
  switch (rating) {
    case 'High Suitability':
      return 'success';
    case 'Moderate Suitability':
      return 'info';
    case 'Conditional':
      return 'warning';
    case 'Low Suitability':
      return 'neutral';
  }
}

export const MlRecommendationCard: React.FC<MlRecommendationCardProps> = ({
  algorithm,
  isTopPick,
  defaultExpanded = false,
  isSelectedForCompare = false,
  onToggleCompare,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div
      className={`rounded-xl border bg-white transition-colors duration-150 ${
        isTopPick ? 'border-blue-300' : 'border-slate-200'
      }`}
    >
      <div className="p-5 space-y-4">
        {/* Header Row: Rank, Name, Objective, Advisory Suitability */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                Rank #{algorithm.rank}
              </span>
              <span aria-hidden="true">·</span>
              <span>{algorithm.analytical_objective}</span>
              {isTopPick && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-blue-700">
                    Top Recommended Match
                  </span>
                </>
              )}
            </div>
            <h4 className="font-display text-base font-semibold text-slate-900">
              {algorithm.algorithm_name}
            </h4>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <StatusIndicator
              label={algorithm.suitability_rating}
              tone={getSuitabilityTone(algorithm.suitability_rating)}
            />
            {onToggleCompare && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 select-none">
                <input
                  type="checkbox"
                  checked={isSelectedForCompare}
                  onChange={onToggleCompare}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Compare</span>
              </label>
            )}
          </div>
        </div>

        {/* Reason for recommendation */}
        <p className="text-sm text-slate-700 leading-relaxed">
          {algorithm.reason_for_recommendation}
        </p>

        {/* Key Metadata Grid (Interpretability & Compute) */}
        <dl className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 text-xs">
          <div>
            <dt className="text-slate-500">Interpretability</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {algorithm.interpretability}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Computational Requirements</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {algorithm.computational_requirements}
            </dd>
          </div>
        </dl>

        {/* Expandable Toggle */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 transition-colors hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            {expanded ? (
              <>
                <span>Hide technical breakdown</span>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>Show dataset fit, pros, cons & preprocessing</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        {/* Expandable Explanation Details */}
        {expanded && (
          <div className="space-y-4 border-t border-slate-100 pt-4 text-xs">
            <div>
              <h5 className="font-semibold text-slate-900">
                Relevant Dataset Characteristics
              </h5>
              <p className="mt-1 text-slate-600 leading-relaxed">
                {algorithm.relevant_dataset_characteristics}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h5 className="font-semibold text-slate-900">Advantages</h5>
                <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {algorithm.advantages.map((adv, idx) => (
                    <li key={idx}>{adv}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h5 className="font-semibold text-slate-900">Limitations</h5>
                <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {algorithm.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <h5 className="font-semibold text-slate-900">
                Preprocessing Requirements
              </h5>
              <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                {algorithm.preprocessing_requirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
