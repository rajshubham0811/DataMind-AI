export type NavSectionId =
  | 'dashboard'
  | 'upload'
  | 'profiling'
  | 'recommendations'
  | 'statistics'
  | 'insights'
  | 'reports'
  | 'settings';

export type DatasetFormat = 'csv' | 'xlsx' | 'xls';

export type ColumnInferredType =
  | 'numeric'
  | 'categorical'
  | 'boolean'
  | 'datetime'
  | 'unknown';

export type ProfiledColumnType =
  | 'numerical'
  | 'categorical'
  | 'datetime'
  | 'boolean'
  | 'identifier'
  | 'empty';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'error';

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ColumnSchemaSummary {
  key: string;
  name: string;
  originalHeader: string;
  inferredType: ColumnInferredType;
  nonNullCount: number;
  missingCount: number;
  sampleValues: string[];
}

export interface DatasetProcessingDiagnostics {
  emptyRowsSkipped: number;
  missingHeadersGenerated: number;
  duplicateHeadersRenamed: number;
  raggedRowsExtended: number;
}

export interface DatasetRecord {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  format: DatasetFormat;
  uploadedAt: string;
  worksheetNames: string[];
  selectedWorksheet: string | null;
  rowCount: number;
  columnCount: number;
  columns: ColumnSchemaSummary[];
  rows: Record<string, string>[];
  previewRows: Record<string, string>[];
  diagnostics: DatasetProcessingDiagnostics;
  rawWorkbook?: unknown;
}

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface NumericalColumnStats {
  columnKey: string;
  columnName: string;
  count: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  outlierCount: number;
  outlierPercentage: number;
  lowerFence: number;
  upperFence: number;
  sampleOutliers: number[];
  isSkewed: boolean;
  histogram: HistogramBin[];
}

export interface CategoryFrequencyItem {
  value: string;
  count: number;
  percentage: number;
}

export interface CategoricalColumnStats {
  columnKey: string;
  columnName: string;
  nonNullCount: number;
  uniqueCount: number;
  mostFrequentCategory: string;
  mostFrequentCount: number;
  mostFrequentPercentage: number;
  distribution: CategoryFrequencyItem[];
  highCardinalityWarning: boolean;
  highCardinalityReason?: string;
}

export interface ProfiledColumn {
  key: string;
  name: string;
  originalHeader: string;
  detectedType: ProfiledColumnType;
  missingCount: number;
  missingPercentage: number;
  nonNullCount: number;
  uniqueCount: number;
  sampleValues: string[];
  analyticalRelevance: string;
  isConstant: boolean;
  isPotentialIdentifier: boolean;
  hasMixedTypes: boolean;
  mixedTypeNote?: string;
}

export type DataQualitySeverity = 'critical' | 'warning' | 'info';

export type DataQualityCategory =
  | 'missing_values'
  | 'duplicate_rows'
  | 'constant_column'
  | 'empty_column'
  | 'mixed_types'
  | 'inconsistent_values'
  | 'outliers'
  | 'suspicious_identifier';

export interface DataQualityIssue {
  id: string;
  category: DataQualityCategory;
  severity: DataQualitySeverity;
  title: string;
  description: string;
  affectedColumns: string[];
  affectedCount: number;
}

export type PreprocessingActionType =
  | 'imputation'
  | 'deduplication'
  | 'encoding'
  | 'scaling'
  | 'standardisation'
  | 'normalisation'
  | 'outlier_treatment'
  | 'feature_selection'
  | 'date_transformation';

export interface PreprocessingRecommendation {
  id: string;
  actionType: PreprocessingActionType;
  title: string;
  targetColumns: string[];
  rationale: string;
  suggestedTechnique: string;
}

export interface DatasetProfile {
  datasetId: string;
  fileName: string;
  selectedWorksheet: string | null;
  generatedAt: string;
  overview: {
    totalRows: number;
    totalColumns: number;
    numericalColumns: number;
    categoricalColumns: number;
    datetimeColumns: number;
    booleanColumns: number;
    identifierColumns: number;
    emptyColumns: number;
    duplicateRows: number;
    duplicateRowPercentage: number;
    totalMissingCells: number;
    overallCompletenessPercentage: number;
  };
  columns: ProfiledColumn[];
  numericalAnalysis: NumericalColumnStats[];
  categoricalAnalysis: CategoricalColumnStats[];
  qualityIssues: DataQualityIssue[];
  preprocessingRecommendations: PreprocessingRecommendation[];
}

export interface UploadProgressState {
  percent: number;
  stage: string;
}

export interface AnalysisSession {
  id: string;
  datasetId: string;
  datasetName: string;
  createdAt: string;
  status: 'uploaded' | 'profiled' | 'analyzed';
  summary: string;
}

