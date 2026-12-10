import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AdvisorySuitabilityRating,
  GeminiAnalysisRequestPayload,
  GeminiBusinessInsight,
  GeminiBusinessInsightsResult,
  GeminiDatasetAnalysis,
  GeminiMlRecommendationsResult,
  GeminiStatisticalAnalysisResult,
  GeminiStatisticalTechnique,
  MlObjectiveRecommendation,
  RankedMlAlgorithm,
} from '../src/types/analytics.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Please add a valid key in the Settings > Secrets panel.',
      503,
      'API_KEY_MISSING',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    executive_summary: {
      type: Type.STRING,
      description: 'Concise 2-4 sentence synthesis of the dataset, domain, and analytical readiness.',
    },
    dataset_assessment: {
      type: Type.OBJECT,
      properties: {
        readiness_level: {
          type: Type.STRING,
          description: 'One of: Ready for Modeling, Needs Preprocessing, Exploratory Only',
        },
        overall_suitability: { type: Type.STRING },
        sample_size_adequacy: { type: Type.STRING },
        feature_richness: { type: Type.STRING },
      },
      required: [
        'readiness_level',
        'overall_suitability',
        'sample_size_adequacy',
        'feature_richness',
      ],
    },
    analytical_objectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objective: { type: Type.STRING },
          problem_type: { type: Type.STRING },
          business_value: { type: Type.STRING },
          feasibility: { type: Type.STRING },
        },
        required: ['objective', 'problem_type', 'business_value', 'feasibility'],
      },
    },
    target_variables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          column_name: { type: Type.STRING },
          task_type: { type: Type.STRING },
          rationale: { type: Type.STRING },
          modeling_considerations: { type: Type.STRING },
        },
        required: ['column_name', 'task_type', 'rationale', 'modeling_considerations'],
      },
    },
    input_variables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          column_name: { type: Type.STRING },
          role: { type: Type.STRING },
          importance_rationale: { type: Type.STRING },
        },
        required: ['column_name', 'role', 'importance_rationale'],
      },
    },
    data_quality_issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: { type: Type.STRING },
          severity: { type: Type.STRING },
          affected_columns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          impact_on_modeling: { type: Type.STRING },
        },
        required: ['issue', 'severity', 'affected_columns', 'impact_on_modeling'],
      },
    },
    preprocessing_recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          step: { type: Type.STRING },
          target_columns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          technique: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['step', 'target_columns', 'technique', 'reason'],
      },
    },
    initial_recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          approach: { type: Type.STRING },
          category: { type: Type.STRING },
          why_recommended: { type: Type.STRING },
          expected_tradeoffs: { type: Type.STRING },
        },
        required: ['approach', 'category', 'why_recommended', 'expected_tradeoffs'],
      },
    },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    next_steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'executive_summary',
    'dataset_assessment',
    'analytical_objectives',
    'target_variables',
    'input_variables',
    'data_quality_issues',
    'preprocessing_recommendations',
    'initial_recommendations',
    'limitations',
    'next_steps',
  ],
};

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
}

export function validateAndNormalizeGeminiResponse(rawText: string): Omit<
  GeminiDatasetAnalysis,
  'modelUsed' | 'generatedAt'
> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError(
      'Gemini returned malformed JSON that could not be parsed. Please retry the analysis.',
      502,
      'MALFORMED_MODEL_JSON',
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new GeminiServiceError(
      'Gemini returned an unexpected response structure. Please retry.',
      502,
      'INVALID_MODEL_STRUCTURE',
    );
  }

  const executiveSummary = asString(parsed.executive_summary);
  if (!executiveSummary) {
    throw new GeminiServiceError(
      'Gemini response was incomplete (missing executive_summary). Please retry.',
      502,
      'INCOMPLETE_MODEL_RESPONSE',
    );
  }

  const rawAssessment = (parsed.dataset_assessment ?? {}) as Record<string, unknown>;
  const dataset_assessment = {
    readiness_level: asString(rawAssessment.readiness_level, 'Needs Review'),
    overall_suitability: asString(
      rawAssessment.overall_suitability,
      'Suitability assessment unavailable.',
    ),
    sample_size_adequacy: asString(
      rawAssessment.sample_size_adequacy,
      'Sample size adequacy was not specified.',
    ),
    feature_richness: asString(
      rawAssessment.feature_richness,
      'Feature richness was not specified.',
    ),
  };

  const analytical_objectives = Array.isArray(parsed.analytical_objectives)
    ? parsed.analytical_objectives
        .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === 'object')
        .map((o) => ({
          objective: asString(o.objective, 'Analytical objective'),
          problem_type: asString(o.problem_type, 'Exploratory'),
          business_value: asString(o.business_value, 'Not specified'),
          feasibility: asString(o.feasibility, 'Moderate'),
        }))
    : [];

  const target_variables = Array.isArray(parsed.target_variables)
    ? parsed.target_variables
        .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object')
        .map((t) => ({
          column_name: asString(t.column_name, 'Unassigned'),
          task_type: asString(t.task_type, 'Exploratory'),
          rationale: asString(t.rationale, 'No rationale provided'),
          modeling_considerations: asString(
            t.modeling_considerations,
            'None noted',
          ),
        }))
    : [];

  const input_variables = Array.isArray(parsed.input_variables)
    ? parsed.input_variables
        .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object')
        .map((v) => ({
          column_name: asString(v.column_name, 'Unknown column'),
          role: asString(v.role, 'Predictor'),
          importance_rationale: asString(v.importance_rationale, 'Relevant feature'),
        }))
    : [];

  const data_quality_issues = Array.isArray(parsed.data_quality_issues)
    ? parsed.data_quality_issues
        .filter((q): q is Record<string, unknown> => Boolean(q) && typeof q === 'object')
        .map((q) => ({
          issue: asString(q.issue, 'Data quality consideration'),
          severity: asString(q.severity, 'warning'),
          affected_columns: asStringArray(q.affected_columns),
          impact_on_modeling: asString(q.impact_on_modeling, 'Requires inspection'),
        }))
    : [];

  const preprocessing_recommendations = Array.isArray(parsed.preprocessing_recommendations)
    ? parsed.preprocessing_recommendations
        .filter((p): p is Record<string, unknown> => Boolean(p) && typeof p === 'object')
        .map((p) => ({
          step: asString(p.step, 'Preprocessing step'),
          target_columns: asStringArray(p.target_columns),
          technique: asString(p.technique, 'Standard preparation'),
          reason: asString(p.reason, 'Improves data reliability'),
        }))
    : [];

  const initial_recommendations = Array.isArray(parsed.initial_recommendations)
    ? parsed.initial_recommendations
        .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
        .map((r) => ({
          approach: asString(r.approach, 'Baseline model'),
          category: asString(r.category, 'Machine Learning'),
          why_recommended: asString(r.why_recommended, 'Aligned with dataset structure'),
          expected_tradeoffs: asString(r.expected_tradeoffs, 'Evaluate on holdout split'),
        }))
    : [];

  const limitations = asStringArray(parsed.limitations);
  const next_steps = asStringArray(parsed.next_steps);

  return {
    executive_summary: executiveSummary,
    dataset_assessment,
    analytical_objectives,
    target_variables,
    input_variables,
    data_quality_issues,
    preprocessing_recommendations,
    initial_recommendations,
    limitations,
    next_steps,
  };
}

export function validateAnalyzeRequestBody(body: unknown): GeminiAnalysisRequestPayload {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new GeminiServiceError('Request body must be a JSON object.', 400, 'INVALID_REQUEST');
  }

  const candidate = body as Partial<GeminiAnalysisRequestPayload>;
  if (
    !candidate.datasetMeta ||
    typeof candidate.datasetMeta.fileName !== 'string' ||
    !Array.isArray(candidate.columns) ||
    candidate.columns.length === 0
  ) {
    throw new GeminiServiceError(
      'Dataset profile must include datasetMeta.fileName and at least one column.',
      400,
      'INVALID_PROFILE',
    );
  }

  if (candidate.columns.length > 300) {
    throw new GeminiServiceError(
      'Dataset exceeds the maximum supported 300 columns for single-pass AI profiling.',
      400,
      'TOO_MANY_COLUMNS',
    );
  }

  const rawContext =
    candidate.workspaceContext && typeof candidate.workspaceContext === 'object'
      ? candidate.workspaceContext
      : undefined;

  const rawGoal =
    rawContext && typeof rawContext.userFocusGoal === 'string'
      ? rawContext.userFocusGoal.trim().slice(0, 500) || undefined
      : undefined;

  const normalizedContext: GeminiAnalysisRequestPayload['workspaceContext'] = {
    domainContext:
      rawContext?.domainContext === 'finance' ||
      rawContext?.domainContext === 'retail' ||
      rawContext?.domainContext === 'operations' ||
      rawContext?.domainContext === 'healthcare'
        ? rawContext.domainContext
        : 'general',
    missingValueStrategy:
      rawContext?.missingValueStrategy === 'median-mode' ||
      rawContext?.missingValueStrategy === 'drop-sparse'
        ? rawContext.missingValueStrategy
        : 'flag-only',
    confidenceThreshold:
      rawContext?.confidenceThreshold === '0.90' ||
      rawContext?.confidenceThreshold === '0.99'
        ? rawContext.confidenceThreshold
        : '0.95',
    ...(rawGoal ? { userFocusGoal: rawGoal } : {}),
  };

  return {
    ...(candidate as GeminiAnalysisRequestPayload),
    workspaceContext: normalizedContext,
  };
}

