import type {
  BusinessInsightItem,
  DatasetEmpiricalStatistics,
  DatasetProfile,
  DatasetRecord,
  GeminiBusinessInsightsResult,
  GeminiDatasetAnalysis,
  GeminiMlRecommendationsResult,
  GeminiStatisticalAnalysisResult,
  MlAlgorithmRecommendation,
  StatisticalTestRecommendation,
  WorkspaceSettings,
} from '../types/analytics';
import { DEFAULT_WORKSPACE_SETTINGS } from '../types/analytics';
import { formatFileSize } from './dataProcessing';
import { formatStatNumber, profileDataset } from './dataProfiling';
import { computeEmpiricalStatistics } from './statisticalAnalysis';

export interface AnalyticsReportInput {
  dataset: DatasetRecord;
  profile?: DatasetProfile | null;
  empiricalStats?: DatasetEmpiricalStatistics | null;
  geminiAnalysis?: GeminiDatasetAnalysis | null;
  mlRecommendations?: GeminiMlRecommendationsResult | null;
  statisticalAnalysis?: GeminiStatisticalAnalysisResult | null;
  businessInsightsResult?: GeminiBusinessInsightsResult | null;
  settings?: WorkspaceSettings;
  recommendations: MlAlgorithmRecommendation[];
  statisticalTests: StatisticalTestRecommendation[];
  businessInsights: BusinessInsightItem[];
}

export interface ExecutiveReportModel {
  applicationName: string;
  reportTitle: string;
  datasetFileName: string;
  datasetFormat: string;
  worksheetName: string | null;
  fileSizeFormatted: string;
  analysisDateIso: string;
  analysisDateFormatted: string;
  settings: WorkspaceSettings;
  coverage: {
    hasProfiling: boolean;
    hasAiOverview: boolean;
    hasMlRecommendations: boolean;
    hasStatisticalAnalysis: boolean;
    hasBusinessInsights: boolean;
    completedAiModulesCount: number;
  };
  dataset: DatasetRecord;
  profile: DatasetProfile;
  empiricalStats: DatasetEmpiricalStatistics;
  geminiAnalysis: GeminiDatasetAnalysis | null;
  mlRecommendations: GeminiMlRecommendationsResult | null;
  statisticalAnalysis: GeminiStatisticalAnalysisResult | null;
  businessInsightsResult: GeminiBusinessInsightsResult | null;
  executiveSummaryText: string;
  isAiExecutiveSummary: boolean;
  consolidatedLimitations: { source: string; text: string }[];
  consolidatedAssumptions: { source: string; text: string }[];
  consolidatedNextSteps: {
    stepNumber: number;
    action: string;
    owner: string;
    timeframe: string;
    rationale: string;
  }[];
}

