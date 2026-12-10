import React from 'react';
import { CheckCircle2, Wrench } from 'lucide-react';
import type {
  DataQualityIssue,
  PreprocessingRecommendation,
} from '../../types/analytics';
import { StatusIndicator } from '../ui/StatusIndicator';

interface QualityAndPrepPanelProps {
  qualityIssues: DataQualityIssue[];
  recommendations: PreprocessingRecommendation[];
}

export const QualityAndPrepPanel: React.FC<QualityAndPrepPanelProps> = ({
  qualityIssues,
  recommendations,
}) => {
  const criticalCount = qualityIssues.filter((i) => i.severity === 'critical').length;
  const warningCount = qualityIssues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Data Quality Assessment */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Data Quality Assessment
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Automated checks across missingness, duplicates, types, and outliers.
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            {criticalCount} critical · {warningCount} warnings
          </span>
        </div>

        {qualityIssues.length === 0 ? (
          <div className="my-auto flex flex-col items-center justify-center px-6 py-12 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden="true" />
            <p className="mt-3 font-display text-sm font-semibold text-slate-900">
              No data quality issues flagged
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              No missing cells, duplicate rows, constant columns, or statistical anomalies were detected.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {qualityIssues.map((issue) => {
              const tone =
                issue.severity === 'critical'
                  ? 'error'
                  : issue.severity === 'warning'
                    ? 'warning'
                    : 'info';
              const label =
                issue.severity === 'critical'
                  ? 'Critical'
                  : issue.severity === 'warning'
                    ? 'Warning'
                    : 'Notice';

              return (
                <li key={issue.id} className="px-5 py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      {issue.title}
                    </span>
                    <StatusIndicator label={label} tone={tone} />
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {issue.description}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Preprocessing Recommendations */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Preprocessing Recommendations
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Suggested preparation steps; the original dataset remains unmodified.
            </p>
          </div>
          <span className="text-xs text-slate-600 tabular-nums">
            {recommendations.length} suggested
          </span>
        </div>

        {recommendations.length === 0 ? (
          <div className="my-auto flex flex-col items-center justify-center px-6 py-12 text-center">
            <Wrench className="h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-3 font-display text-sm font-semibold text-slate-900">
              Dataset requires minimal preprocessing
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              No structural cleanup or encoding actions were triggered by the current schema.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recommendations.map((rec) => (
              <li key={rec.id} className="px-5 py-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h4 className="text-sm font-medium text-slate-900">
                    {rec.title}
                  </h4>
                  <span className="font-mono text-[11px] text-blue-700 whitespace-nowrap shrink-0">
                    {rec.actionType.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-700">
                  <span className="font-medium text-slate-900">Suggested action: </span>
                  {rec.suggestedTechnique}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-medium text-slate-800">Why: </span>
                  {rec.rationale}
                </p>
                <p className="text-[11px] text-slate-500">
                  Target columns: <span className="font-mono text-slate-700">{rec.targetColumns.join(', ')}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