export interface GeminiAnalysisRequestPayload {
  datasetMeta: {
    id: string;
    fileName: string;
    format: DatasetFormat;
    selectedWorksheet: string | null;
    totalRows: number;
    totalColumns: number;
    duplicateRows: number;
    overallCompletenessPercentage: number;
  };
  workspaceContext: {
    domainContext: WorkspaceSettings['defaultDomainContext'];
    missingValueStrategy: WorkspaceSettings['missingValueStrategy'];
    confidenceThreshold: WorkspaceSettings['confidenceThreshold'];
    userFocusGoal?: string;
  };
  columns: {
    name: string;
    detectedType: ProfiledColumnType;
    missingCount: number;
    missingPercentage: number;
    uniqueCount: number;
    isConstant: boolean;
    isPotentialIdentifier: boolean;
    hasMixedTypes: boolean;
    analyticalRelevance: string;
    sampleValues: string[];
  }[];
  numericalSummaries: {
    columnName: string;
    count: number;
    mean: number;
    median: number;
    min: number;
    max: number;
    stdDev: number;
    q1: number;
    q3: number;
    iqr: number;
    outlierCount: number;
    isSkewed: boolean;
  }[];
  categoricalDistributions: {
    columnName: string;
    uniqueCount: number;
    mostFrequentCategory: string;
    mostFrequentPercentage: number;
    highCardinalityWarning: boolean;
    topCategories: { value: string; count: number; percentage: number }[];
  }[];
  potentialTargetCandidates: string[];
  dataQualityIssues: {
    severity: DataQualitySeverity;
    category: DataQualityCategory;
    title: string;
    description: string;
    affectedColumns: string[];
  }[];
  representativeSamples: Record<string, string>[];
  empiricalSummary?: {
    topCorrelations: {
      colA: string;
      colB: string;
      pearsonR: number;
      covariance: number;
      sampleSize: number;
      strength: string;
    }[];
    groupComparisons: {
      categoricalColumn: string;
      numericColumn: string;
      groups: { category: string; count: number; mean: number }[];
    }[];
    timeTrends: {
      dateColumn: string;
      valueColumn: string;
      pointCount: number;
      changePercent: number | null;
    }[];
  };
  priorAnalysisSummary?: string;
}

export interface GeminiDatasetAnalysis {
  modelUsed: string;
  generatedAt: string;
  executive_summary: string;
  dataset_assessment: {
    readiness_level: string;
    overall_suitability: string;
    sample_size_adequacy: string;
    feature_richness: string;
  };
  analytical_objectives: {
    objective: string;
    problem_type: string;
    business_value: string;
    feasibility: string;
  }[];
  target_variables: {
    column_name: string;
    task_type: string;
    rationale: string;
    modeling_considerations: string;
  }[];
  input_variables: {
    column_name: string;
    role: string;
    importance_rationale: string;
  }[];
  data_quality_issues: {
    issue: string;
    severity: string;
    affected_columns: string[];
    impact_on_modeling: string;
  }[];
  preprocessing_recommendations: {
    step: string;
    target_columns: string[];
    technique: string;
    reason: string;
  }[];
  initial_recommendations: {
    approach: string;
    category: string;
    why_recommended: string;
    expected_tradeoffs: string;
  }[];
  limitations: string[];
  next_steps: string[];
}

export type AdvisorySuitabilityRating =
  | 'High Suitability'
  | 'Moderate Suitability'
  | 'Conditional'
  | 'Low Suitability';

export interface RankedMlAlgorithm {
  algorithm_name: string;
  rank: number;
  analytical_objective: string;
  suitability_rating: AdvisorySuitabilityRating;
  reason_for_recommendation: string;
  relevant_dataset_characteristics: string;
  advantages: string[];
  limitations: string[];
  preprocessing_requirements: string[];
  computational_requirements: string;
  interpretability: string;
}

export interface MlObjectiveTargetVariable {
  column_name: string;
  role_rationale: string;
  distribution_note: string;
}

export interface MlObjectiveInputVariable {
  column_name: string;
  why_it_matters: string;
}

export interface MlObjectiveRecommendation {
  objective_name: string;
  objective_category: string;
  is_dataset_suitable: boolean;
  suitability_summary: string;
  additional_data_needed: string;
  potential_target_variables: MlObjectiveTargetVariable[];
  relevant_input_variables: MlObjectiveInputVariable[];
  best_algorithm_name: string;
  best_algorithm_justification: string;
  ranked_algorithms: RankedMlAlgorithm[];
}

export interface GeminiMlRecommendationsResult {
  modelUsed: string;
  generatedAt: string;
  has_supervised_target: boolean;
  overall_modeling_strategy: string;
  objective_recommendations: MlObjectiveRecommendation[];
}

export interface CorrelationPair {
  colAKey: string;
  colA: string;
  colBKey: string;
  colB: string;
  pearsonR: number;
  covariance: number;
  sampleSize: number;
  strength: 'Strong' | 'Moderate' | 'Weak' | 'Negligible';
  direction: 'Positive' | 'Negative' | 'None';
}

export interface GroupComparisonItem {
  category: string;
  count: number;
  mean: number;
  median: number;
}

