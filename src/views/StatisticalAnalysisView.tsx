import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  BookOpen,
  GitCompare,
  Loader2,
  RefreshCw,
  Sigma,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  buildGeminiProfilePayload,
  requestGeminiStatisticalAnalysis,
} from '../services/aiAdvisor';
import { formatFileSize } from '../services/dataProcessing';
import { profileDataset } from '../services/dataProfiling';
import { computeEmpiricalStatistics } from '../services/statisticalAnalysis';
import type {
  DatasetEmpiricalStatistics,
  DatasetProfile,
  DatasetRecord,
  GeminiDatasetAnalysis,
  GeminiStatisticalAnalysisResult,
  NavSectionId,
  WorkspaceSettings,
} from '../types/analytics';
import { CorrelationHeatmapPanel } from '../components/statistics/CorrelationHeatmapPanel';
import { GroupAndTrendChartPanel } from '../components/statistics/GroupAndTrendChartPanel';
import { StatisticalTechniqueCard } from '../components/statistics/StatisticalTechniqueCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface StatisticalAnalysisViewProps {
  activeDataset: DatasetRecord | null;
  profile?: DatasetProfile | null;
  empiricalStats?: DatasetEmpiricalStatistics | null;
  settings: WorkspaceSettings;
  geminiAnalysis: GeminiDatasetAnalysis | null;
  statisticalAnalysis: GeminiStatisticalAnalysisResult | null;
  onStatisticsComplete: (
    dataset: DatasetRecord,
    result: GeminiStatisticalAnalysisResult,
  ) => void;
  onNavigate: (section: NavSectionId) => void;
}