function buildSystemInstruction(): string {
  return [
    'You are an expert senior data scientist, machine learning engineer, and business analyst.',
    'Analyze the supplied dataset profile strictly based on its actual column names, detected types, statistical summaries, category distributions, quality issues, and representative sample rows.',
    'Never invent columns, metrics, or facts that are not present in the supplied profile.',
    'Tailor every objective, target variable, feature role, preprocessing step, and analytical approach specifically to this dataset domain and structure.',
    'If the dataset has identifier columns, constant columns, empty columns, or high-cardinality text columns, explicitly account for them in feature roles and limitations.',
    'Respond strictly with valid JSON conforming to the provided schema.',
  ].join(' ');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapGeminiSdkError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    status === 400 ||
    message.includes('API_KEY_INVALID') ||
    message.includes('API key not valid')
  ) {
    return new GeminiServiceError(
      'The configured Gemini API key appears invalid. Please verify GEMINI_API_KEY in the Settings > Secrets panel.',
      400,
      'API_KEY_INVALID',
    );
  }

  if (status === 403 || message.includes('PERMISSION_DENIED')) {
    return new GeminiServiceError(
      'Permission denied by the Gemini API. Please check your API key permissions in the Settings > Secrets panel.',
      403,
      'PERMISSION_DENIED',
    );
  }

  if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    return new GeminiServiceError(
      'Gemini API rate limit or quota exceeded. Please wait briefly and retry, or check your billing quota in Settings > Secrets.',
      429,
      'RESOURCE_EXHAUSTED',
    );
  }

  if (status === 404 || message.includes('NOT_FOUND')) {
    return new GeminiServiceError(
      `Requested Gemini model (${GEMINI_MODEL}) was not found or is unavailable for this API key.`,
      502,
      'MODEL_NOT_FOUND',
    );
  }

  if (status === 503 || message.includes('UNAVAILABLE')) {
    return new GeminiServiceError(
      'The Gemini service is temporarily experiencing high demand. Please wait a moment and retry.',
      503,
      'SERVICE_UNAVAILABLE',
    );
  }

  return new GeminiServiceError(
    'Gemini analysis could not be completed due to an upstream service error. Please retry shortly.',
    502,
    'UPSTREAM_ERROR',
  );
}

async function executeStructuredGeminiCall<T>(params: {
  promptContent: string;
  systemInstruction: string;
  responseSchema: unknown;
  emptyErrorMessage: string;
  validator: (rawText: string) => T;
}): Promise<T & { modelUsed: string; generatedAt: string }> {
  const ai = getGeminiClient();
  const modelsToTry = [GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
  let lastError: unknown;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx += 1) {
    const modelName = modelsToTry[mIdx];
    const hasFallback = mIdx < modelsToTry.length - 1;
    const maxAttempts = hasFallback ? 2 : 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: params.promptContent,
          config: {
            systemInstruction: params.systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
          },
        });

        const text = response.text;
        if (!text || text.trim().length === 0) {
          throw new GeminiServiceError(
            params.emptyErrorMessage,
            502,
            'EMPTY_MODEL_RESPONSE',
          );
        }

        const validated = params.validator(text);
        return {
          modelUsed: modelName,
          generatedAt: new Date().toISOString(),
          ...validated,
        };
      } catch (err) {
        lastError = err;
        const mapped = mapGeminiSdkError(err);
        const isTransientCapacity = mapped.statusCode === 429 || mapped.statusCode === 503;

        // If primary model hits capacity/rate limits, fall back immediately to secondary free-tier model
        if (isTransientCapacity && hasFallback) {
          break;
        }

        const isRetryable =
          isTransientCapacity ||
          mapped.code === 'MALFORMED_MODEL_JSON' ||
          mapped.code === 'EMPTY_MODEL_RESPONSE' ||
          mapped.statusCode >= 500;

        if (!isRetryable || attempt === maxAttempts) {
          if (hasFallback && isRetryable) {
            break;
          }
          throw mapped;
        }

        const backoffMs = isTransientCapacity ? 1500 * attempt : 600 * attempt;
        await sleep(backoffMs);
      }
    }
  }

  throw mapGeminiSdkError(lastError);
}