export interface GroupComparisonSummary {
  id: string;
  categoricalColumn: string;
  numericColumn: string;
  groups: GroupComparisonItem[];
}

export interface TimeTrendPoint {
  label: string;
  value: number;
  count: number;
}

export interface TimeTrendSummary {
  id: string;
  dateColumn: string;
  valueColumn: string;
  points: TimeTrendPoint[];
  changePercent: number | null;
}

export interface DatasetEmpiricalStatistics {
  matrixColumns: { key: string; name: string }[];
  correlationMatrix: (number | null)[][];
  covarianceMatrix: (number | null)[][];
  topCorrelations: CorrelationPair[];
  groupComparisons: GroupComparisonSummary[];
  timeTrends: TimeTrendSummary[];
}

export interface GeminiStatisticalTechnique {
  name: string;
  category: string;
  suitability_level: 'Primary' | 'Supporting' | 'Exploratory';
  purpose: string;
  why_suitable: string;
  variables_involved: string[];
  expected_findings: string;
  assumptions: string[];
  limitations: string[];
  plain_english_takeaway: string;
}

export interface GeminiStatisticalAnalysisResult {
  modelUsed: string;
  generatedAt: string;
  statistical_overview: string;
  recommended_techniques: GeminiStatisticalTechnique[];
  excluded_techniques: {
    technique_name: string;
    reason_not_applicable: string;
  }[];
  plain_language_glossary: {
    term: string;
    plain_explanation: string;
  }[];
}

export interface GeminiBusinessInsight {
  title: string;
  priority_level: 'High Impact' | 'Medium Impact' | 'Exploratory';
  business_problem: string;
  analytical_approach: string;
  expected_outcome: string;
  business_value: string;
  relevant_department: string;
  potential_industry: string;
  decision_making_application: string;
  limitations: string[];
  supporting_columns: string[];
}

export interface GeminiBusinessInsightsResult {
  modelUsed: string;
  generatedAt: string;
  executive_narrative: string;
  observed_data_signals: string[];
  business_opportunities: GeminiBusinessInsight[];
  strategic_recommendations: {
    action: string;
    owner_department: string;
    timeframe: string;
    rationale: string;
  }[];
  key_caveats: string[];
}

export interface MlAlgorithmRecommendation {
  id: string;
  algorithmName: string;
  taskType: 'classification' | 'regression' | 'clustering' | 'forecasting' | 'anomaly';
  suitabilityRationale: string;
  keyAssumptions: string[];
  preprocessingSteps: string[];
}

export interface StatisticalTestRecommendation {
  id: string;
  testName: string;
  purpose: string;
  targetColumns: string[];
  rationale: string;
}

export interface BusinessInsightItem {
  id: string;
  title: string;
  finding: string;
  recommendedAction: string;
  impactArea: string;
}

export interface WorkspaceSettings {
  defaultDomainContext: 'general' | 'finance' | 'retail' | 'operations' | 'healthcare';
  missingValueStrategy: 'flag-only' | 'median-mode' | 'drop-sparse';
  confidenceThreshold: '0.90' | '0.95' | '0.99';
  defaultExportFormat: 'markdown' | 'json' | 'print';
  persistRecentSession: boolean;
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  defaultDomainContext: 'general',
  missingValueStrategy: 'flag-only',
  confidenceThreshold: '0.95',
  defaultExportFormat: 'print',
  persistRecentSession: false,
};

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  roleTitle: string;
  organization: string;
  primaryGoal: string;
  defaultDomainContext: WorkspaceSettings['defaultDomainContext'];
  missingValueStrategy: WorkspaceSettings['missingValueStrategy'];
  confidenceThreshold: WorkspaceSettings['confidenceThreshold'];
  defaultExportFormat: WorkspaceSettings['defaultExportFormat'];
  photoURL: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfileInput {
  displayName: string;
  roleTitle: string;
  organization: string;
  primaryGoal: string;
  defaultDomainContext: WorkspaceSettings['defaultDomainContext'];
  missingValueStrategy: WorkspaceSettings['missingValueStrategy'];
  confidenceThreshold: WorkspaceSettings['confidenceThreshold'];
  defaultExportFormat: WorkspaceSettings['defaultExportFormat'];
}

export const PROFILE_CONSTRAINTS = {
  uidPattern: /^[a-zA-Z0-9_-]+$/,
  uidMaxLength: 128,
  emailMinLength: 3,
  emailMaxLength: 254,
  displayNameMinLength: 2,
  displayNameMaxLength: 80,
  roleTitleMinLength: 2,
  roleTitleMaxLength: 80,
  organizationMaxLength: 100,
  primaryGoalMaxLength: 240,
  photoUrlMaxLength: 500,
  domainOptions: ['general', 'finance', 'retail', 'operations', 'healthcare'] as const,
  missingValueOptions: ['flag-only', 'median-mode', 'drop-sparse'] as const,
  confidenceOptions: ['0.90', '0.95', '0.99'] as const,
  exportFormatOptions: ['print', 'markdown', 'json'] as const,
} as const;
