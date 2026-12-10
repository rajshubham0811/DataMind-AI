import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Columns3,
  Database,
  Layers,
  Rows3,
} from 'lucide-react';
import { formatStatNumber } from '../../services/dataProfiling';
import type { ExecutiveReportModel } from '../../services/reportGenerator';
import type { NavSectionId } from '../../types/analytics';
import { DataTypeDistributionChart } from '../profiling/DataTypeDistributionChart';
import { MissingValueChart } from '../profiling/MissingValueChart';
import { CorrelationHeatmapPanel } from '../statistics/CorrelationHeatmapPanel';
import { GroupAndTrendChartPanel } from '../statistics/GroupAndTrendChartPanel';
import { BrandLogo } from '../ui/BrandLogo';
import { KpiCard } from '../ui/KpiCard';
import { StatusIndicator } from '../ui/StatusIndicator';

interface ExecutiveReportDocumentProps {
  report: ExecutiveReportModel;
  onNavigate: (section: NavSectionId) => void;
}

const SectionHeading: React.FC<{
  number: number;
  title: string;
  badge?: string;
}> = ({ number, title, badge }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2.5">
    <h2 className="font-display text-lg font-semibold text-navy-900">
      {number}. {title}
    </h2>
    {badge && (
      <span className="text-xs font-medium text-slate-500">{badge}</span>
    )}
  </div>
);

const MissingModuleCallout: React.FC<{
  description: string;
  actionLabel: string;
  target: NavSectionId;
  onNavigate: (section: NavSectionId) => void;
}> = ({ description, actionLabel, target, onNavigate }) => (
  <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
    <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
    <button
      type="button"
      onClick={() => onNavigate(target)}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 print:hidden"
    >
      <span>{actionLabel}</span>
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  </div>
);