export async function analyzeDatasetProfileWithGemini(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiDatasetAnalysis> {
  const promptContent = [
    'Analyze the following dataset profile and produce a thorough, dataset-specific analytical assessment.',
    payload.workspaceContext.userFocusGoal
      ? `User analytical focus goal: "${payload.workspaceContext.userFocusGoal}"`
      : 'No specific user goal was entered; infer the highest-value analytical objectives from the schema and values.',
    '',
    'DATASET PROFILE JSON:',
    JSON.stringify(payload),
  ].join('\n');

  return executeStructuredGeminiCall({
    promptContent,
    systemInstruction: buildSystemInstruction(),
    responseSchema: RESPONSE_SCHEMA,
    emptyErrorMessage: 'Gemini returned an empty response. Please retry the analysis.',
    validator: validateAndNormalizeGeminiResponse,
  });
}

const ML_RECOMMENDATIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    has_supervised_target: {
      type: Type.BOOLEAN,
      description: 'True if at least one genuine supervised target variable exists in the dataset.',
    },
    overall_modeling_strategy: {
      type: Type.STRING,
      description: 'Concise overarching machine learning strategy tailored to this dataset.',
    },
    objective_recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objective_name: { type: Type.STRING },
          objective_category: {
            type: Type.STRING,
            description: 'e.g., Classification, Regression, Clustering, Forecasting, Anomaly Detection, Customer Segmentation, Dimensionality Reduction, Association Rule Mining, Recommendation Systems',
          },
          is_dataset_suitable: { type: Type.BOOLEAN },
          suitability_summary: { type: Type.STRING },
          additional_data_needed: { type: Type.STRING },
          potential_target_variables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                column_name: { type: Type.STRING },
                role_rationale: { type: Type.STRING },
                distribution_note: { type: Type.STRING },
              },
              required: ['column_name', 'role_rationale', 'distribution_note'],
            },
          },
          relevant_input_variables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                column_name: { type: Type.STRING },
                why_it_matters: { type: Type.STRING },
              },
              required: ['column_name', 'why_it_matters'],
            },
          },
          best_algorithm_name: { type: Type.STRING },
          best_algorithm_justification: { type: Type.STRING },
          ranked_algorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                algorithm_name: { type: Type.STRING },
                rank: { type: Type.INTEGER },
                analytical_objective: { type: Type.STRING },
                suitability_rating: {
                  type: Type.STRING,
                  description: 'Must be one of: High Suitability, Moderate Suitability, Conditional, Low Suitability',
                },
                reason_for_recommendation: { type: Type.STRING },
                relevant_dataset_characteristics: { type: Type.STRING },
                advantages: { type: Type.ARRAY, items: { type: Type.STRING } },
                limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
                preprocessing_requirements: { type: Type.ARRAY, items: { type: Type.STRING } },
                computational_requirements: { type: Type.STRING },
                interpretability: { type: Type.STRING },
              },
              required: [
                'algorithm_name',
                'rank',
                'analytical_objective',
                'suitability_rating',
                'reason_for_recommendation',
                'relevant_dataset_characteristics',
                'advantages',
                'limitations',
                'preprocessing_requirements',
                'computational_requirements',
                'interpretability',
              ],
            },
          },
        },
        required: [
          'objective_name',
          'objective_category',
          'is_dataset_suitable',
          'suitability_summary',
          'additional_data_needed',
          'potential_target_variables',
          'relevant_input_variables',
          'best_algorithm_name',
          'best_algorithm_justification',
          'ranked_algorithms',
        ],
      },
    },
  },
  required: [
    'has_supervised_target',
    'overall_modeling_strategy',
    'objective_recommendations',
  ],
};

function normalizeSuitabilityRating(raw: unknown): AdvisorySuitabilityRating {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val.includes('high')) return 'High Suitability';
  if (val.includes('moderate') || val.includes('medium')) return 'Moderate Suitability';
  if (val.includes('low')) return 'Low Suitability';
  return 'Conditional';
}