export function buildExecutiveReportModel(
  input: AnalyticsReportInput,
): ExecutiveReportModel {
  const {
    dataset,
    geminiAnalysis = null,
    mlRecommendations = null,
    statisticalAnalysis = null,
    businessInsightsResult = null,
    settings = DEFAULT_WORKSPACE_SETTINGS,
  } = input;

  const profile = input.profile ?? profileDataset(dataset);
  const empiricalStats =
    input.empiricalStats ?? computeEmpiricalStatistics(dataset, profile);

  const analysisTimestamps = [
    geminiAnalysis?.generatedAt,
    mlRecommendations?.generatedAt,
    statisticalAnalysis?.generatedAt,
    businessInsightsResult?.generatedAt,
  ].filter((ts): ts is string => Boolean(ts));

  const analysisDateIso =
    analysisTimestamps.sort().at(-1) ?? profile.generatedAt ?? dataset.uploadedAt;

  const analysisDateFormatted = new Date(analysisDateIso).toLocaleString();

  const completedAiModulesCount = [
    Boolean(geminiAnalysis),
    Boolean(mlRecommendations),
    Boolean(statisticalAnalysis),
    Boolean(businessInsightsResult),
  ].filter(Boolean).length;

  const isAiExecutiveSummary = Boolean(geminiAnalysis?.executive_summary);
  const executiveSummaryText = geminiAnalysis?.executive_summary
    ? geminiAnalysis.executive_summary
    : `Automated structural profiling examined ${profile.overview.totalRows.toLocaleString()} rows across ${profile.overview.totalColumns} columns from ${dataset.fileName}${
        dataset.selectedWorksheet ? ` (worksheet "${dataset.selectedWorksheet}")` : ''
      }. Overall cell completeness is ${profile.overview.overallCompletenessPercentage.toFixed(1)}%, with ${profile.overview.numericalColumns} numerical, ${profile.overview.categoricalColumns} categorical, ${profile.overview.datetimeColumns} datetime, and ${profile.overview.booleanColumns} boolean features detected alongside ${profile.qualityIssues.length} automated quality finding${profile.qualityIssues.length === 1 ? '' : 's'}. Run the AI Recommendations module to append a Gemini executive narrative.`;

  const consolidatedLimitations: { source: string; text: string }[] = [];
  if (geminiAnalysis) {
    for (const lim of geminiAnalysis.limitations) {
      consolidatedLimitations.push({ source: 'Dataset AI Assessment', text: lim });
    }
  }
  if (mlRecommendations) {
    for (const obj of mlRecommendations.objective_recommendations) {
      if (obj.additional_data_needed && obj.additional_data_needed.trim().length > 0) {
        consolidatedLimitations.push({
          source: `ML Objective (${obj.objective_name})`,
          text: `Additional data / validation consideration: ${obj.additional_data_needed}`,
        });
      }
      for (const algo of obj.ranked_algorithms.slice(0, 2)) {
        for (const lim of algo.limitations) {
          consolidatedLimitations.push({
            source: `${algo.algorithm_name}`,
            text: lim,
          });
        }
      }
    }
  }
  if (statisticalAnalysis) {
    for (const tech of statisticalAnalysis.recommended_techniques) {
      for (const lim of tech.limitations) {
        consolidatedLimitations.push({ source: tech.name, text: lim });
      }
    }
  }
  if (businessInsightsResult) {
    for (const cav of businessInsightsResult.key_caveats) {
      consolidatedLimitations.push({ source: 'Business Intelligence', text: cav });
    }
  }
  if (consolidatedLimitations.length === 0) {
    if (profile.overview.totalRows < 30) {
      consolidatedLimitations.push({
        source: 'Sample Size Check',
        text: `Dataset contains ${profile.overview.totalRows} rows, which limits statistical power and supervised model generalization.`,
      });
    }
    if (profile.overview.totalMissingCells > 0) {
      consolidatedLimitations.push({
        source: 'Data Completeness',
        text: `${profile.overview.totalMissingCells.toLocaleString()} missing cells detected; downstream models require imputation or filtering before training.`,
      });
    }
  }

  const consolidatedAssumptions: { source: string; text: string }[] = [];
  if (statisticalAnalysis) {
    for (const tech of statisticalAnalysis.recommended_techniques) {
      for (const assumption of tech.assumptions) {
        consolidatedAssumptions.push({ source: tech.name, text: assumption });
      }
    }
  }

  const consolidatedNextSteps: ExecutiveReportModel['consolidatedNextSteps'] = [];
  if (businessInsightsResult?.strategic_recommendations.length) {
    businessInsightsResult.strategic_recommendations.forEach((rec) => {
      consolidatedNextSteps.push({
        stepNumber: consolidatedNextSteps.length + 1,
        action: rec.action,
        owner: rec.owner_department,
        timeframe: rec.timeframe,
        rationale: rec.rationale,
      });
    });
  }
  if (geminiAnalysis?.next_steps.length) {
    geminiAnalysis.next_steps.forEach((step) => {
      consolidatedNextSteps.push({
        stepNumber: consolidatedNextSteps.length + 1,
        action: step,
        owner: 'Analytics & Data Science',
        timeframe: 'Next workflow stage',
        rationale: 'Recommended in Gemini dataset assessment',
      });
    });
  }
  if (consolidatedNextSteps.length === 0) {
    profile.preprocessingRecommendations.slice(0, 4).forEach((prep) => {
      consolidatedNextSteps.push({
        stepNumber: consolidatedNextSteps.length + 1,
        action: prep.title,
        owner: 'Data Preparation',
        timeframe: 'Before modeling',
        rationale: prep.suggestedTechnique,
      });
    });
  }

  return {
    applicationName: 'DataMind AI – AI-Powered Data Analytics Advisor',
    reportTitle: `Dataset Analytics & Intelligence Report — ${dataset.fileName}`,
    datasetFileName: dataset.fileName,
    datasetFormat: dataset.format.toUpperCase(),
    worksheetName: dataset.selectedWorksheet,
    fileSizeFormatted: formatFileSize(dataset.fileSizeBytes),
    analysisDateIso,
    analysisDateFormatted,
    settings,
    coverage: {
      hasProfiling: true,
      hasAiOverview: Boolean(geminiAnalysis),
      hasMlRecommendations: Boolean(mlRecommendations),
      hasStatisticalAnalysis: Boolean(statisticalAnalysis),
      hasBusinessInsights: Boolean(businessInsightsResult),
      completedAiModulesCount,
    },
    dataset,
    profile,
    empiricalStats,
    geminiAnalysis,
    mlRecommendations,
    statisticalAnalysis,
    businessInsightsResult,
    executiveSummaryText,
    isAiExecutiveSummary,
    consolidatedLimitations,
    consolidatedAssumptions,
    consolidatedNextSteps,
  };
}