export const StatisticalAnalysisView: React.FC<StatisticalAnalysisViewProps> = ({
  activeDataset,
  profile: providedProfile,
  empiricalStats: providedEmpirical,
  settings,
  geminiAnalysis,
  statisticalAnalysis,
  onStatisticsComplete,
  onNavigate,
}) => {
  const [focusQuestion, setFocusQuestion] = useState('');
  const [loadingDatasetKey, setLoadingDatasetKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const activeDatasetKey = activeDataset
    ? `${activeDataset.id}::${activeDataset.selectedWorksheet ?? 'csv'}`
    : null;
  const activeKeyRef = useRef<string | null>(activeDatasetKey);
  activeKeyRef.current = activeDatasetKey;

  const isLoading = loadingDatasetKey !== null && loadingDatasetKey === activeDatasetKey;

  useEffect(() => {
    setSelectedCategory('all');
    setErrorMessage(null);
    setFocusQuestion('');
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

  const runStatisticalAdvisor = async () => {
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
        focusQuestion,
        {
          empiricalStats: empirical,
          priorAnalysis: geminiAnalysis,
        },
      );
      const result = await requestGeminiStatisticalAnalysis(payload);
      if (activeKeyRef.current === requestKey) {
        setSelectedCategory('all');
      }
      onStatisticsComplete(requestDataset, result);
    } catch (err) {
      if (activeKeyRef.current === requestKey) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Failed to generate statistical technique recommendations.',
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
              Statistical Analysis
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Empirical correlation matrices, group comparisons, and dataset-specific statistical test recommendations.
            </p>
          </div>
          <StatusIndicator label="Awaiting dataset" tone="neutral" />
        </div>

        <EmptyState
          icon={Sigma}
          title="No dataset selected for statistical analysis"
          description="Upload a CSV or Excel dataset first to compute empirical correlation matrices, group comparisons, and Gemini-recommended statistical tests."
          actionLabel="Upload Dataset"
          onAction={() => onNavigate('upload')}
        />
      </div>
    );
  }

  const strongestPair = empirical.topCorrelations[0] ?? null;
  const categories = Array.from(
    new Set(statisticalAnalysis?.recommended_techniques.map((t) => t.category) ?? []),
  );
  const filteredTechniques =
    statisticalAnalysis && selectedCategory !== 'all'
      ? statisticalAnalysis.recommended_techniques.filter(
          (t) => t.category === selectedCategory,
        )
      : statisticalAnalysis?.recommended_techniques ?? [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              Statistical Analysis
            </h1>
            <StatusIndicator
              label={
                isLoading
                  ? 'Evaluating techniques'
                  : statisticalAnalysis
                    ? 'Techniques recommended'
                    : 'Empirical diagnostics ready'
              }
              tone={isLoading ? 'info' : statisticalAnalysis ? 'success' : 'info'}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {activeDataset.fileName} · {profile.overview.totalRows.toLocaleString()} rows ·{' '}
            {profile.overview.numericalColumns} numerical &amp;{' '}
            {profile.overview.categoricalColumns} categorical columns ·{' '}
            {formatFileSize(activeDataset.fileSizeBytes)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('profiling')}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            View Data Profile
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void runStatisticalAdvisor()}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : statisticalAnalysis ? (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isLoading
                ? 'Analyzing...'
                : statisticalAnalysis
                  ? 'Refresh Recommendations'
                  : 'Recommend Statistical Techniques'}
            </span>
          </button>
        </div>
      </div>

      {/* SECTION 1: Observed Empirical Statistics */}
      <section aria-labelledby="observed-stats-heading" className="space-y-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2
              id="observed-stats-heading"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Observed Dataset Relationships
            </h2>
            <p className="text-xs text-slate-500">
              Calculated directly from your uploaded rows — verified empirical facts before statistical modeling.
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-700">
            Observed facts · Alpha = {(1 - Number(settings.confidenceThreshold)).toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Numeric Pairs Tested"
            value={empirical.topCorrelations.length}
            helperText={`Across ${empirical.matrixColumns.length} non-constant numeric columns`}
            icon={GitCompare}
            accent="navy"
          />
          <KpiCard
            label="Strongest Correlation |r|"
            value={strongestPair ? Math.abs(strongestPair.pearsonR).toFixed(2) : '—'}
            helperText={
              strongestPair
                ? `${strongestPair.colA} ↔ ${strongestPair.colB} (${strongestPair.strength})`
                : 'Needs at least 2 numeric columns'
            }
            icon={Sigma}
            accent="blue"
          />
          <KpiCard
            label="Group Comparison Views"
            value={empirical.groupComparisons.length}
            helperText="Categorical × numeric breakdowns available"
            icon={BookOpen}
            accent="violet"
          />
          <KpiCard
            label="Time-Series Signals"
            value={empirical.timeTrends.length}
            helperText={
              empirical.timeTrends.length > 0
                ? 'Chronological date × metric trends detected'
                : 'No temporal date column detected'
            }
            icon={TrendingUp}
            accent="slate"
          />
        </div>

        <CorrelationHeatmapPanel empirical={empirical} />

        <GroupAndTrendChartPanel empirical={empirical} titlePrefix="Observed" />
      </section>

      {/* SECTION 2: Gemini Module A Statistical Technique Advisor */}
      <section aria-labelledby="ai-stats-heading" className="space-y-5 border-t border-slate-200 pt-7">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2
              id="ai-stats-heading"
              className="font-display text-lg font-semibold text-slate-900"
            >
              AI-Recommended Statistical Techniques
            </h2>
            <p className="text-xs text-slate-500">
              Tailored tests and quantitative methods selected by Google Gemini based on your actual variable types.
            </p>
          </div>
          <span className="text-xs font-medium text-blue-700">
            AI advisory recommendations
          </span>
        </div>

        {/* Control Bar */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="stats-focus-question"
                className="block text-xs font-medium text-slate-700"
              >
                Optional statistical hypothesis or question
              </label>
              <input
                id="stats-focus-question"
                type="text"
                value={focusQuestion}
                disabled={isLoading}
                onChange={(e) => setFocusQuestion(e.target.value)}
                placeholder="e.g., Does contract type significantly affect monthly charges, or are metrics correlated?"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => void runStatisticalAdvisor()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sigma className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isLoading ? 'Generating Plan...' : 'Recommend Statistical Techniques'}
              </span>
            </button>
          </div>
        </div>

        {errorMessage && !isLoading && (
          <ErrorMessage
            title="Statistical advisor error"
            message={errorMessage}
            onRetry={() => void runStatisticalAdvisor()}
            onDismiss={() => setErrorMessage(null)}
          />
        )}

        {!statisticalAnalysis && !isLoading && !errorMessage && (
          <EmptyState
            icon={Sigma}
            title={`Generate statistical test plan for ${activeDataset.fileName}`}
            description="Click Recommend Statistical Techniques above to receive dataset-specific tests (such as T-tests, ANOVA, Chi-square, regression, PCA, or time-series checks) explained in plain English."
            actionLabel="Recommend Statistical Techniques"
            onAction={() => void runStatisticalAdvisor()}
          />
        )}

        {statisticalAnalysis && !isLoading && (
          <div className="space-y-6">
            {/* Overview */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Statistical Suitability Overview
                </h3>
                <span className="text-xs text-slate-500">
                  {statisticalAnalysis.modelUsed} ·{' '}
                  {new Date(statisticalAnalysis.generatedAt).toLocaleString()}
                </span>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {statisticalAnalysis.statistical_overview}
              </p>
            </div>

            {/* Category Filter Tabs */}
            {categories.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedCategory === 'all'
                      ? 'bg-navy-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  All Techniques ({statisticalAnalysis.recommended_techniques.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedCategory === cat
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Technique Cards */}
            <div className="grid grid-cols-1 gap-5">
              {filteredTechniques.map((tech, idx) => (
                <StatisticalTechniqueCard
                  key={`${tech.category}__${tech.name}`}
                  technique={tech}
                  defaultExpanded={idx === 0 && selectedCategory === 'all'}
                />
              ))}
            </div>

            {/* Excluded Techniques & Plain-Language Glossary */}
            {(statisticalAnalysis.excluded_techniques.length > 0 ||
              statisticalAnalysis.plain_language_glossary.length > 0) && (
              <div
                className={`grid grid-cols-1 gap-6 ${
                  statisticalAnalysis.excluded_techniques.length > 0 &&
                  statisticalAnalysis.plain_language_glossary.length > 0
                    ? 'lg:grid-cols-2'
                    : ''
                }`}
              >
              {statisticalAnalysis.excluded_techniques.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900">
                        Techniques Excluded as Unsuitable
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Methods omitted because this dataset lacks required columns or structure.
                      </p>
                    </div>
                    <Ban className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {statisticalAnalysis.excluded_techniques.map((ex, idx) => (
                      <li key={`${ex.technique_name}_${idx}`} className="px-5 py-3.5 space-y-1">
                        <div className="text-xs font-semibold text-slate-900">
                          {ex.technique_name}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {ex.reason_not_applicable}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {statisticalAnalysis.plain_language_glossary.length > 0 && (
                <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900">
                        Plain-Language Statistical Glossary
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Quick reference for non-technical readers interpreting these methods.
                      </p>
                    </div>
                    <BookOpen className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                  </div>
                  <dl className="divide-y divide-slate-100">
                    {statisticalAnalysis.plain_language_glossary.map((item, idx) => (
                      <div key={`${item.term}_${idx}`} className="px-5 py-3.5 space-y-1">
                        <dt className="text-xs font-semibold text-slate-900">{item.term}</dt>
                        <dd className="text-xs text-slate-600 leading-relaxed">
                          {item.plain_explanation}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