export function validateAndNormalizeMlRecommendationsResponse(
  rawText: string,
): Omit<GeminiMlRecommendationsResult, 'modelUsed' | 'generatedAt'> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError(
      'Gemini returned malformed JSON for ML recommendations. Please retry.',
      502,
      'MALFORMED_MODEL_JSON',
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new GeminiServiceError(
      'Gemini returned an unexpected ML recommendations structure.',
      502,
      'INVALID_MODEL_STRUCTURE',
    );
  }

  const strategy = asString(parsed.overall_modeling_strategy);
  if (!strategy || !Array.isArray(parsed.objective_recommendations) || parsed.objective_recommendations.length === 0) {
    throw new GeminiServiceError(
      'Gemini ML recommendation response was incomplete. Please retry.',
      502,
      'INCOMPLETE_MODEL_RESPONSE',
    );
  }

  const objective_recommendations: MlObjectiveRecommendation[] = parsed.objective_recommendations
    .filter((obj): obj is Record<string, unknown> => Boolean(obj) && typeof obj === 'object')
    .map((obj) => {
      const rawAlgos = Array.isArray(obj.ranked_algorithms) ? obj.ranked_algorithms : [];
      const ranked_algorithms: RankedMlAlgorithm[] = rawAlgos
        .filter((a): a is Record<string, unknown> => Boolean(a) && typeof a === 'object')
        .map((a, idx) => ({
          algorithm_name: asString(a.algorithm_name, `Algorithm ${idx + 1}`),
          rank: typeof a.rank === 'number' && Number.isFinite(a.rank) ? Math.max(1, Math.round(a.rank)) : idx + 1,
          analytical_objective: asString(a.analytical_objective, asString(obj.objective_name, 'General ML')),
          suitability_rating: normalizeSuitabilityRating(a.suitability_rating),
          reason_for_recommendation: asString(a.reason_for_recommendation, 'Aligned with dataset structure.'),
          relevant_dataset_characteristics: asString(
            a.relevant_dataset_characteristics,
            'Evaluated against dataset size, column types, and missingness.',
          ),
          advantages: asStringArray(a.advantages),
          limitations: asStringArray(a.limitations),
          preprocessing_requirements: asStringArray(a.preprocessing_requirements),
          computational_requirements: asString(a.computational_requirements, 'Moderate'),
          interpretability: asString(a.interpretability, 'Moderate'),
        }))
        .sort((a, b) => a.rank - b.rank)
        .map((algo, idx) => ({ ...algo, rank: idx + 1 }));

      const potential_target_variables = Array.isArray(obj.potential_target_variables)
        ? obj.potential_target_variables
            .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object')
            .map((t) => ({
              column_name: asString(t.column_name, 'None'),
              role_rationale: asString(t.role_rationale, 'Candidate target'),
              distribution_note: asString(t.distribution_note, 'Inspect class/value distribution'),
            }))
        : [];

      const relevant_input_variables = Array.isArray(obj.relevant_input_variables)
        ? obj.relevant_input_variables
            .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object')
            .map((v) => ({
              column_name: asString(v.column_name, 'Feature'),
              why_it_matters: asString(v.why_it_matters, 'Predictive signal'),
            }))
        : [];

      return {
        objective_name: asString(obj.objective_name, 'Analytical Objective'),
        objective_category: asString(obj.objective_category, 'Machine Learning'),
        is_dataset_suitable: Boolean(obj.is_dataset_suitable),
        suitability_summary: asString(obj.suitability_summary, 'Suitability assessed from schema.'),
        additional_data_needed: asString(obj.additional_data_needed, 'None required for initial baseline.'),
        potential_target_variables,
        relevant_input_variables,
        best_algorithm_name: asString(
          obj.best_algorithm_name,
          ranked_algorithms[0]?.algorithm_name ?? 'Baseline Approach',
        ),
        best_algorithm_justification: asString(
          obj.best_algorithm_justification,
          'Selected as best overall trade-off for dataset size, feature mix, and interpretability.',
        ),
        ranked_algorithms,
      };
    });

  return {
    has_supervised_target: Boolean(parsed.has_supervised_target),
    overall_modeling_strategy: strategy,
    objective_recommendations,
  };
}

function buildMlSystemInstruction(): string {
  return [
    'You are an expert machine learning architect and principal data scientist.',
    'Given a structured dataset profile, dynamically identify all relevant analytical objectives (such as Classification, Regression, Clustering, Customer Segmentation, Time-Series Forecasting, Anomaly Detection, Dimensionality Reduction, Association Rule Mining, Recommendation Systems, or others justified by the domain).',
    'Never assume the final column is the target variable; analyze every column name, data type, uniqueness, and sample distribution to identify true potential target variables and relevant input features.',
    'If no suitable supervised target variable exists, set has_supervised_target=false, explain why supervised objectives are unsuitable, and provide strong unsupervised or descriptive objectives.',
    'Do not restrict yourself to a small fixed algorithm catalog; recommend established or specialized algorithms justified by dataset size, feature count, numerical/categorical balance, class imbalance, missing values, nonlinear patterns, time dependencies, interpretability, and compute cost.',
    'Rank 3 to 4 algorithms per applicable objective (ranks 1, 2, 3...) and clearly highlight and justify the #1 best algorithm for each objective.',
    'Suitability ratings must be strictly advisory (High Suitability, Moderate Suitability, Conditional, or Low Suitability). NEVER fabricate model accuracy percentages or claim any model has been trained.',
    'Respond strictly with valid JSON matching the schema.',
  ].join(' ');
}