export function buildMarkdownReport(input: AnalyticsReportInput): string {
  const report = buildExecutiveReportModel(input);
  const {
    profile,
    empiricalStats,
    geminiAnalysis,
    mlRecommendations,
    statisticalAnalysis,
    businessInsightsResult,
  } = report;

  const lines: string[] = [
    `# ${report.applicationName}`,
    `## ${report.reportTitle}`,
    `- **Dataset Filename**: ${report.datasetFileName}`,
    `- **Format**: ${report.datasetFormat}`,
    ...(report.worksheetName
      ? [`- **Worksheet**: ${report.worksheetName}`]
      : []),
    `- **File Size**: ${report.fileSizeFormatted}`,
    `- **Date of Analysis**: ${report.analysisDateFormatted}`,
    `- **Domain Context / Confidence**: ${report.settings.defaultDomainContext} · ${Math.round(Number(report.settings.confidenceThreshold) * 100)}% confidence`,
    ``,
    `## 1. Application & Report Metadata`,
    `Generated directly from session profiling data and cached Google Gemini outputs without placeholder values.`,
    ``,
    `## 2. Executive Summary`,
    report.executiveSummaryText,
    ``,
    `## 3. Dataset Overview`,
    `- **Total Rows**: ${profile.overview.totalRows.toLocaleString()}`,
    `- **Total Columns**: ${profile.overview.totalColumns.toLocaleString()}`,
    `- **Overall Completeness**: ${profile.overview.overallCompletenessPercentage.toFixed(1)}% (${profile.overview.totalMissingCells.toLocaleString()} missing cells)`,
    `- **Duplicate Rows**: ${profile.overview.duplicateRows.toLocaleString()} (${profile.overview.duplicateRowPercentage.toFixed(1)}%)`,
    `- **Column Breakdown**: ${profile.overview.numericalColumns} numerical · ${profile.overview.categoricalColumns} categorical · ${profile.overview.datetimeColumns} datetime · ${profile.overview.booleanColumns} boolean · ${profile.overview.identifierColumns} identifier · ${profile.overview.emptyColumns} empty`,
    ``,
    `## 4. Dataset Profiling Results`,
    `### Column Schema Summary`,
    `| Column | Detected Type | Missing | Missing % | Unique Values | Notes |`,
    `| --- | --- | ---: | ---: | ---: | --- |`,
    ...profile.columns.map(
      (col) =>
        `| ${col.name} | ${col.detectedType} | ${col.missingCount} | ${col.missingPercentage.toFixed(1)}% | ${col.uniqueCount} | ${
          col.isPotentialIdentifier
            ? 'Potential ID'
            : col.isConstant
              ? 'Constant'
              : col.analyticalRelevance
        } |`,
    ),
    ``,
  ];

  if (profile.numericalAnalysis.length > 0) {
    lines.push(
      `### Numerical Distribution Metrics`,
      `| Column | Mean | Median | Min | Max | Std Dev | IQR | Outliers |`,
      `| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`,
      ...profile.numericalAnalysis.map(
        (num) =>
          `| ${num.columnName} | ${formatStatNumber(num.mean)} | ${formatStatNumber(num.median)} | ${formatStatNumber(num.min)} | ${formatStatNumber(num.max)} | ${formatStatNumber(num.stdDev)} | ${formatStatNumber(num.iqr)} | ${num.outlierCount} |`,
      ),
      ``,
    );
  }

  lines.push(`## 5. Data Quality Assessment`);
  if (profile.qualityIssues.length === 0 && !geminiAnalysis?.data_quality_issues.length) {
    lines.push(`No critical data quality issues were flagged during automated inspection.`, ``);
  } else {
    profile.qualityIssues.forEach((issue) => {
      lines.push(
        `- **[${issue.severity.toUpperCase()}] ${issue.title}**: ${issue.description}${
          issue.affectedColumns.length > 0
            ? ` (Columns: ${issue.affectedColumns.join(', ')})`
            : ''
        }`,
      );
    });
    if (geminiAnalysis?.data_quality_issues.length) {
      geminiAnalysis.data_quality_issues.forEach((dq) => {
        lines.push(
          `- **[AI Quality Review · ${dq.severity}] ${dq.issue}**: ${dq.impact_on_modeling} (Columns: ${dq.affected_columns.join(', ') || 'Dataset-wide'})`,
        );
      });
    }
    lines.push(``);
  }

  lines.push(`## 6. Preprocessing Recommendations`);
  if (
    profile.preprocessingRecommendations.length === 0 &&
    !geminiAnalysis?.preprocessing_recommendations.length
  ) {
    lines.push(`No urgent preprocessing transformations were triggered.`, ``);
  } else {
    profile.preprocessingRecommendations.forEach((prep) => {
      lines.push(
        `- **${prep.title}** (${prep.targetColumns.join(', ') || 'All columns'}): ${prep.suggestedTechnique} — ${prep.rationale}`,
      );
    });
    geminiAnalysis?.preprocessing_recommendations.forEach((prep) => {
      lines.push(
        `- **[Gemini] ${prep.step}** (${prep.target_columns.join(', ') || 'Dataset-wide'}): ${prep.technique} — ${prep.reason}`,
      );
    });
    lines.push(``);
  }

  lines.push(`## 7. Identified Analytical Objectives`);
  if (geminiAnalysis?.analytical_objectives.length) {
    geminiAnalysis.analytical_objectives.forEach((obj, idx) => {
      lines.push(
        `### ${idx + 1}. ${obj.objective} (${obj.problem_type})`,
        `- **Business Value**: ${obj.business_value}`,
        `- **Feasibility**: ${obj.feasibility}`,
        ``,
      );
    });
  } else if (mlRecommendations?.objective_recommendations.length) {
    mlRecommendations.objective_recommendations.forEach((obj, idx) => {
      lines.push(
        `### ${idx + 1}. ${obj.objective_name} (${obj.objective_category})`,
        `- **Dataset Suitable**: ${obj.is_dataset_suitable ? 'Yes' : 'No'} — ${obj.suitability_summary}`,
        ``,
      );
    });
  } else {
    lines.push(`Run **AI Recommendations** to identify Gemini-tailored analytical objectives.`, ``);
  }

  lines.push(`## 8. Target and Input Variable Identification`);
  if (geminiAnalysis?.target_variables.length || geminiAnalysis?.input_variables.length) {
    if (geminiAnalysis.target_variables.length > 0) {
      lines.push(`### Candidate Target Variables`);
      geminiAnalysis.target_variables.forEach((t) => {
        lines.push(
          `- **${t.column_name}** (${t.task_type}): ${t.rationale} · *Modeling*: ${t.modeling_considerations}`,
        );
      });
    }
    if (geminiAnalysis.input_variables.length > 0) {
      lines.push(``, `### Input Predictor Variables`);
      geminiAnalysis.input_variables.forEach((v) => {
        lines.push(`- **${v.column_name}** (${v.role}): ${v.importance_rationale}`);
      });
    }
    lines.push(``);
  } else {
    lines.push(`Run **AI Recommendations** to classify target candidates and input features.`, ``);
  }

  lines.push(`## 9. Ranked Algorithm Recommendations`);
  if (mlRecommendations?.objective_recommendations.length) {
    lines.push(mlRecommendations.overall_modeling_strategy, ``);
    mlRecommendations.objective_recommendations.forEach((obj) => {
      lines.push(`### ${obj.objective_name} (${obj.objective_category})`);
      obj.ranked_algorithms.forEach((algo) => {
        lines.push(
          `- **#${algo.rank} ${algo.algorithm_name}** (${algo.suitability_rating}): ${algo.reason_for_recommendation} | Interpretability: ${algo.interpretability} | Compute: ${algo.computational_requirements}`,
        );
      });
      lines.push(``);
    });
  } else {
    lines.push(`Run **AI Recommendations** to generate ranked machine learning algorithms.`, ``);
  }

  lines.push(`## 10. Best Algorithm for Each Objective`);
  if (mlRecommendations?.objective_recommendations.length) {
    mlRecommendations.objective_recommendations.forEach((obj) => {
      lines.push(
        `- **${obj.objective_name}** -> **${obj.best_algorithm_name}**: ${obj.best_algorithm_justification}`,
      );
    });
    lines.push(``);
  } else {
    lines.push(`Best-fit algorithms per objective appear after running **AI Recommendations**.`, ``);
  }

  lines.push(`## 11. Statistical Techniques & Observed Relationships`);
  if (empiricalStats.topCorrelations.length > 0) {
    lines.push(`### Observed Empirical Correlations (Computed from Data)`);
    empiricalStats.topCorrelations.slice(0, 6).forEach((p) => {
      lines.push(
        `- **${p.colA} ↔ ${p.colB}**: r = ${p.pearsonR >= 0 ? '+' : ''}${p.pearsonR.toFixed(3)}, cov = ${formatStatNumber(p.covariance)} (n = ${p.sampleSize.toLocaleString()}, ${p.strength} ${p.direction})`,
      );
    });
    lines.push(``);
  }
  if (statisticalAnalysis) {
    lines.push(statisticalAnalysis.statistical_overview, ``);
    statisticalAnalysis.recommended_techniques.forEach((tech, idx) => {
      lines.push(
        `### ${idx + 1}. ${tech.name} (${tech.category} · ${tech.suitability_level})`,
        `- **Plain-English Takeaway**: ${tech.plain_english_takeaway}`,
        `- **Purpose**: ${tech.purpose}`,
        `- **Why Suitable**: ${tech.why_suitable}`,
        `- **Variables Involved**: ${tech.variables_involved.join(', ') || 'Dataset-wide'}`,
        `- **Expected Findings**: ${tech.expected_findings}`,
        ``,
      );
    });
    if (statisticalAnalysis.excluded_techniques.length > 0) {
      lines.push(`### Excluded Techniques`);
      statisticalAnalysis.excluded_techniques.forEach((ex) => {
        lines.push(`- **${ex.technique_name}**: ${ex.reason_not_applicable}`);
      });
      lines.push(``);
    }
    if (statisticalAnalysis.plain_language_glossary.length > 0) {
      lines.push(`### Plain-Language Statistical Glossary`);
      statisticalAnalysis.plain_language_glossary.forEach((g) => {
        lines.push(`- **${g.term}**: ${g.plain_explanation}`);
      });
      lines.push(``);
    }
  } else {
    lines.push(`Run **Statistical Analysis** for Gemini-recommended hypothesis tests and diagnostics.`, ``);
  }

  lines.push(`## 12. Business Applications`);
  if (businessInsightsResult) {
    lines.push(businessInsightsResult.executive_narrative, ``);
    if (businessInsightsResult.observed_data_signals.length > 0) {
      lines.push(`### Observed Data Signals (Factual Basis)`);
      businessInsightsResult.observed_data_signals.forEach((sig) => lines.push(`- ${sig}`));
      lines.push(``);
    }
    businessInsightsResult.business_opportunities.forEach((opp, idx) => {
      lines.push(
        `### ${idx + 1}. ${opp.title} (${opp.priority_level})`,
        `- **Business Problem**: ${opp.business_problem}`,
        `- **Analytical Approach**: ${opp.analytical_approach}`,
        `- **Business Value**: ${opp.business_value}`,
        `- **Department & Industry**: ${opp.relevant_department} · ${opp.potential_industry}`,
        `- **Decision-Making Application**: ${opp.decision_making_application}`,
        `- **Supporting Columns**: ${opp.supporting_columns.join(', ') || 'Dataset-wide'}`,
        ``,
      );
    });
  } else {
    lines.push(`Run **Business Insights** to map analytical findings into operational applications.`, ``);
  }

  lines.push(`## 13. Expected Outcomes`);
  if (
    businessInsightsResult?.business_opportunities.length ||
    statisticalAnalysis?.recommended_techniques.length
  ) {
    businessInsightsResult?.business_opportunities.forEach((opp) => {
      lines.push(`- **[Business Outcome · ${opp.title}]**: ${opp.expected_outcome}`);
    });
    statisticalAnalysis?.recommended_techniques.forEach((tech) => {
      lines.push(`- **[Statistical Finding · ${tech.name}]**: ${tech.expected_findings}`);
    });
    lines.push(``);
  } else {
    lines.push(`Expected statistical findings and business outcomes populate once Statistical Analysis or Business Insights runs.`, ``);
  }

  lines.push(`## 14. Limitations and Assumptions`);
  if (report.consolidatedAssumptions.length > 0) {
    lines.push(`### Statistical Assumptions`);
    report.consolidatedAssumptions.forEach((a) => lines.push(`- **${a.source}**: ${a.text}`));
    lines.push(``);
  }
  if (report.consolidatedLimitations.length > 0) {
    lines.push(`### Limitations & Caveats`);
    report.consolidatedLimitations.forEach((l) => lines.push(`- **${l.source}**: ${l.text}`));
    lines.push(``);
  } else {
    lines.push(`No extra limitations recorded yet.`, ``);
  }

  lines.push(`## 15. Recommended Next Steps`);
  if (report.consolidatedNextSteps.length > 0) {
    report.consolidatedNextSteps.forEach((step) => {
      lines.push(
        `${step.stepNumber}. **${step.action}** (${step.owner} · ${step.timeframe}) — ${step.rationale}`,
      );
    });
  } else {
    lines.push(`1. Complete AI Recommendations, Statistical Analysis, and Business Insights for full action steps.`);
  }

  return lines.join('\n');
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const isNegativeNumericLiteral = /^-\d+(\.\d+)?$/.test(raw);
  const str =
    !isNegativeNumericLiteral && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAnalysisCsvExport(input: AnalyticsReportInput): string {
  const report = buildExecutiveReportModel(input);
  const rows: string[][] = [
    [
      'Section',
      'Category',
      'Item',
      'Metric_Or_Suitability',
      'Details',
      'Supporting_Variables',
    ],
  ];

  const pushRow = (
    section: string,
    category: string,
    item: string,
    metric: string | number,
    details: string,
    vars = '',
  ) => {
    rows.push([
      section,
      category,
      item,
      String(metric),
      details,
      vars,
    ]);
  };

  // Overview KPIs
  pushRow('3. Dataset Overview', 'Metadata', 'Dataset File', report.datasetFormat, report.datasetFileName, report.worksheetName ?? '');
  pushRow('3. Dataset Overview', 'Dimension', 'Total Rows', report.profile.overview.totalRows, 'Parsed non-empty records');
  pushRow('3. Dataset Overview', 'Dimension', 'Total Columns', report.profile.overview.totalColumns, 'Schema columns');
  pushRow('3. Dataset Overview', 'Completeness', 'Overall Completeness %', `${report.profile.overview.overallCompletenessPercentage.toFixed(2)}%`, `${report.profile.overview.totalMissingCells} missing cells`);
  pushRow('3. Dataset Overview', 'Duplicates', 'Duplicate Rows', report.profile.overview.duplicateRows, `${report.profile.overview.duplicateRowPercentage.toFixed(2)}% of total rows`);

  // Column Profiling
  for (const col of report.profile.columns) {
    const numStat = report.profile.numericalAnalysis.find((n) => n.columnName === col.name);
    const statSummary = numStat
      ? `mean=${formatStatNumber(numStat.mean)}; median=${formatStatNumber(numStat.median)}; min=${formatStatNumber(numStat.min)}; max=${formatStatNumber(numStat.max)}; std=${formatStatNumber(numStat.stdDev)}; outliers=${numStat.outlierCount}`
      : col.analyticalRelevance;
    pushRow(
      '4. Column Profiling',
      col.detectedType,
      col.name,
      `missing=${col.missingPercentage.toFixed(1)}% | unique=${col.uniqueCount}`,
      statSummary,
      col.isPotentialIdentifier ? 'Identifier' : col.isConstant ? 'Constant' : '',
    );
  }

  // Quality Issues
  for (const issue of report.profile.qualityIssues) {
    pushRow(
      '5. Data Quality',
      issue.severity.toUpperCase(),
      issue.title,
      issue.affectedCount,
      issue.description,
      issue.affectedColumns.join('; '),
    );
  }

  // Preprocessing
  for (const prep of report.profile.preprocessingRecommendations) {
    pushRow(
      '6. Preprocessing',
      prep.actionType,
      prep.title,
      'Deterministic',
      `${prep.suggestedTechnique} — ${prep.rationale}`,
      prep.targetColumns.join('; '),
    );
  }
  for (const prep of report.geminiAnalysis?.preprocessing_recommendations ?? []) {
    pushRow(
      '6. Preprocessing',
      'AI Recommended',
      prep.step,
      'Gemini',
      `${prep.technique} — ${prep.reason}`,
      prep.target_columns.join('; '),
    );
  }

  // Objectives, Targets & Inputs
  for (const obj of report.geminiAnalysis?.analytical_objectives ?? []) {
    pushRow('7. Analytical Objectives', obj.problem_type, obj.objective, obj.feasibility, obj.business_value);
  }
  for (const t of report.geminiAnalysis?.target_variables ?? []) {
    pushRow('8. Target Variables', t.task_type, t.column_name, 'Target Candidate', `${t.rationale} | ${t.modeling_considerations}`, t.column_name);
  }
  for (const v of report.geminiAnalysis?.input_variables ?? []) {
    pushRow('8. Input Variables', v.role, v.column_name, 'Predictor', v.importance_rationale, v.column_name);
  }

  // ML Algorithms & Best Selection
  for (const obj of report.mlRecommendations?.objective_recommendations ?? []) {
    pushRow(
      '10. Best Algorithm',
      obj.objective_category,
      obj.objective_name,
      obj.best_algorithm_name,
      obj.best_algorithm_justification,
      obj.potential_target_variables.map((t) => t.column_name).join('; '),
    );
    for (const algo of obj.ranked_algorithms) {
      pushRow(
        '9. Ranked ML Algorithms',
        obj.objective_name,
        `#${algo.rank} ${algo.algorithm_name}`,
        algo.suitability_rating,
        algo.reason_for_recommendation,
        algo.preprocessing_requirements.join('; '),
      );
    }
  }

  // Empirical Correlations & Statistical Techniques
  for (const pair of report.empiricalStats.topCorrelations) {
    pushRow(
      '11. Empirical Correlations',
      `${pair.strength} ${pair.direction}`,
      `${pair.colA} vs ${pair.colB}`,
      `r=${pair.pearsonR.toFixed(4)}`,
      `covariance=${formatStatNumber(pair.covariance)}; n=${pair.sampleSize}`,
      `${pair.colA}; ${pair.colB}`,
    );
  }
  for (const tech of report.statisticalAnalysis?.recommended_techniques ?? []) {
    pushRow(
      '11. Statistical Techniques',
      tech.category,
      tech.name,
      tech.suitability_level,
      `${tech.purpose} Expected: ${tech.expected_findings}`,
      tech.variables_involved.join('; '),
    );
  }

  // Business Applications
  for (const opp of report.businessInsightsResult?.business_opportunities ?? []) {
    pushRow(
      '12. Business Applications',
      opp.relevant_department,
      opp.title,
      opp.priority_level,
      `Problem: ${opp.business_problem} | Expected Outcome: ${opp.expected_outcome} | Value: ${opp.business_value}`,
      opp.supporting_columns.join('; '),
    );
  }

  // Expected Outcomes (Section 13)
  for (const opp of report.businessInsightsResult?.business_opportunities ?? []) {
    pushRow(
      '13. Expected Outcomes',
      'Business Outcome',
      opp.title,
      opp.priority_level,
      opp.expected_outcome,
      opp.supporting_columns.join('; '),
    );
  }
  for (const tech of report.statisticalAnalysis?.recommended_techniques ?? []) {
    pushRow(
      '13. Expected Outcomes',
      'Statistical Finding',
      tech.name,
      tech.suitability_level,
      tech.expected_findings,
      tech.variables_involved.join('; '),
    );
  }

  // Limitations & Assumptions (Section 14)
  for (const assumption of report.consolidatedAssumptions) {
    pushRow(
      '14. Limitations & Assumptions',
      'Assumption',
      assumption.source,
      'Statistical Assumption',
      assumption.text,
    );
  }
  for (const limitation of report.consolidatedLimitations) {
    pushRow(
      '14. Limitations & Assumptions',
      'Limitation',
      limitation.source,
      'Constraint / Caveat',
      limitation.text,
    );
  }

  // Next Steps (Section 15)
  for (const step of report.consolidatedNextSteps) {
    pushRow(
      '15. Recommended Next Steps',
      step.owner,
      `Step ${step.stepNumber}: ${step.action}`,
      step.timeframe,
      step.rationale,
    );
  }

  return rows
    .map((line) => line.map((cell) => escapeCsvCell(cell)).join(','))
    .join('\r\n');
}
