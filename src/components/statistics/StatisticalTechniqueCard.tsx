import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { GeminiStatisticalTechnique, StatusTone } from '../../types/analytics';
import { StatusIndicator } from '../ui/StatusIndicator';

interface StatisticalTechniqueCardProps {
  technique: GeminiStatisticalTechnique;
  defaultExpanded?: boolean;
}

function getLevelTone(level: GeminiStatisticalTechnique['suitability_level']): StatusTone {
  switch (level) {
    case 'Primary':
      return 'success';
    case 'Supporting':
      return 'info';
    case 'Exploratory':
      return 'warning';
  }
}

export const StatisticalTechniqueCard: React.FC<StatisticalTechniqueCardProps> = ({
  technique,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-blue-700">{technique.category}</span>
            <span aria-hidden="true">·</span>
            <span>AI-Recommended Method</span>
          </div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            {technique.name}
          </h3>
        </div>

        <StatusIndicator
          label={`${technique.suitability_level} Fit`}
          tone={getLevelTone(technique.suitability_level)}
        />
      </div>

      {/* Plain-English Takeaway */}
      <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed">
        <span className="font-semibold text-slate-900">In plain English: </span>
        {technique.plain_english_takeaway}
      </p>

      {/* Purpose & Why Suitable */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
        <div className="space-y-1">
          <h4 className="font-semibold text-slate-900">Purpose</h4>
          <p className="text-slate-600 leading-relaxed">{technique.purpose}</p>
        </div>
        <div className="space-y-1">
          <h4 className="font-semibold text-slate-900">Why It Is Suitable Here</h4>
          <p className="text-slate-600 leading-relaxed">{technique.why_suitable}</p>
        </div>
      </div>

      {/* Variables Involved (Unboxed inline list) */}
      <div className="border-t border-slate-100 pt-3 text-xs">
        <span className="font-medium text-slate-500">Variables involved: </span>
        <span className="font-mono text-slate-900">
          {technique.variables_involved.length > 0
            ? technique.variables_involved.join(', ')
            : 'Dataset-wide numerical and categorical columns'}
        </span>
      </div>

      {/* Expandable Expected Findings, Assumptions, Limitations */}
      <div className="border-t border-slate-100 pt-3">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 transition-colors hover:text-blue-900"
        >
          {expanded ? (
            <>
              <span>Hide expected findings, assumptions &amp; limitations</span>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>Show expected findings, assumptions &amp; limitations</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>

        {expanded && (
          <div className="mt-4 space-y-4 border-t border-slate-100 pt-4 text-xs">
            <div className="space-y-1">
              <h4 className="font-semibold text-slate-900">Expected Findings</h4>
              <p className="text-slate-600 leading-relaxed">
                {technique.expected_findings}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h4 className="font-semibold text-slate-900">Statistical Assumptions</h4>
                <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {technique.assumptions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900">Limitations &amp; Caveats</h4>
                <ul className="mt-1.5 list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {technique.limitations.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