export async function recommendMlAlgorithmsWithGemini(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiMlRecommendationsResult> {
  const promptContent = [
    'Design a comprehensive, dataset-specific machine learning recommendation plan for the following profiled dataset.',
    payload.workspaceContext.userFocusGoal
      ? `User focus objective: "${payload.workspaceContext.userFocusGoal}". Evaluate this goal AND any other valid objectives supported by the data.`
      : 'Identify all high-value supervised and/or unsupervised objectives supported by this dataset.',
    '',
    'DATASET PROFILE JSON:',
    JSON.stringify(payload),
  ].join('\n');

  return executeStructuredGeminiCall({
    promptContent,
    systemInstruction: buildMlSystemInstruction(),
    responseSchema: ML_RECOMMENDATIONS_SCHEMA,
    emptyErrorMessage: 'Gemini returned an empty ML recommendation response. Please retry.',
    validator: validateAndNormalizeMlRecommendationsResponse,
  });
}

const STATISTICAL_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    statistical_overview: {
      type: Type.STRING,
      description: 'Plain-English overview (2-4 sentences) of what statistical analyses this dataset actually supports.',
    },
    recommended_techniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description: 'e.g., Descriptive Statistics, Correlation & Covariance, Hypothesis Testing, Regression Analysis, Time-Series Analysis, Dimensionality Reduction, Cohort Analysis, Market Basket Analysis',
          },
          suitability_level: {
            type: Type.STRING,
            description: 'One of: Primary, Supporting, Exploratory',
          },
          purpose: { type: Type.STRING },
          why_suitable: { type: Type.STRING },
          variables_involved: { type: Type.ARRAY, items: { type: Type.STRING } },
          expected_findings: { type: Type.STRING },
          assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          plain_english_takeaway: {
            type: Type.STRING,
            description: 'One jargon-free sentence explaining what this test tells a non-technical business student.',
          },
        },
        required: [
          'name',
          'category',
          'suitability_level',
          'purpose',
          'why_suitable',
          'variables_involved',
          'expected_findings',
          'assumptions',
          'limitations',
          'plain_english_takeaway',
        ],
      },
    },
    excluded_techniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          technique_name: { type: Type.STRING },
          reason_not_applicable: { type: Type.STRING },
        },
        required: ['technique_name', 'reason_not_applicable'],
      },
    },
    plain_language_glossary: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          plain_explanation: { type: Type.STRING },
        },
        required: ['term', 'plain_explanation'],
      },
    },
  },
  required: [
    'statistical_overview',
    'recommended_techniques',
    'excluded_techniques',
    'plain_language_glossary',
  ],
};

function normalizeTechniqueSuitability(
  raw: unknown,
): GeminiStatisticalTechnique['suitability_level'] {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val.includes('prim')) return 'Primary';
  if (val.includes('explor')) return 'Exploratory';
  return 'Supporting';
}

export function validateAndNormalizeStatisticalResponse(
  rawText: string,
): Omit<GeminiStatisticalAnalysisResult, 'modelUsed' | 'generatedAt'> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError(
      'Gemini returned malformed JSON for statistical recommendations. Please retry.',
      502,
      'MALFORMED_MODEL_JSON',
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new GeminiServiceError(
      'Gemini returned an unexpected statistical recommendation structure.',
      502,
      'INVALID_MODEL_STRUCTURE',
    );
  }

  const statistical_overview = asString(parsed.statistical_overview);
  if (
    !statistical_overview ||
    !Array.isArray(parsed.recommended_techniques) ||
    parsed.recommended_techniques.length === 0
  ) {
    throw new GeminiServiceError(
      'Gemini statistical analysis response was incomplete. Please retry.',
      502,
      'INCOMPLETE_MODEL_RESPONSE',
    );
  }

  const recommended_techniques: GeminiStatisticalTechnique[] = parsed.recommended_techniques
    .filter((t): t is Record<string, unknown> => Boolean(t) && typeof t === 'object')
    .map((t) => ({
      name: asString(t.name, 'Statistical Technique'),
      category: asString(t.category, 'Statistical Analysis'),
      suitability_level: normalizeTechniqueSuitability(t.suitability_level),
      purpose: asString(t.purpose, 'Evaluate variable relationships and distributions.'),
      why_suitable: asString(t.why_suitable, 'Supported by detected dataset columns and types.'),
      variables_involved: asStringArray(t.variables_involved),
      expected_findings: asString(t.expected_findings, 'Reveals empirical structure across selected variables.'),
      assumptions: asStringArray(t.assumptions),
      limitations: asStringArray(t.limitations),
      plain_english_takeaway: asString(
        t.plain_english_takeaway,
        'Helps verify whether an apparent pattern in your spreadsheet is consistent.',
      ),
    }));

  const excluded_techniques = Array.isArray(parsed.excluded_techniques)
    ? parsed.excluded_techniques
        .filter((e): e is Record<string, unknown> => Boolean(e) && typeof e === 'object')
        .map((e) => ({
          technique_name: asString(e.technique_name, 'Excluded Technique'),
          reason_not_applicable: asString(
            e.reason_not_applicable,
            'Required column types or structural conditions are not present in this dataset.',
          ),
        }))
    : [];

  const plain_language_glossary = Array.isArray(parsed.plain_language_glossary)
    ? parsed.plain_language_glossary
        .filter((g): g is Record<string, unknown> => Boolean(g) && typeof g === 'object')
        .map((g) => ({
          term: asString(g.term, 'Statistical Term'),
          plain_explanation: asString(g.plain_explanation, 'Key analytical concept.'),
        }))
    : [];

  return {
    statistical_overview,
    recommended_techniques,
    excluded_techniques,
    plain_language_glossary,
  };
}

