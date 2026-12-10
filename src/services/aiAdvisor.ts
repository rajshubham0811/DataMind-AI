import type {
  DatasetEmpiricalStatistics,
  DatasetProfile,
  DatasetRecord,
  GeminiAnalysisRequestPayload,
  GeminiBusinessInsightsResult,
  GeminiDatasetAnalysis,
  GeminiMlRecommendationsResult,
  GeminiStatisticalAnalysisResult,
  WorkspaceSettings,
} from '../types/analytics';

const MAX_REPRESENTATIVE_SAMPLES = 8;
const MAX_CELL_CHARS = 120;

function truncateCell(value: string): string {
  if (value.length <= MAX_CELL_CHARS) return value;
  return `${value.slice(0, MAX_CELL_CHARS - 3)}...`;
}

function selectRepresentativeRows(
  dataset: DatasetRecord,
  maxRows = MAX_REPRESENTATIVE_SAMPLES,
): Record<string, string>[] {
  const { rows, columns } = dataset;
  if (rows.length === 0) return [];

  const columnKeys = columns.slice(0, 40).map((col) => col.key);
  const selectedIndices: number[] = [];

  if (rows.length <= maxRows) {
    for (let i = 0; i < rows.length; i += 1) {
      selectedIndices.push(i);
    }
  } else {
    const step = (rows.length - 1) / (maxRows - 1);
    for (let i = 0; i < maxRows; i += 1) {
      selectedIndices.push(Math.round(i * step));
    }
  }

  return selectedIndices.map((idx) => {
    const sourceRow = rows[idx];
    const compact: Record<string, string> = {};
    for (const key of columnKeys) {
      compact[key] = truncateCell(sourceRow?.[key] ?? '');
    }
    return compact;
  });
}

function detectPotentialTargetCandidates(profile: DatasetProfile): string[] {
  const targetKeywords =
    /(?:^|_)(target|label|class|churn|attrition|status|outcome|survived|price|revenue|sales|profit|default|fraud|score|rating|temp|temperature|rain|precipitation|humidity|demand|forecast|conversion|diagnosis|risk)(?:$|_)/i;

  const candidates = profile.columns
    .filter((col) => {
      if (col.isConstant || col.isPotentialIdentifier || col.detectedType === 'empty') {
        return false;
      }
      if (col.detectedType === 'boolean' || col.detectedType === 'numerical') {
        return true;
      }
      if (col.detectedType === 'categorical' && col.uniqueCount >= 2 && col.uniqueCount <= 25) {
        return true;
      }
      return false;
    })
    .sort((a, b) => {
      const aMatch = targetKeywords.test(a.name) ? 1 : 0;
      const bMatch = targetKeywords.test(b.name) ? 1 : 0;
      return bMatch - aMatch;
    })
    .slice(0, 8)
    .map((col) => col.name);

  return candidates;
}

