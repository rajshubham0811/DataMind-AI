import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { GeminiBusinessInsight, StatusTone } from '../../types/analytics';
import { StatusIndicator } from '../ui/StatusIndicator';

interface BusinessOpportunityCardProps {
  opportunity: GeminiBusinessInsight;
  defaultExpanded?: boolean;
}

function getPriorityTone(priority: GeminiBusinessInsight['priority_level']): StatusTone {
  switch (priority) {
    case 'High Impact':
      return 'success';
    case 'Medium Impact':
      return 'info';
    case 'Exploratory':
      return 'warning';
  }
}

export const BusinessOpportunityCard: React.FC<BusinessOpportunityCardProps> = ({
  opportunity,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
      <div className="space-y-4">
        {/* Header Metadata + Title */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-blue-700">
                {opportunity.relevant_department}
              </span>
              <span aria-hidden="true">·</span>
              <span>{opportunity.potential_industry}</span>
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              {opportunity.title}
            </h3>
          </div>

          <StatusIndicator
            label={opportunity.priority_level}
            tone={getPriorityTone(opportunity.priority_level)}
          />
        </div>

        {/* Business Problem & Analytical Approach */}
        <div className="space-y-3 text-xs">
          <div className="space-y-1">
            <h4 className="font-semibold text-slate-900">Business Problem</h4>
            <p className="text-slate-600 leading-relaxed">
              {opportunity.business_problem}
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="font-semibold text-slate-900">Analytical Approach</h4>
            <p className="text-slate-600 leading-relaxed">
              {opportunity.analytical_approach}
            </p>
          </div>
        </div>

        {/* Expected Outcome & Business Value Summary */}
        <div className="rounded-lg bg-slate-50 p-3.5 space-y-2 text-xs">
          <div>
            <span className="font-semibold text-slate-900">
              Potential Expected Outcome:{' '}
            </span>
            <span className="text-slate-700 leading-relaxed">
              {opportunity.expected_outcome}
            </span>
          </div>
          <div>
            <span className="font-semibold text-slate-900">Business Value: </span>
            <span className="text-slate-700 leading-relaxed">
              {opportunity.business_value}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Decision Application, Supporting Columns & Limitations */}
      <div className="border-t border-slate-100 pt-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 font-medium text-blue-700 transition-colors hover:text-blue-900"
          >
            {expanded ? (
              <>
                <span>Hide decision guide &amp; limitations</span>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>Show decision application &amp; limitations</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>

          {opportunity.supporting_columns.length > 0 && (
            <span className="font-mono text-[11px] text-slate-500 truncate max-w-[260px]">
              Data: {opportunity.supporting_columns.join(', ')}
            </span>
          )}
        </div>

        {expanded && (
          <div className="space-y-3 border-t border-slate-100 pt-3 text-xs">
            <div className="space-y-1">
              <h4 className="font-semibold text-slate-900">
                Decision-Making Application
              </h4>
              <p className="text-slate-600 leading-relaxed">
                {opportunity.decision_making_application}
              </p>
            </div>

            {opportunity.limitations.length > 0 && (
              <div>
                <h4 className="font-semibold text-slate-900">
                  Limitations &amp; Caveats
                </h4>
                <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {opportunity.limitations.map((lim, idx) => (
                    <li key={idx}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