function buildStatisticalSystemInstruction(): string {
  return [
    'You are an expert applied statistician and quantitative instructor who explains statistical methods clearly to business students and non-technical stakeholders.',
    'Recommend ONLY statistical techniques genuinely supported by the uploaded dataset profile, column types, sample size, and empirical summaries.',
    'Do NOT recommend irrelevant techniques: for example, never recommend Time-Series Analysis without a datetime column, never recommend Market Basket Analysis without transaction/item-level co-occurrence structure, never recommend ANOVA/T-tests without qualifying categorical grouping and numeric outcome columns, and never recommend PCA without multiple continuous numerical features.',
    'Instead, list unsuitable classic techniques in excluded_techniques with clear dataset-specific reasons.',
    'For every recommended technique, use exact actual column names from the profile in variables_involved, and distinguish observed empirical summary figures from expected statistical test findings.',
    'Explain technical concepts in plain, accessible English and include 4-6 key terms in plain_language_glossary.',
    'Respond strictly with valid JSON matching the schema.',
  ].join(' ');
}

export async function recommendStatisticalTechniquesWithGemini(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiStatisticalAnalysisResult> {
  const promptContent = [
    'Recommend dataset-specific statistical techniques (including descriptive statistics, correlation/covariance, hypothesis tests like T-tests/Chi-square/ANOVA, regression, time-series, PCA, cohort, or other relevant methods) strictly grounded in this dataset profile and empirical summary.',
    `Workspace statistical confidence level: alpha = ${(1 - Number(payload.workspaceContext.confidenceThreshold)).toFixed(2)} (${Math.round(Number(payload.workspaceContext.confidenceThreshold) * 100)}% confidence).`,
    payload.workspaceContext.userFocusGoal
      ? `User analytical question: "${payload.workspaceContext.userFocusGoal}"`
      : 'Recommend the highest-value, strictly valid statistical methods for this dataset.',
    '',
    'DATASET PROFILE & EMPIRICAL SUMMARY JSON:',
    JSON.stringify(payload),
  ].join('\n');

  return executeStructuredGeminiCall({
    promptContent,
    systemInstruction: buildStatisticalSystemInstruction(),
    responseSchema: STATISTICAL_ANALYSIS_SCHEMA,
    emptyErrorMessage: 'Gemini returned an empty statistical recommendation response. Please retry.',
    validator: validateAndNormalizeStatisticalResponse,
  });
}

const BUSINESS_INSIGHTS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    executive_narrative: {
      type: Type.STRING,
      description: 'Clear 2-4 sentence business intelligence synthesis written for non-technical executives and business students.',
    },
    observed_data_signals: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Strictly factual signals observed directly from the dataset profile and empirical summary (no speculation).',
    },
    business_opportunities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          priority_level: {
            type: Type.STRING,
            description: 'One of: High Impact, Medium Impact, Exploratory',
          },
          business_problem: { type: Type.STRING },
          analytical_approach: { type: Type.STRING },
          expected_outcome: { type: Type.STRING },
          business_value: { type: Type.STRING },
          relevant_department: { type: Type.STRING },
          potential_industry: { type: Type.STRING },
          decision_making_application: { type: Type.STRING },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          supporting_columns: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'title',
          'priority_level',
          'business_problem',
          'analytical_approach',
          'expected_outcome',
          'business_value',
          'relevant_department',
          'potential_industry',
          'decision_making_application',
          'limitations',
          'supporting_columns',
        ],
      },
    },
    strategic_recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING },
          owner_department: { type: Type.STRING },
          timeframe: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['action', 'owner_department', 'timeframe', 'rationale'],
      },
    },
    key_caveats: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'executive_narrative',
    'observed_data_signals',
    'business_opportunities',
    'strategic_recommendations',
    'key_caveats',
  ],
};

function normalizeInsightPriority(
  raw: unknown,
): GeminiBusinessInsight['priority_level'] {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val.includes('high')) return 'High Impact';
  if (val.includes('explor')) return 'Exploratory';
  return 'Medium Impact';
}