export const ExecutiveReportDocument: React.FC<ExecutiveReportDocumentProps> = ({
  report,
  onNavigate,
}) => {
  const {
    profile,
    empiricalStats,
    geminiAnalysis,
    mlRecommendations,
    statisticalAnalysis,
    businessInsightsResult,
  } = report;

  return (
    <article className="space-y-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 print:border-0 print:p-0">
      {/* 1. Application Name, Report Title & Metadata Masthead */}
      <header className="space-y-5 border-b border-slate-200 pb-6 print-avoid-break">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2.5">
            <BrandLogo variant="light-surface" />
            <div>
              <p className="text-xs font-medium text-blue-700">
                1. {report.applicationName}
              </p>
              <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {report.reportTitle}
              </h1>
            </div>
          </div>

          <StatusIndicator
            label={
              report.coverage.completedAiModulesCount === 4
                ? 'Full AI + Profiling Report'
                : `${report.coverage.completedAiModulesCount} of 4 AI Modules Included`
            }
            tone={report.coverage.completedAiModulesCount > 0 ? 'success' : 'info'}
          />
        </div>

        <dl className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="font-medium text-slate-500">Dataset Filename</dt>
            <dd className="mt-1 font-mono font-semibold text-slate-900 truncate">
              {report.datasetFileName}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Format &amp; Worksheet</dt>
            <dd className="mt-1 font-medium text-slate-900 truncate">
              {report.datasetFormat} · {report.fileSizeFormatted}
              {report.worksheetName ? ` (${report.worksheetName})` : ''}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Date of Analysis</dt>
            <dd className="mt-1 font-medium text-slate-900 tabular-nums">
              {report.analysisDateFormatted}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">Workspace Parameters</dt>
            <dd className="mt-1 font-medium text-slate-900 capitalize">
              {report.settings.defaultDomainContext} ·{' '}
              {Math.round(Number(report.settings.confidenceThreshold) * 100)}% CI
            </dd>
          </div>
        </dl>
      </header>

      {/* 2. Executive Summary */}
      <section className="space-y-3 print-avoid-break">
        <SectionHeading
          number={2}
          title="Executive Summary"
          badge={
            report.isAiExecutiveSummary
              ? 'Google Gemini Synthesis'
              : 'Empirical Profile Summary'
          }
        />
        <p className="text-sm text-slate-700 leading-relaxed">
          {report.executiveSummaryText}
        </p>
        {geminiAnalysis && (
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="font-medium text-slate-500">Readiness Level</div>
              <div className="mt-1 font-semibold text-slate-900">
                {geminiAnalysis.dataset_assessment.readiness_level}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="font-medium text-slate-500">Sample Size Adequacy</div>
              <div className="mt-1 text-slate-800 leading-relaxed">
                {geminiAnalysis.dataset_assessment.sample_size_adequacy}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="font-medium text-slate-500">Feature Richness</div>
              <div className="mt-1 text-slate-800 leading-relaxed">
                {geminiAnalysis.dataset_assessment.feature_richness}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Dataset Overview */}
      <section className="space-y-4 print-avoid-break">
        <SectionHeading
          number={3}
          title="Dataset Overview"
          badge="Observed from uploaded file"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Rows"
            value={profile.overview.totalRows.toLocaleString()}
            helperText="Non-empty parsed records"
            icon={Rows3}
            accent="navy"
          />
          <KpiCard
            label="Total Columns"
            value={profile.overview.totalColumns}
            helperText={`${profile.overview.numericalColumns} numeric · ${profile.overview.categoricalColumns} categorical`}
            icon={Columns3}
            accent="blue"
          />
          <KpiCard
            label="Overall Completeness"
            value={`${profile.overview.overallCompletenessPercentage.toFixed(1)}%`}
            helperText={`${profile.overview.totalMissingCells.toLocaleString()} missing cells`}
            icon={CheckCircle2}
            accent="violet"
          />
          <KpiCard
            label="Duplicate Rows"
            value={profile.overview.duplicateRows.toLocaleString()}
            helperText={`${profile.overview.duplicateRowPercentage.toFixed(1)}% of rows`}
            icon={Database}
            accent="slate"
          />
        </div>
        <div className="rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-600 tabular-nums">
          <span className="font-semibold text-slate-900">Type Composition: </span>
          {profile.overview.numericalColumns} numerical ·{' '}
          {profile.overview.categoricalColumns} categorical ·{' '}
          {profile.overview.datetimeColumns} datetime ·{' '}
          {profile.overview.booleanColumns} boolean ·{' '}
          {profile.overview.identifierColumns} identifier ·{' '}
          {profile.overview.emptyColumns} empty
        </div>
      </section>

      {/* 4. Dataset Profiling Results (Charts + Tables) */}
      <section className="space-y-5">
        <SectionHeading
          number={4}
          title="Dataset Profiling Results"
          badge="Observed distributions & column schema"
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 print-avoid-break">
          <DataTypeDistributionChart overview={profile.overview} />
          <MissingValueChart
            columns={profile.columns}
            totalRows={profile.overview.totalRows}
          />
        </div>

        <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Column</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Detected Type</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 text-right font-semibold">Missing</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 text-right font-semibold">Unique</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Sample Values</th>
                <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Analytical Relevance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profile.columns.map((col) => (
                <tr key={col.key}>
                  <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900">{col.name}</td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-700">{col.detectedType}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {col.missingCount} ({col.missingPercentage.toFixed(1)}%)
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {col.uniqueCount.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-500 max-w-[200px] truncate">
                    {col.sampleValues.slice(0, 3).join(', ') || '—'}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600">
                    {col.isPotentialIdentifier
                      ? 'Potential Identifier'
                      : col.isConstant
                        ? 'Constant Value'
                        : col.analyticalRelevance}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {profile.numericalAnalysis.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Numerical Statistical Summary
            </h3>
            <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Column</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Mean</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Median</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Min</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Max</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Std Dev</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">IQR</th>
                    <th className="border-b border-slate-200 px-3 py-2 text-right font-semibold">Outliers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profile.numericalAnalysis.map((n) => (
                    <tr key={n.columnKey}>
                      <td className="px-3 py-2 font-mono font-medium text-slate-900">{n.columnName}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatStatNumber(n.mean)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatStatNumber(n.median)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatStatNumber(n.min)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatStatNumber(n.max)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatStatNumber(n.stdDev)}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatStatNumber(n.iqr)}</td>
                      <td className="px-3 py-2 text-right font-mono">{n.outlierCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 5. Data Quality Assessment */}
      <section className="space-y-4">
        <SectionHeading number={5} title="Data Quality Assessment" />
        {profile.qualityIssues.length === 0 && !geminiAnalysis?.data_quality_issues.length ? (
          <p className="text-xs text-slate-600">
            No critical quality issues were flagged during automated inspection.
          </p>
        ) : (
          <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Severity</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Finding</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Affected Columns</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Description / Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profile.qualityIssues.map((q) => (
                  <tr key={q.id}>
                    <td className="px-3.5 py-2.5 font-semibold uppercase text-slate-800">{q.severity}</td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">{q.title}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">
                      {q.affectedColumns.join(', ') || 'Dataset-wide'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{q.description}</td>
                  </tr>
                ))}
                {geminiAnalysis?.data_quality_issues.map((dq, idx) => (
                  <tr key={`ai_dq_${idx}`}>
                    <td className="px-3.5 py-2.5 font-semibold uppercase text-blue-700">
                      AI · {dq.severity}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">{dq.issue}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">
                      {dq.affected_columns.join(', ') || 'Dataset-wide'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{dq.impact_on_modeling}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 6. Preprocessing Recommendations */}
      <section className="space-y-4">
        <SectionHeading number={6} title="Preprocessing Recommendations" />
        {profile.preprocessingRecommendations.length === 0 &&
        !geminiAnalysis?.preprocessing_recommendations.length ? (
          <p className="text-xs text-slate-600">
            No immediate preprocessing transformations were triggered.
          </p>
        ) : (
          <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Step</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Target Columns</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Suggested Technique</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profile.preprocessingRecommendations.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">{p.title}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">
                      {p.targetColumns.join(', ') || 'All'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800">{p.suggestedTechnique}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{p.rationale}</td>
                  </tr>
                ))}
                {geminiAnalysis?.preprocessing_recommendations.map((p, idx) => (
                  <tr key={`ai_prep_${idx}`}>
                    <td className="px-3.5 py-2.5 font-medium text-blue-800">{p.step}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">
                      {p.target_columns.join(', ') || 'Dataset-wide'}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-800">{p.technique}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{p.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 7. Identified Analytical Objectives */}
      <section className="space-y-4 print-avoid-break">
        <SectionHeading number={7} title="Identified Analytical Objectives" />
        {geminiAnalysis?.analytical_objectives.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {geminiAnalysis.analytical_objectives.map((obj, idx) => (
              <div
                key={`obj_${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-1.5 text-xs"
              >
                <div className="font-medium text-blue-700">{obj.problem_type}</div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  {obj.objective}
                </div>
                <p className="text-slate-600 leading-relaxed">{obj.business_value}</p>
                <div className="pt-1 text-slate-500">Feasibility: {obj.feasibility}</div>
              </div>
            ))}
          </div>
        ) : mlRecommendations?.objective_recommendations.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {mlRecommendations.objective_recommendations.map((obj, idx) => (
              <div
                key={`mlobj_${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 space-y-1.5 text-xs"
              >
                <div className="font-medium text-blue-700">{obj.objective_category}</div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  {obj.objective_name}
                </div>
                <p className="text-slate-600 leading-relaxed">{obj.suitability_summary}</p>
              </div>
            ))}
          </div>
        ) : (
          <MissingModuleCallout
            description="Analytical objectives have not been generated by Gemini yet for this dataset."
            actionLabel="Run AI Recommendations"
            target="recommendations"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 8. Target and Input Variable Identification */}
      <section className="space-y-4">
        <SectionHeading number={8} title="Target and Input Variable Identification" />
        {geminiAnalysis?.target_variables.length || geminiAnalysis?.input_variables.length ? (
          <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Assignment</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Column</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Task / Feature Role</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {geminiAnalysis.target_variables.map((t, idx) => (
                  <tr key={`t_${idx}`}>
                    <td className="px-3.5 py-2.5 font-semibold text-blue-700">Target Candidate</td>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900">
                      {t.column_name}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">{t.task_type}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">
                      {t.rationale} {t.modeling_considerations}
                    </td>
                  </tr>
                ))}
                {geminiAnalysis.input_variables.map((v, idx) => (
                  <tr key={`v_${idx}`}>
                    <td className="px-3.5 py-2.5 font-medium text-slate-700">Input Predictor</td>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900">
                      {v.column_name}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">{v.role}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{v.importance_rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <MissingModuleCallout
            description="Target variable candidates and input feature classifications are populated after running AI Recommendations."
            actionLabel="Identify Targets & Inputs"
            target="recommendations"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 9. Ranked Algorithm Recommendations */}
      <section className="space-y-4">
        <SectionHeading number={9} title="Ranked Algorithm Recommendations" />
        {mlRecommendations?.objective_recommendations.length ? (
          <div className="space-y-5">
            <p className="text-xs text-slate-700 leading-relaxed">
              {mlRecommendations.overall_modeling_strategy}
            </p>
            {mlRecommendations.objective_recommendations.map((obj, idx) => (
              <div
                key={`rank_${idx}`}
                className="space-y-2.5 rounded-lg border border-slate-200 p-4 print-avoid-break"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {obj.objective_name} ({obj.objective_category})
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {obj.is_dataset_suitable ? 'Suitable' : 'Conditional'}
                  </span>
                </div>

                <div className="overflow-x-auto print:overflow-visible rounded-md border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="border-b border-slate-200 px-3 py-2 font-semibold">Rank</th>
                        <th className="border-b border-slate-200 px-3 py-2 font-semibold">Algorithm</th>
                        <th className="border-b border-slate-200 px-3 py-2 font-semibold">Suitability</th>
                        <th className="border-b border-slate-200 px-3 py-2 font-semibold">Interpretability</th>
                        <th className="border-b border-slate-200 px-3 py-2 font-semibold">Justification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {obj.ranked_algorithms.map((algo) => (
                        <tr key={`${obj.objective_name}_${algo.rank}_${algo.algorithm_name}`}>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                            #{algo.rank}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {algo.algorithm_name}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{algo.suitability_rating}</td>
                          <td className="px-3 py-2 text-slate-600">{algo.interpretability}</td>
                          <td className="px-3 py-2 text-slate-600">
                            {algo.reason_for_recommendation}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <MissingModuleCallout
            description="Machine learning algorithm rankings have not been generated yet for this dataset."
            actionLabel="Generate ML Rankings"
            target="recommendations"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 10. Best Algorithm for Each Objective */}
      <section className="space-y-4 print-avoid-break">
        <SectionHeading number={10} title="Best Algorithm for Each Objective" />
        {mlRecommendations?.objective_recommendations.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {mlRecommendations.objective_recommendations.map((obj, idx) => (
              <div
                key={`best_${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-500">{obj.objective_name}</span>
                  <Award className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                </div>
                <div className="font-display text-base font-semibold text-navy-900">
                  {obj.best_algorithm_name}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {obj.best_algorithm_justification}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <MissingModuleCallout
            description="Best-fit algorithm selections appear once AI Recommendations has ranked algorithms per objective."
            actionLabel="Open AI Recommendations"
            target="recommendations"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 11. Statistical Techniques */}
      <section className="space-y-5">
        <SectionHeading
          number={11}
          title="Statistical Techniques & Observed Relationships"
          badge="Observed empirical matrices + Gemini test plan"
        />

        <div className="space-y-5 print-avoid-break">
          <CorrelationHeatmapPanel empirical={empiricalStats} />
          <GroupAndTrendChartPanel empirical={empiricalStats} titlePrefix="Observed" />
        </div>

        {statisticalAnalysis ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-700 leading-relaxed">
              {statisticalAnalysis.statistical_overview}
            </p>
            <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Technique</th>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Category &amp; Fit</th>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Variables</th>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Purpose &amp; Plain-English Takeaway</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statisticalAnalysis.recommended_techniques.map((tech, idx) => (
                    <tr key={`st_${idx}`}>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">{tech.name}</td>
                      <td className="px-3.5 py-2.5 text-slate-700">
                        {tech.category} · {tech.suitability_level}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-600">
                        {tech.variables_involved.join(', ') || 'Dataset-wide'}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        {tech.purpose} <span className="text-slate-800">{tech.plain_english_takeaway}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <MissingModuleCallout
            description="Observed empirical charts are shown above. Run Statistical Analysis for Gemini hypothesis tests, assumptions, and excluded techniques."
            actionLabel="Run Statistical Analysis"
            target="statistics"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 12. Business Applications */}
      <section className="space-y-4">
        <SectionHeading number={12} title="Business Applications" />
        {businessInsightsResult ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-700 leading-relaxed">
              {businessInsightsResult.executive_narrative}
            </p>
            <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Application</th>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Department · Industry</th>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Business Problem &amp; Value</th>
                    <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Decision Use</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {businessInsightsResult.business_opportunities.map((opp, idx) => (
                    <tr key={`biz_${idx}`}>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                        {opp.title} ({opp.priority_level})
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700">
                        {opp.relevant_department} · {opp.potential_industry}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        {opp.business_problem} — <span className="text-slate-800">{opp.business_value}</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        {opp.decision_making_application}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <MissingModuleCallout
            description="Business applications have not been synthesized yet for this dataset."
            actionLabel="Generate Business Insights"
            target="insights"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 13. Expected Outcomes */}
      <section className="space-y-4 print-avoid-break">
        <SectionHeading
          number={13}
          title="Expected Outcomes"
          badge="AI-advisory projections (require empirical validation)"
        />
        {businessInsightsResult?.business_opportunities.length ||
        statisticalAnalysis?.recommended_techniques.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            {businessInsightsResult?.business_opportunities.map((opp, idx) => (
              <div
                key={`eo_b_${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-1"
              >
                <div className="font-medium text-blue-700">Business Outcome · {opp.title}</div>
                <p className="text-slate-700 leading-relaxed">{opp.expected_outcome}</p>
              </div>
            ))}
            {statisticalAnalysis?.recommended_techniques.map((tech, idx) => (
              <div
                key={`eo_s_${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-1"
              >
                <div className="font-medium text-indigo-700">Statistical Finding · {tech.name}</div>
                <p className="text-slate-700 leading-relaxed">{tech.expected_findings}</p>
              </div>
            ))}
          </div>
        ) : (
          <MissingModuleCallout
            description="Expected findings and business outcomes populate automatically once Statistical Analysis or Business Insights runs."
            actionLabel="Explore Insights"
            target="insights"
            onNavigate={onNavigate}
          />
        )}
      </section>

      {/* 14. Limitations and Assumptions */}
      <section className="space-y-4">
        <SectionHeading number={14} title="Limitations and Assumptions" />
        {report.consolidatedAssumptions.length === 0 &&
        report.consolidatedLimitations.length === 0 ? (
          <p className="text-xs text-slate-600">
            No extra assumptions or structural caveats logged for this dataset.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 text-xs">
            {report.consolidatedAssumptions.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-4 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Layers className="h-4 w-4 text-blue-700" aria-hidden="true" />
                  <span>Statistical Assumptions</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {report.consolidatedAssumptions.slice(0, 12).map((a, idx) => (
                    <li key={`asmp_${idx}`}>
                      <span className="font-medium text-slate-800">{a.source}:</span> {a.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {report.consolidatedLimitations.length > 0 && (
              <div
                className={`rounded-lg border border-slate-200 p-4 space-y-2 ${
                  report.consolidatedAssumptions.length === 0 ? 'lg:col-span-2' : ''
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <span>Dataset &amp; Methodological Limitations</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {report.consolidatedLimitations.slice(0, 14).map((l, idx) => (
                    <li key={`lim_${idx}`}>
                      <span className="font-medium text-slate-800">{l.source}:</span> {l.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 15. Recommended Next Steps */}
      <section className="space-y-4">
        <SectionHeading number={15} title="Recommended Next Steps" />
        {report.consolidatedNextSteps.length > 0 ? (
          <div className="overflow-x-auto print:overflow-visible rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Step</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Action</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Owner</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Timeframe</th>
                  <th className="border-b border-slate-200 px-3.5 py-2.5 font-semibold">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.consolidatedNextSteps.map((step) => (
                  <tr key={`step_${step.stepNumber}`}>
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                      #{step.stepNumber}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">{step.action}</td>
                    <td className="px-3.5 py-2.5 text-slate-700">{step.owner}</td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-700">{step.timeframe}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{step.rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <BarChart3 className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>Run AI Recommendations, Statistical Analysis, or Business Insights to populate prioritized actions.</span>
          </div>
        )}
      </section>
    </article>
  );
};
