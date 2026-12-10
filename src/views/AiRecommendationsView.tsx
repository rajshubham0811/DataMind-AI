import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  buildGeminiProfilePayload,
  requestGeminiDatasetAnalysis,
  requestGeminiMlRecommendations,
} from '../services/aiAdvisor';
import { formatFileSize } from '../services/dataProcessing';
import { profileDataset } from '../services/dataProfiling';
import type {
  DatasetProfile,
  DatasetRecord,
  GeminiDatasetAnalysis,
  GeminiMlRecommendationsResult,
  NavSectionId,
  WorkspaceSettings,
} from '../types/analytics';
import { MlComparisonTable } from '../components/recommendations/MlComparisonTable';
import { ObjectiveRecommendationSection } from '../components/recommendations/ObjectiveRecommendationSection';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface AiRecommendationsViewProps {
  activeDataset: DatasetRecord | null;
  profile?: DatasetProfile | null;
  settings: WorkspaceSettings;
  analysisResult: GeminiDatasetAnalysis | null;
  mlRecommendations: GeminiMlRecommendationsResult | null;
  onAnalysisComplete: (
    dataset: DatasetRecord,
    analysis: GeminiDatasetAnalysis | null,
    mlResult: GeminiMlRecommendationsResult | null,
  ) => void;
  onNavigate: (section: NavSectionId) => void;
}

type ViewTab = 'ml' | 'overview' | 'governance';

const PROGRESS_STAGES = [
  { id: 1, label: 'Packaging dataset profile and representative samples' },
  { id: 2, label: 'Identifying analytical objectives and target variables with Gemini' },
  { id: 3, label: 'Ranking machine learning algorithms and trade-offs per objective' },
  { id: 4, label: 'Validating structured JSON recommendations' },
];