export function validateAndNormalizeBusinessInsightsResponse(
  rawText: string,
): Omit<GeminiBusinessInsightsResult, 'modelUsed' | 'generatedAt'> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError(
      'Gemini returned malformed JSON for business insights. Please retry.',
      502,
      'MALFORMED_MODEL_JSON',
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new GeminiServiceError(
      'Gemini returned an unexpected business insights structure.',
      502,
      'INVALID_MODEL_STRUCTURE',
    );
  }

  const executive_narrative = asString(parsed.executive_narrative);
  if (
    !executive_narrative ||
    !Array.isArray(parsed.business_opportunities) ||
    parsed.business_opportunities.length === 0
  ) {
    throw new GeminiServiceError(
      'Gemini business insights response was incomplete. Please retry.',
      502,
      'INCOMPLETE_MODEL_RESPONSE',
    );
  }

  const business_opportunities: GeminiBusinessInsight[] = parsed.business_opportunities
    .filter((b): b is Record<string, unknown> => Boolean(b) && typeof b === 'object')
    .map((b) => ({
      title: asString(b.title, 'Business Analytics Opportunity'),
      priority_level: normalizeInsightPriority(b.priority_level),
      business_problem: asString(b.business_problem, 'Operational decision gap.'),
      analytical_approach: asString(b.analytical_approach, 'Structured statistical and predictive modeling.'),
      expected_outcome: asString(b.expected_outcome, 'Improved visibility into operational drivers.'),
      business_value: asString(b.business_value, 'Supports evidence-based planning.'),
      relevant_department: asString(b.relevant_department, 'Operations & Analytics'),
      potential_industry: asString(b.potential_industry, 'Cross-Industry'),
      decision_making_application: asString(
        b.decision_making_application,
        'Guides resource allocation and operational review.',
      ),
      limitations: asStringArray(b.limitations),
      supporting_columns: asStringArray(b.supporting_columns),
    }));

  const strategic_recommendations = Array.isArray(parsed.strategic_recommendations)
    ? parsed.strategic_recommendations
        .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
        .map((s) => ({
          action: asString(s.action, 'Validate findings with domain stakeholders'),
          owner_department: asString(s.owner_department, 'Analytics'),
          timeframe: asString(s.timeframe, 'Near-term'),
          rationale: asString(s.rationale, 'Grounded in dataset structure.'),
        }))
    : [];

  return {
    executive_narrative,
    observed_data_signals: asStringArray(parsed.observed_data_signals),
    business_opportunities,
    strategic_recommendations,
    key_caveats: asStringArray(parsed.key_caveats),
  };
}

function buildBusinessInsightsSystemInstruction(): string {
  return [
    'You are a Principal Business Intelligence Strategist and Analytics Advisor.',
    'Translate the dataset profile, empirical statistics, and analytical context into practical, domain-relevant business applications written in plain English that a business student or non-technical manager can easily interpret.',
    'Only propose business applications genuinely supported by the actual columns in the dataset (for example, do not propose fraud detection unless suspicious transaction/risk signals exist, and do not propose inventory planning without product/stock/sales columns).',
    'CRITICAL INTEGRITY RULE: Clearly separate observed dataset facts (placed in observed_data_signals) from potential AI-proposed business outcomes. NEVER invent financial ROI figures, revenue lift percentages, or unsupported causal claims.',
    'Explain every opportunity across business problem, analytical approach, expected outcome, business value, relevant department, potential industry, decision-making application, and concrete limitations.',
    'Respond strictly with valid JSON conforming to the schema.',
  ].join(' ');
}

export async function generateBusinessInsightsWithGemini(
  payload: GeminiAnalysisRequestPayload,
): Promise<GeminiBusinessInsightsResult> {
  const promptContent = [
    'Generate practical, dataset-grounded business intelligence opportunities and executive recommendations for this uploaded dataset.',
    `Selected domain context: ${payload.workspaceContext.domainContext}.`,
    payload.workspaceContext.userFocusGoal
      ? `User business question: "${payload.workspaceContext.userFocusGoal}"`
      : 'Identify the highest-relevance business applications supported by the columns and observed signals.',
    '',
    'DATASET PROFILE & EMPIRICAL SUMMARY JSON:',
    JSON.stringify(payload),
  ].join('\n');

  return executeStructuredGeminiCall({
    promptContent,
    systemInstruction: buildBusinessInsightsSystemInstruction(),
    responseSchema: BUSINESS_INSIGHTS_SCHEMA,
    emptyErrorMessage: 'Gemini returned an empty business insights response. Please retry.',
    validator: validateAndNormalizeBusinessInsightsResponse,
  });
}
