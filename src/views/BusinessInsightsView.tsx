import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Info,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  buildGeminiProfilePayload,
  requestGeminiBusinessInsights,
} from '../services/aiAdvisor';
import { formatFileSize } from '../services/dataProcessing';
import { profileDataset } from '../services/dataProfiling';
import { computeEmpiricalStatistics } from '../services/statisticalAnalysis';
import type {
  DatasetEmpiricalStatistics,
  DatasetProfile,
  DatasetRecord,
  GeminiBusinessInsightsResult,
  GeminiDatasetAnalysis,
  NavSectionId,
  WorkspaceSettings,
} from '../types/analytics';
import { BusinessOpportunityCard } from '../components/insights/BusinessOpportunityCard';
import { GroupAndTrendChartPanel } from '../components/statistics/GroupAndTrendChartPanel';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface BusinessInsightsViewProps {
  activeDataset: DatasetRecord | null;
  profile?: DatasetProfile | null;
  empiricalStats?: DatasetEmpiricalStatistics | null;
  settings: WorkspaceSettings;
  geminiAnalysis: GeminiDatasetAnalysis | null;
  businessInsights: GeminiBusinessInsightsResult | null;
  onInsightsComplete: (
    dataset: DatasetRecord,
    result: GeminiBusinessInsightsResult,
  ) => void;
  onNavigate: (section: NavSectionId) => void;
}

interface ActionRow extends Record<string, unknown> {
  id: string;
  action: string;
  owner_department: string;
  timeframe: string;
  rationale: string;
}