export const AiRecommendationsView: React.FC<AiRecommendationsViewProps> = ({
  activeDataset,
  profile: providedProfile,
  settings,
  analysisResult,
  mlRecommendations,
  onAnalysisComplete,
  onNavigate,
}) => {
  const [focusGoal, setFocusGoal] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ViewTab>('ml');
  const [selectedObjectiveFilter, setSelectedObjectiveFilter] = useState<string>('all');
  const [selectedCompareKeys, setSelectedCompareKeys] = useState<Set<string>>(
    new Set(),
  );

  const activeDatasetKey = activeDataset
    ? `${activeDataset.id}::${activeDataset.selectedWorksheet ?? 'csv'}`
    : null;

  useEffect(() => {
    setSelectedObjectiveFilter('all');
    setSelectedCompareKeys(new Set());
    setErrorMessage(null);
    setFocusGoal('');
    setActiveTab('ml');
  }, [activeDatasetKey]);

  const profile = useMemo(
    () => providedProfile ?? (activeDataset ? profileDataset(activeDataset) : null),
    [activeDataset, providedProfile],
  );

  const toggleCompareKey = (key: string) => {
    setSelectedCompareKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const runAnalysis = async (options?: { resumeMlOnly?: boolean }) => {
    if (!activeDataset || !profile || isAnalyzing) return;

    setErrorMessage(null);
    setIsAnalyzing(true);
    setActiveStageIndex(0);

    let completedAnalysis: GeminiDatasetAnalysis | null =
      options?.resumeMlOnly && analysisResult ? analysisResult : null;

    try {
      const payload = buildGeminiProfilePayload(
        activeDataset,
        profile,
        settings,
        focusGoal,
        completedAnalysis ? { priorAnalysis: completedAnalysis } : undefined,
      );

      if (!completedAnalysis) {
        setActiveStageIndex(1);
        completedAnalysis = await requestGeminiDatasetAnalysis(payload);
        onAnalysisComplete(activeDataset, completedAnalysis, null);
      }

      setActiveStageIndex(2);
      const mlResult = await requestGeminiMlRecommendations(payload);

      setActiveStageIndex(3);
      setSelectedObjectiveFilter('all');
      setSelectedCompareKeys(new Set());
      onAnalysisComplete(activeDataset, completedAnalysis, mlResult);
    } catch (err) {
      if (completedAnalysis && activeTab === 'ml') {
        setActiveTab('overview');
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to complete Gemini ML recommendation analysis. Please try again.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!activeDataset || !profile) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              AI Recommendations
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Intelligent ML algorithm recommendations, objective discovery, and target analysis powered by Google Gemini.
            </p>
          </div>
          <StatusIndicator label="Awaiting dataset" tone="neutral" />
        </div>

        <EmptyState
          icon={BrainCircuit}
          title="No dataset available for ML recommendations"
          description="Upload a CSV or Excel dataset first. DataMind AI will profile your dataset and invoke Google Gemini to recommend ranked machine learning algorithms for every viable objective."
          actionLabel="Upload Dataset"
          onAction={() => onNavigate('upload')}
        />
      </div>
    );
  }

  const hasResults = Boolean(analysisResult || mlRecommendations);
  const objectives = mlRecommendations?.objective_recommendations ?? [];
  const filteredObjectives =
    selectedObjectiveFilter === 'all'
      ? objectives
      : objectives.filter((o) => o.objective_name === selectedObjectiveFilter);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              AI & ML Recommendations
            </h1>
            <StatusIndicator
              label={
                isAnalyzing
                  ? 'Analyzing dataset'
                  : errorMessage
                    ? 'Analysis error'
                    : hasResults
                      ? 'Recommendations ready'
                      : 'Ready to analyze'
              }
              tone={
                isAnalyzing
                  ? 'info'
                  : errorMessage
                    ? 'error'
                    : hasResults
                      ? 'success'
                      : 'info'
              }
            />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {activeDataset.fileName} · {profile.overview.totalRows.toLocaleString()} rows ·{' '}
            {profile.overview.totalColumns} columns · {formatFileSize(activeDataset.fileSizeBytes)}
            {activeDataset.selectedWorksheet
              ? ` · Sheet: ${activeDataset.selectedWorksheet}`
              : ''}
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
            disabled={isAnalyzing}
            onClick={() => void runAnalysis()}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : hasResults ? (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isAnalyzing
                ? 'Analyzing...'
                : hasResults
                  ? 'Re-analyze Dataset'
                  : 'Analyze Dataset'}
            </span>
          </button>
        </div>
      </div>

      {/* Control Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="analytical-focus-goal"
              className="block text-xs font-medium text-slate-700"
            >
              Optional analytical objective or business question
            </label>
            <input
              id="analytical-focus-goal"
              type="text"
              value={focusGoal}
              disabled={isAnalyzing}
              onChange={(e) => setFocusGoal(e.target.value)}
              placeholder="e.g., Predict customer churn, segment buyers, forecast monthly revenue, or detect anomalies"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => void runAnalysis()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <BrainCircuit className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isAnalyzing ? 'Running ML Engine...' : 'Analyze & Recommend Algorithms'}
            </span>
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Dynamically evaluates dataset size, feature types, class balance, missingness, and temporal structure using Google Gemini.
        </p>
      </section>

      {/* Multi-Stage Loading Progress */}
      {isAnalyzing && (
        <div
          className="rounded-xl border border-blue-200 bg-white p-6 space-y-5"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Running Gemini ML Recommendation Engine
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Evaluating {profile.overview.totalColumns} columns and {profile.overview.totalRows.toLocaleString()} records for {activeDataset.fileName}.
              </p>
            </div>
          </div>

          <ol className="divide-y divide-slate-100 border-t border-slate-100">
            {PROGRESS_STAGES.map((stage, idx) => {
              const isDone = idx < activeStageIndex;
              const isCurrent = idx === activeStageIndex;
              return (
                <li
                  key={stage.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : isCurrent ? (
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <span
                        className="h-4 w-4 rounded-full border border-slate-300 inline-block shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={
                        isCurrent
                          ? 'font-medium text-slate-900'
                          : isDone
                            ? 'text-slate-700'
                            : 'text-slate-400'
                      }
                    >
                      {stage.label}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {isDone ? 'Done' : isCurrent ? 'In progress' : 'Pending'}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Error & Retry */}
      {errorMessage && !isAnalyzing && (
        <ErrorMessage
          title="Gemini ML recommendation error"
          message={errorMessage}
          onRetry={() =>
            void runAnalysis({
              resumeMlOnly: Boolean(analysisResult && !mlRecommendations),
            })
          }
          onDismiss={() => setErrorMessage(null)}
        />
      )}

      {/* Initial Empty State */}
      {!hasResults && !isAnalyzing && !errorMessage && (
        <EmptyState
          icon={BrainCircuit}
          title={`Ready to recommend ML algorithms for ${activeDataset.fileName}`}
          description="Click Analyze & Recommend Algorithms above to identify analytical objectives, potential target variables, and ranked machine learning algorithms tailored to your dataset."
          actionLabel="Analyze & Recommend Algorithms"
          onAction={() => void runAnalysis()}
        />
      )}

      {/* Results Tabs & Content */}
      {hasResults && !isAnalyzing && (
        <div className="space-y-6">
          <div
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit"
            role="tablist"
            aria-label="AI recommendation views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ml'}
              onClick={() => setActiveTab('ml')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'ml'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ranked ML Algorithms ({objectives.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => setActiveTab('overview')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dataset Assessment & Variables
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'governance'}
              onClick={() => setActiveTab('governance')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'governance'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quality, Limitations & Next Steps
            </button>
          </div>

          {/* TAB 1: Phase 5 ML Algorithm Recommendation Engine */}
          {activeTab === 'ml' && !mlRecommendations && (
            <EmptyState
              icon={BrainCircuit}
              title="ML algorithm rankings not generated yet"
              description="The initial dataset assessment completed, but ranked machine learning recommendations have not been generated yet. Click Complete ML Recommendations below without re-running Step 1."
              actionLabel="Complete ML Recommendations"
              onAction={() => void runAnalysis({ resumeMlOnly: true })}
            />
          )}

          {activeTab === 'ml' && mlRecommendations && (
            <div className="space-y-6">
              {/* Modeling Strategy & Advisory Disclaimer */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Overall Modeling Strategy
                  </h2>
                  <StatusIndicator
                    label={
                      mlRecommendations.has_supervised_target
                        ? 'Supervised & exploratory paths available'
                        : 'Unsupervised / descriptive recommended'
                    }
                    tone={mlRecommendations.has_supervised_target ? 'success' : 'info'}
                  />
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {mlRecommendations.overall_modeling_strategy}
                </p>
                <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  <span>
                    Suitability ratings reflect architectural advisory assessments based on your dataset&rsquo;s profile. No models have been trained and no model accuracy figures are claimed.
                  </span>
                </div>
              </div>

              {/* Objective Filter Bar */}
              {objectives.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 mr-1">
                    Filter by objective:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedObjectiveFilter('all')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedObjectiveFilter === 'all'
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    All Objectives ({objectives.length})
                  </button>
                  {objectives.map((obj) => (
                    <button
                      key={obj.objective_name}
                      type="button"
                      onClick={() => setSelectedObjectiveFilter(obj.objective_name)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedObjectiveFilter === obj.objective_name
                          ? 'bg-navy-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {obj.objective_name}
                    </button>
                  ))}
                </div>
              )}

              {/* Objective-Specific Recommendation Sections */}
              <div className="space-y-8">
                {filteredObjectives.map((obj) => (
                  <ObjectiveRecommendationSection
                    key={obj.objective_name}
                    objective={obj}
                    selectedCompareKeys={selectedCompareKeys}
                    onToggleCompare={toggleCompareKey}
                  />
                ))}
              </div>

              {/* Side-by-Side Comparison Table */}
              <MlComparisonTable
                objectives={filteredObjectives}
                selectedCompareKeys={selectedCompareKeys}
                onClearCompareSelection={() => setSelectedCompareKeys(new Set())}
              />
            </div>
          )}

          {/* TAB 2: Phase 4 Dataset Assessment & Target/Input Variables */}
          {activeTab === 'overview' && analysisResult && (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
                <div className="p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Executive Summary
                    </h2>
                    <span className="text-xs text-slate-500">
                      {analysisResult.modelUsed} ·{' '}
                      {new Date(analysisResult.generatedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {analysisResult.executive_summary}
                  </p>
                </div>

                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Dataset Assessment
                    </h3>
                    <StatusIndicator
                      label={analysisResult.dataset_assessment.readiness_level}
                      tone={
                        analysisResult.dataset_assessment.readiness_level
                          .toLowerCase()
                          .includes('ready')
                          ? 'success'
                          : 'info'
                      }
                    />
                  </div>
                  <dl className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                    <div className="space-y-1">
                      <dt className="font-medium text-slate-500">Overall Suitability</dt>
                      <dd className="text-slate-800 leading-relaxed">
                        {analysisResult.dataset_assessment.overall_suitability}
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="font-medium text-slate-500">Sample Size Adequacy</dt>
                      <dd className="text-slate-800 leading-relaxed">
                        {analysisResult.dataset_assessment.sample_size_adequacy}
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="font-medium text-slate-500">Feature Richness</dt>
                      <dd className="text-slate-800 leading-relaxed">
                        {analysisResult.dataset_assessment.feature_richness}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-slate-900">
                        Potential Target Variables
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Candidate outcome columns identified by Gemini.
                      </p>
                    </div>
                    <Target className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                  </div>
                  {analysisResult.target_variables.length === 0 ? (
                    <p className="px-5 py-8 text-xs text-slate-500">
                      No supervised target variable identified; unsupervised modeling is recommended.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {analysisResult.target_variables.map((target, idx) => (
                        <li key={`${target.column_name}_${idx}`} className="px-5 py-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {target.column_name}
                            </span>
                            <span className="text-xs font-medium text-indigo-700">
                              {target.task_type}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {target.rationale}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Considerations: {target.modeling_considerations}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-sm font-semibold text-slate-900">
                      Input Variables & Feature Roles
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Predictor importance and handling guidance.
                    </p>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {analysisResult.input_variables.map((col, idx) => (
                      <li key={`${col.column_name}_${idx}`} className="px-5 py-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {col.column_name}
                          </span>
                          <span className="text-xs text-slate-600">{col.role}</span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {col.importance_rationale}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          )}

          {/* TAB 3: Quality Impacts, Limitations & Next Steps */}
          {activeTab === 'governance' && analysisResult && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-sm font-semibold text-slate-900">
                      AI Quality Impact Assessment
                    </h2>
                  </div>
                  {analysisResult.data_quality_issues.length === 0 ? (
                    <p className="px-5 py-6 text-xs text-slate-500">
                      No major modeling blockers flagged.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {analysisResult.data_quality_issues.map((issue, idx) => (
                        <li key={`${issue.issue}_${idx}`} className="px-5 py-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {issue.issue}
                            </span>
                            <StatusIndicator
                              label={issue.severity}
                              tone={
                                issue.severity.toLowerCase().includes('crit') ||
                                issue.severity.toLowerCase().includes('high')
                                  ? 'error'
                                  : 'warning'
                              }
                            />
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {issue.impact_on_modeling}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  <div className="border-b border-slate-200 px-5 py-4">
                    <h2 className="font-display text-sm font-semibold text-slate-900">
                      AI Preprocessing Roadmap
                    </h2>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {analysisResult.preprocessing_recommendations.map((prep, idx) => (
                      <li key={`${prep.step}_${idx}`} className="px-5 py-4 space-y-1.5">
                        <div className="text-xs font-semibold text-slate-900">
                          {prep.step}
                        </div>
                        <p className="text-xs text-slate-700">
                          <span className="font-medium">Technique: </span>
                          {prep.technique}
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {prep.reason}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                    <h2 className="font-display text-sm font-semibold text-slate-900">
                      Dataset & Analytical Limitations
                    </h2>
                  </div>
                  <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 leading-relaxed">
                    {analysisResult.limitations.map((limitation, idx) => (
                      <li key={idx}>{limitation}</li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-semibold text-slate-900">
                      Recommended Next Steps
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigate('reports')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                    >
                      <span>Export Report</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
                    {analysisResult.next_steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </section>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