export function buildGeminiProfilePayload(
  dataset: DatasetRecord,
  profile: DatasetProfile,
  settings: WorkspaceSettings,
  userFocusGoal?: string,
  options?: {
    empiricalStats?: DatasetEmpiricalStatistics | null;
    priorAnalysis?: GeminiDatasetAnalysis | null;
  },
): GeminiAnalysisRequestPayload {
  const empirical = options?.empiricalStats;
  const prior = options?.priorAnalysis;

  return {
    datasetMeta: {
      id: dataset.id,
      fileName: dataset.fileName,
      format: dataset.format,
      selectedWorksheet: dataset.selectedWorksheet,
      totalRows: profile.overview.totalRows,
      totalColumns: profile.overview.totalColumns,
      duplicateRows: profile.overview.duplicateRows,
      overallCompletenessPercentage: Number(
        profile.overview.overallCompletenessPercentage.toFixed(2),
      ),
    },
    workspaceContext: {
      domainContext: settings.defaultDomainContext,
      missingValueStrategy: settings.missingValueStrategy,
      confidenceThreshold: settings.confidenceThreshold,
      userFocusGoal: userFocusGoal?.trim() || undefined,
    },
    columns: profile.columns.map((col) => ({
      name: col.name,
      detectedType: col.detectedType,
      missingCount: col.missingCount,
      missingPercentage: Number(col.missingPercentage.toFixed(2)),
      uniqueCount: col.uniqueCount,
      isConstant: col.isConstant,
      isPotentialIdentifier: col.isPotentialIdentifier,
      hasMixedTypes: col.hasMixedTypes,
      analyticalRelevance: col.analyticalRelevance,
      sampleValues: col.sampleValues.map(truncateCell),
    })),
    numericalSummaries: profile.numericalAnalysis.map((num) => ({
      columnName: num.columnName,
      count: num.count,
      mean: Number(num.mean.toFixed(4)),
      median: Number(num.median.toFixed(4)),
      min: Number(num.min.toFixed(4)),
      max: Number(num.max.toFixed(4)),
      stdDev: Number(num.stdDev.toFixed(4)),
      q1: Number(num.q1.toFixed(4)),
      q3: Number(num.q3.toFixed(4)),
      iqr: Number(num.iqr.toFixed(4)),
      outlierCount: num.outlierCount,
      isSkewed: num.isSkewed,
    })),
    categoricalDistributions: profile.categoricalAnalysis.map((cat) => ({
      columnName: cat.columnName,
      uniqueCount: cat.uniqueCount,
      mostFrequentCategory: truncateCell(cat.mostFrequentCategory),
      mostFrequentPercentage: Number(cat.mostFrequentPercentage.toFixed(2)),
      highCardinalityWarning: cat.highCardinalityWarning,
      topCategories: cat.distribution.slice(0, 6).map((d) => ({
        value: truncateCell(d.value),
        count: d.count,
        percentage: Number(d.percentage.toFixed(2)),
      })),
    })),
    potentialTargetCandidates: detectPotentialTargetCandidates(profile),
    dataQualityIssues: profile.qualityIssues.slice(0, 25).map((issue) => ({
      severity: issue.severity,
      category: issue.category,
      title: issue.title,
      description: issue.description,
      affectedColumns: issue.affectedColumns,
    })),
    representativeSamples: selectRepresentativeRows(dataset),
    ...(empirical
      ? {
          empiricalSummary: {
            topCorrelations: empirical.topCorrelations.slice(0, 8).map((c) => ({
              colA: c.colA,
              colB: c.colB,
              pearsonR: Number(c.pearsonR.toFixed(4)),
              covariance: Number(c.covariance.toFixed(4)),
              sampleSize: c.sampleSize,
              strength: c.strength,
            })),
            groupComparisons: empirical.groupComparisons.slice(0, 6).map((g) => ({
              categoricalColumn: g.categoricalColumn,
              numericColumn: g.numericColumn,
              groups: g.groups.slice(0, 6).map((item) => ({
                category: truncateCell(item.category),
                count: item.count,
                mean: Number(item.mean.toFixed(4)),
              })),
            })),
            timeTrends: empirical.timeTrends.slice(0, 4).map((t) => ({
              dateColumn: t.dateColumn,
              valueColumn: t.valueColumn,
              pointCount: t.points.length,
              changePercent:
                t.changePercent !== null ? Number(t.changePercent.toFixed(2)) : null,
            })),
          },
        }
      : {}),
    ...(prior
      ? {
          priorAnalysisSummary: truncateCell(
            `${prior.executive_summary} Readiness: ${prior.dataset_assessment.readiness_level}. Targets: ${prior.target_variables.map((t) => t.column_name).join(', ') || 'Unsupervised'}.`,
          ),
        }
      : {}),
  };
}

export async function requestGeminiDatasetAnalysis(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiDatasetAnalysis> {
  const response = await fetch('/api/gemini/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => null)) as
    | GeminiDatasetAnalysis
    | { error?: string; code?: string }
    | null;

  if (!response.ok) {
    const errorMessage =
      data && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Gemini analysis request failed with status ${response.status}.`;
    throw new Error(errorMessage);
  }

  if (!data || !('executive_summary' in data)) {
    throw new Error('Server returned an invalid analysis payload.');
  }

  return data;
}

export async function requestGeminiMlRecommendations(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiMlRecommendationsResult> {
  const response = await fetch('/api/gemini/ml-recommendations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => null)) as
    | GeminiMlRecommendationsResult
    | { error?: string; code?: string }
    | null;

  if (!response.ok) {
    const errorMessage =
      data && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `ML recommendation request failed with status ${response.status}.`;
    throw new Error(errorMessage);
  }

  if (!data || !('objective_recommendations' in data)) {
    throw new Error('Server returned an invalid ML recommendation payload.');
  }

  return data;
}

export async function requestGeminiStatisticalAnalysis(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiStatisticalAnalysisResult> {
  const response = await fetch('/api/gemini/statistics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => null)) as
    | GeminiStatisticalAnalysisResult
    | { error?: string; code?: string }
    | null;

  if (!response.ok) {
    const errorMessage =
      data && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Statistical recommendation request failed with status ${response.status}.`;
    throw new Error(errorMessage);
  }

  if (!data || !('recommended_techniques' in data)) {
    throw new Error('Server returned an invalid statistical recommendation payload.');
  }

  return data;
}

export async function requestGeminiBusinessInsights(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiBusinessInsightsResult> {
  const response = await fetch('/api/gemini/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => null)) as
    | GeminiBusinessInsightsResult
    | { error?: string; code?: string }
    | null;

  if (!response.ok) {
    const errorMessage =
      data && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Business insights request failed with status ${response.status}.`;
    throw new Error(errorMessage);
  }

  if (!data || !('business_opportunities' in data)) {
    throw new Error('Server returned an invalid business insights payload.');
  }

  return data;
}