export const BusinessInsightsView: React.FC<BusinessInsightsViewProps> = ({
  activeDataset,
  profile: providedProfile,
  empiricalStats: providedEmpirical,
  settings,
  geminiAnalysis,
  businessInsights,
  onInsightsComplete,
  onNavigate,
}) => {
  const [businessQuestion, setBusinessQuestion] = useState('');
  const [loadingDatasetKey, setLoadingDatasetKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');

  const activeDatasetKey = activeDataset
    ? `${activeDataset.id}::${activeDataset.selectedWorksheet ?? 'csv'}`
    : null;
  const activeKeyRef = useRef<string | null>(activeDatasetKey);
  activeKeyRef.current = activeDatasetKey;

  const isLoading = loadingDatasetKey !== null && loadingDatasetKey === activeDatasetKey;

  useEffect(() => {
    setDepartmentFilter('all');
    setErrorMessage(null);
    setBusinessQuestion('');
  }, [activeDatasetKey]);

  const profile = useMemo(
    () => providedProfile ?? (activeDataset ? profileDataset(activeDataset) : null),
    [activeDataset, providedProfile],
  );

  const empirical = useMemo(
    () =>
      providedEmpirical ??
      (activeDataset && profile
        ? computeEmpiricalStatistics(activeDataset, profile)
        : null),
    [activeDataset, profile, providedEmpirical],
  );

  const runInsightsEngine = async () => {
    if (!activeDataset || !profile || !empirical || isLoading || !activeDatasetKey) {
      return;
    }

    const requestDataset = activeDataset;
    const requestKey = activeDatasetKey;

    setErrorMessage(null);
    setLoadingDatasetKey(requestKey);

    try {
      const payload = buildGeminiProfilePayload(
        requestDataset,
        profile,
        settings,
        businessQuestion,
        {
          empiricalStats: empirical,
          priorAnalysis: geminiAnalysis,
        },
      );
      const result = await requestGeminiBusinessInsights(payload);
      if (activeKeyRef.current === requestKey) {
        setDepartmentFilter('all');
      }
      onInsightsComplete(requestDataset, result);
    } catch (err) {
      if (activeKeyRef.current === requestKey) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Failed to generate business intelligence insights.',
        );
      }
    } finally {
      setLoadingDatasetKey((prev) => (prev === requestKey ? null : prev));
    }
  };

  if (!activeDataset || !profile || !empirical) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              Business Insights
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Translate statistical patterns and machine learning readiness into practical business decisions.
            </p>
          </div>
          <StatusIndicator label="Awaiting dataset" tone="neutral" />
        </div>

        <EmptyState
          icon={Lightbulb}
          title="No dataset selected for business intelligence"
          description="Upload a CSV or Excel dataset first to translate its actual columns and observed patterns into practical business opportunities."
          actionLabel="Upload Dataset"
          onAction={() => onNavigate('upload')}
        />
      </div>
    );
  }

  const opportunities = businessInsights?.business_opportunities ?? [];
  const departments = Array.from(
    new Set(opportunities.map((o) => o.relevant_department)),
  );
  const filteredOpportunities =
    departmentFilter === 'all'
      ? opportunities
      : opportunities.filter((o) => o.relevant_department === departmentFilter);

  const highImpactCount = opportunities.filter(
    (o) => o.priority_level === 'High Impact',
  ).length;

  const actionRows: ActionRow[] = (businessInsights?.strategic_recommendations ?? []).map(
    (rec, idx) => ({
      id: `bi_act_${idx}`,
      action: rec.action,
      owner_department: rec.owner_department,
      timeframe: rec.timeframe,
      rationale: rec.rationale,
    }),
  );

  const actionColumns: DataTableColumn<ActionRow>[] = [
    {
      key: 'action',
      header: 'Recommended Action',
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-900">{row.action}</span>
      ),
    },
    {
      key: 'owner_department',
      header: 'Department',
      sortable: true,
    },
    {
      key: 'timeframe',
      header: 'Timeframe',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-700">{row.timeframe}</span>
      ),
    },
    {
      key: 'rationale',
      header: 'Supporting Rationale',
      render: (row) => (
        <span className="block max-w-[340px] text-xs text-slate-600 leading-relaxed">
          {row.rationale}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              Business Intelligence &amp; Insights
            </h1>
            <StatusIndicator
              label={
                isLoading
                  ? 'Synthesizing opportunities'
                  : businessInsights
                    ? 'Insights ready'
                    : 'Ready to synthesize'
              }
              tone={isLoading ? 'info' : businessInsights ? 'success' : 'info'}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {activeDataset.fileName} · {profile.overview.totalRows.toLocaleString()} rows ·{' '}
            {profile.overview.totalColumns} columns · Domain: {settings.defaultDomainContext} ·{' '}
            {formatFileSize(activeDataset.fileSizeBytes)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('statistics')}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Statistical Analysis
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void runInsightsEngine()}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : businessInsights ? (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isLoading
                ? 'Synthesizing...'
                : businessInsights
                  ? 'Refresh Insights'
                  : 'Generate Business Insights'}
            </span>
          </button>
        </div>
      </div>

      {/* Control Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="bi-focus-question"
              className="block text-xs font-medium text-slate-700"
            >
              Optional business decision or department focus
            </label>
            <input
              id="bi-focus-question"
              type="text"
              value={businessQuestion}
              disabled={isLoading}
              onChange={(e) => setBusinessQuestion(e.target.value)}
              placeholder="e.g., How can Marketing reduce customer churn, or where should Operations optimize inventory?"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => void runInsightsEngine()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isLoading ? 'Generating Insights...' : 'Generate Business Insights'}
            </span>
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Distinguishes verified facts observed in your spreadsheet from AI-proposed business opportunities and potential outcomes.
        </p>
      </section>

      {errorMessage && !isLoading && (
        <ErrorMessage
          title="Business insights generation error"
          message={errorMessage}
          onRetry={() => void runInsightsEngine()}
          onDismiss={() => setErrorMessage(null)}
        />
      )}

      {/* Supporting Empirical Visuals if available */}
      {(empirical.groupComparisons.length > 0 || empirical.timeTrends.length > 0) && (
        <section aria-label="Supporting observed business metrics" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Supporting Observed Data Metrics
            </h2>
            <span className="text-xs font-medium text-emerald-700">
              Observed directly from dataset
            </span>
          </div>
          <GroupAndTrendChartPanel empirical={empirical} titlePrefix="Observed" />
        </section>
      )}

      {!businessInsights && !isLoading && !errorMessage && (
        <EmptyState
          icon={Lightbulb}
          title={`Translate ${activeDataset.fileName} into business decisions`}
          description="Click Generate Business Insights above to map your dataset columns and observed relationships to department-level opportunities, expected outcomes, and decision applications."
          actionLabel="Generate Business Insights"
          onAction={() => void runInsightsEngine()}
        />
      )}

      {businessInsights && !isLoading && (
        <div className="space-y-7">
          {/* Executive KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Business Opportunities"
              value={opportunities.length}
              helperText="Grounded in detected columns"
              icon={Lightbulb}
              accent="navy"
            />
            <KpiCard
              label="High-Impact Applications"
              value={highImpactCount}
              helperText="Prioritized by dataset readiness"
              icon={Target}
              accent="blue"
            />
            <KpiCard
              label="Departments Covered"
              value={departments.length}
              helperText={departments.slice(0, 2).join(', ') || 'Cross-functional'}
              icon={Briefcase}
              accent="violet"
            />
            <KpiCard
              label="Actionable Roadmap Steps"
              value={businessInsights.strategic_recommendations.length}
              helperText="Assigned by owner and timeframe"
              icon={CheckCircle2}
              accent="slate"
            />
          </div>

          {/* Executive Narrative & Observed Facts vs AI Possibilities */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Executive Business Narrative
                </h2>
                <span className="text-xs font-medium text-blue-700">
                  AI-synthesized strategy
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {businessInsights.executive_narrative}
              </p>
              <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span>
                  Expected outcomes describe potential operational improvements based on your data schema. Actual business impact depends on downstream validation, domain execution, and data completeness.
                </span>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden lg:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Observed Data Signals
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Factual evidence directly measured in your file.
                  </p>
                </div>
                <span className="text-xs font-medium text-emerald-700">
                  Observed facts
                </span>
              </div>
              {businessInsights.observed_data_signals.length === 0 ? (
                <p className="px-5 py-4 text-xs text-slate-500">
                  No additional factual data signals were highlighted for this subset.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {businessInsights.observed_data_signals.map((signal, idx) => (
                    <li key={idx} className="px-5 py-3 text-xs text-slate-700 leading-relaxed">
                      {signal}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Department Filter */}
          {departments.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 mr-1">
                Filter by department:
              </span>
              <button
                type="button"
                onClick={() => setDepartmentFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  departmentFilter === 'all'
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                All Departments ({opportunities.length})
              </button>
              {departments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDepartmentFilter(dept)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    departmentFilter === dept
                      ? 'bg-navy-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>
          )}

          {/* Business Opportunity Cards */}
          <section aria-labelledby="opportunities-heading" className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="opportunities-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Business Opportunity Applications
              </h2>
              <span className="text-xs text-slate-500">
                Showing {filteredOpportunities.length} of {opportunities.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {filteredOpportunities.map((opp, idx) => (
                <BusinessOpportunityCard
                  key={`${opp.relevant_department}__${opp.title}`}
                  opportunity={opp}
                  defaultExpanded={idx === 0 && departmentFilter === 'all'}
                />
              ))}
            </div>
          </section>

          {/* Strategic Roadmap Table */}
          {actionRows.length > 0 && (
            <DataTable
              title="Decision-Making Action Plan"
              subtitle="Practical next actions organized by department ownership and execution horizon."
              columns={actionColumns}
              data={actionRows}
              rowKey={(row) => row.id}
            />
          )}

          {/* Key Caveats & Report Export */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Analytical &amp; Decision Limitations
                </h2>
              </div>
              {businessInsights.key_caveats.length > 0 ? (
                <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 leading-relaxed">
                  {businessInsights.key_caveats.map((caveat, idx) => (
                    <li key={idx}>{caveat}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  Treat AI-proposed business outcomes as hypotheses requiring validation against domain constraints and downstream pilot metrics.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
            >
              <span>Include in Executive Report</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
