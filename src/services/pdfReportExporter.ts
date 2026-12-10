import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatStatNumber } from './dataProfiling';
import type { ExecutiveReportModel } from './reportGenerator';

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

const NAVY: [number, number, number] = [11, 19, 43];
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_600: [number, number, number] = [71, 85, 105];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_50: [number, number, number] = [248, 250, 252];
const BLUE_700: [number, number, number] = [29, 78, 216];
const INDIGO_600: [number, number, number] = [79, 70, 229];
const AMBER_600: [number, number, number] = [217, 119, 6];

export function sanitizePdfText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/↔/g, '<->')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/≠/g, '!=')
    .replace(/×/g, 'x')
    .replace(/[—–]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    // WinAnsiEncoding supports standard ASCII + Latin-1 printable range; strip/replace glyphs > 0xFF
    .replace(/[^\t\n\r\x20-\x7E\xA0-\xFF]/g, '');
}

export function buildExecutivePdfDocument(
  report: ExecutiveReportModel,
): JsPdfWithAutoTable {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      y = 16;
    }
  };

  const addSectionHeading = (num: number, title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(sanitizePdfText(`${num}. ${title}`), marginX, y);
    y += 2.2;
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
  };

  const addParagraph = (text: string, fontSize = 9.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...SLATE_600);
    const wrapped = doc.splitTextToSize(sanitizePdfText(text), contentWidth) as string[];
    const lineHeight = fontSize * 0.43;
    for (const line of wrapped) {
      ensureSpace(lineHeight + 2);
      doc.text(line, marginX, y);
      y += lineHeight;
    }
    y += 3;
  };

  const runTable = (head: string[], body: (string | number)[][]) => {
    ensureSpace(20);
    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX, bottom: 18 },
      head: [head.map((cell) => sanitizePdfText(cell))],
      body: body.map((row) => row.map((cell) => sanitizePdfText(cell))),
      theme: 'grid',
      headStyles: {
        fillColor: NAVY,
        textColor: [255, 255, 255],
        fontSize: 8.2,
        fontStyle: 'bold',
        cellPadding: 2.2,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: SLATE_900,
        cellPadding: 2,
      },
      alternateRowStyles: {
        fillColor: SLATE_50,
      },
      styles: {
        overflow: 'linebreak',
        lineColor: SLATE_200,
        lineWidth: 0.2,
      },
    });
    y = (doc.lastAutoTable?.finalY ?? y + 12) + 6;
  };

  // --- 1. Cover Header Banner ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  const rawTitleLines = doc.splitTextToSize(
    sanitizePdfText(report.reportTitle),
    contentWidth - 10,
  ) as string[];
  const titleLines = rawTitleLines.slice(0, 2);
  if (rawTitleLines.length > 2 && titleLines[1]) {
    titleLines[1] = `${titleLines[1].slice(0, Math.max(0, titleLines[1].length - 3))}...`;
  }
  const hasTwoTitleLines = titleLines.length > 1;
  const bannerHeight = hasTwoTitleLines ? 37 : 32;

  doc.setFillColor(...NAVY);
  doc.roundedRect(marginX, y, contentWidth, bannerHeight, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(147, 197, 253);
  doc.text('DATAMIND AI  ·  AI-POWERED DATA ANALYTICS ADVISOR', marginX + 5, y + 7.5);

  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(titleLines[0] ?? sanitizePdfText(report.reportTitle), marginX + 5, y + 14.8);
  if (hasTwoTitleLines && titleLines[1]) {
    doc.text(titleLines[1], marginX + 5, y + 20.4);
  }

  const metaOffsetY = hasTwoTitleLines ? 27.5 : 22.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  const metaLine = sanitizePdfText(
    [
      `File: ${report.datasetFileName} (${report.datasetFormat}, ${report.fileSizeFormatted})`,
      report.worksheetName ? `Sheet: ${report.worksheetName}` : null,
      `Analyzed: ${report.analysisDateFormatted}`,
    ]
      .filter(Boolean)
      .join('  ·  '),
  );
  doc.text(metaLine, marginX + 5, y + metaOffsetY);
  doc.text(
    sanitizePdfText(
      `Domain: ${report.settings.defaultDomainContext}  ·  Confidence: ${Math.round(Number(report.settings.confidenceThreshold) * 100)}%  ·  AI Modules Included: ${report.coverage.completedAiModulesCount} of 4`,
    ),
    marginX + 5,
    y + metaOffsetY + 5,
  );
  y += bannerHeight + 6;

  // 1. Application Name & Report Scope
  addSectionHeading(1, 'Application Identity & Scope');
  addParagraph(
    `${report.applicationName}. Every metric and recommendation in this export matches the active DataMind AI workspace session for "${report.datasetFileName}". Observed figures come directly from parsed records; AI modules appear only where executed.`,
  );

  // 2. Executive Summary
  addSectionHeading(2, 'Executive Summary');
  addParagraph(
    `${report.isAiExecutiveSummary ? '[Gemini Analysis] ' : '[Automated Profile Summary] '}${report.executiveSummaryText}`,
  );

  // 3. Dataset Overview (KPI Cards + Type Composition Chart)
  addSectionHeading(3, 'Dataset Overview');
  ensureSpace(22);
  const kpis = [
    { label: 'TOTAL ROWS', value: report.profile.overview.totalRows.toLocaleString() },
    { label: 'TOTAL COLUMNS', value: String(report.profile.overview.totalColumns) },
    {
      label: 'COMPLETENESS',
      value: `${report.profile.overview.overallCompletenessPercentage.toFixed(1)}%`,
    },
    {
      label: 'DUPLICATE ROWS',
      value: `${report.profile.overview.duplicateRows.toLocaleString()}`,
    },
  ];
  const cardGap = 3;
  const cardW = (contentWidth - cardGap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const cx = marginX + idx * (cardW + cardGap);
    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...SLATE_200);
    doc.roundedRect(cx, y, cardW, 16, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_600);
    doc.text(kpi.label, cx + 3, y + 5.5);
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(sanitizePdfText(kpi.value), cx + 3, y + 12.2);
  });
  y += 20;

  // Embedded Vector Chart: Column Type Composition Bar
  const typeCounts = [
    { label: 'Numerical', count: report.profile.overview.numericalColumns, color: BLUE_700 },
    { label: 'Categorical', count: report.profile.overview.categoricalColumns, color: INDIGO_600 },
    { label: 'Datetime', count: report.profile.overview.datetimeColumns, color: [14, 116, 144] as [number, number, number] },
    { label: 'Boolean', count: report.profile.overview.booleanColumns, color: [5, 150, 105] as [number, number, number] },
    { label: 'Identifier / Empty', count: report.profile.overview.identifierColumns + report.profile.overview.emptyColumns, color: [100, 116, 139] as [number, number, number] },
  ].filter((t) => t.count > 0);

  if (typeCounts.length > 0 && report.profile.overview.totalColumns > 0) {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_900);
    doc.text('Column Type Composition (Actual Schema)', marginX, y);
    y += 3;
    let barX = marginX;
    for (const seg of typeCounts) {
      const segW = (seg.count / report.profile.overview.totalColumns) * contentWidth;
      doc.setFillColor(...seg.color);
      doc.rect(barX, y, Math.max(1.5, segW), 4.5, 'F');
      barX += segW;
    }
    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_600);
    doc.text(
      sanitizePdfText(typeCounts.map((t) => `${t.label}: ${t.count}`).join('   ·   ')),
      marginX,
      y,
    );
    y += 6;
  }

  // 4. Dataset Profiling Results
  addSectionHeading(4, 'Dataset Profiling Results');
  const missingCols = report.profile.columns
    .filter((c) => c.missingCount > 0)
    .sort((a, b) => b.missingPercentage - a.missingPercentage)
    .slice(0, 6);
  if (missingCols.length > 0) {
    ensureSpace(12 + missingCols.length * 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_900);
    doc.text('Missing Values by Column (% of Rows)', marginX, y);
    y += 4;
    const labelColW = 46;
    const valColW = 24;
    const trackW = contentWidth - labelColW - valColW;
    for (const col of missingCols) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...SLATE_900);
      const colLabel = sanitizePdfText(col.name);
      doc.text(colLabel.length > 26 ? `${colLabel.slice(0, 23)}...` : colLabel, marginX, y + 3);
      doc.setFillColor(...SLATE_200);
      doc.roundedRect(marginX + labelColW, y + 0.5, trackW, 3.2, 1, 1, 'F');
      doc.setFillColor(...AMBER_600);
      const fillW = Math.max(2, (Math.min(100, col.missingPercentage) / 100) * trackW);
      doc.roundedRect(marginX + labelColW, y + 0.5, fillW, 3.2, 1, 1, 'F');
      doc.setTextColor(...SLATE_600);
      doc.text(
        `${col.missingPercentage.toFixed(1)}% (${col.missingCount})`,
        pageWidth - marginX,
        y + 3,
        { align: 'right' },
      );
      y += 5.8;
    }
    y += 3;
  }

  runTable(
    ['Column', 'Detected Type', 'Missing', 'Missing %', 'Unique', 'Analytical Notes'],
    report.profile.columns.map((col) => [
      col.name,
      col.detectedType,
      col.missingCount,
      `${col.missingPercentage.toFixed(1)}%`,
      col.uniqueCount,
      col.isPotentialIdentifier
        ? 'Potential Identifier'
        : col.isConstant
          ? 'Constant'
          : col.analyticalRelevance,
    ]),
  );

  if (report.profile.numericalAnalysis.length > 0) {
    runTable(
      ['Numeric Feature', 'Mean', 'Median', 'Min', 'Max', 'Std Dev', 'IQR', 'Outliers'],
      report.profile.numericalAnalysis.map((n) => [
        n.columnName,
        formatStatNumber(n.mean),
        formatStatNumber(n.median),
        formatStatNumber(n.min),
        formatStatNumber(n.max),
        formatStatNumber(n.stdDev),
        formatStatNumber(n.iqr),
        n.outlierCount,
      ]),
    );
  }

  // 5. Data Quality Assessment
  addSectionHeading(5, 'Data Quality Assessment');
  const qualityRows: (string | number)[][] = [
    ...report.profile.qualityIssues.map((q) => [
      q.severity.toUpperCase(),
      q.title,
      q.affectedColumns.join(', ') || 'Dataset-wide',
      q.description,
    ]),
    ...(report.geminiAnalysis?.data_quality_issues.map((dq) => [
      `AI (${dq.severity})`,
      dq.issue,
      dq.affected_columns.join(', ') || 'Dataset-wide',
      dq.impact_on_modeling,
    ]) ?? []),
  ];
  if (qualityRows.length > 0) {
    runTable(['Severity', 'Issue', 'Affected Columns', 'Details / Modeling Impact'], qualityRows);
  } else {
    addParagraph('No critical quality issues were flagged during automated inspection.');
  }

  // 6. Preprocessing Recommendations
  addSectionHeading(6, 'Preprocessing Recommendations');
  const prepRows: (string | number)[][] = [
    ...report.profile.preprocessingRecommendations.map((p) => [
      'Profiling Rule',
      p.title,
      p.targetColumns.join(', ') || 'All columns',
      `${p.suggestedTechnique} - ${p.rationale}`,
    ]),
    ...(report.geminiAnalysis?.preprocessing_recommendations.map((p) => [
      'Gemini AI',
      p.step,
      p.target_columns.join(', ') || 'Dataset-wide',
      `${p.technique} - ${p.reason}`,
    ]) ?? []),
  ];
  if (prepRows.length > 0) {
    runTable(['Source', 'Step', 'Target Columns', 'Technique & Rationale'], prepRows);
  } else {
    addParagraph('No immediate preprocessing transformations were triggered.');
  }

  // 7. Identified Analytical Objectives
  addSectionHeading(7, 'Identified Analytical Objectives');
  if (report.geminiAnalysis?.analytical_objectives.length) {
    runTable(
      ['Objective', 'Problem Type', 'Feasibility', 'Business Value'],
      report.geminiAnalysis.analytical_objectives.map((o) => [
        o.objective,
        o.problem_type,
        o.feasibility,
        o.business_value,
      ]),
    );
  } else if (report.mlRecommendations?.objective_recommendations.length) {
    runTable(
      ['Objective', 'Category', 'Dataset Suitable', 'Summary'],
      report.mlRecommendations.objective_recommendations.map((o) => [
        o.objective_name,
        o.objective_category,
        o.is_dataset_suitable ? 'Yes' : 'No',
        o.suitability_summary,
      ]),
    );
  } else {
    addParagraph('AI Recommendations has not been executed yet for this dataset.');
  }

  // 8. Target and Input Variable Identification
  addSectionHeading(8, 'Target and Input Variable Identification');
  const varRows: (string | number)[][] = [
    ...(report.geminiAnalysis?.target_variables.map((t) => [
      'Target Candidate',
      t.column_name,
      t.task_type,
      `${t.rationale} (${t.modeling_considerations})`,
    ]) ?? []),
    ...(report.geminiAnalysis?.input_variables.map((v) => [
      'Input Feature',
      v.column_name,
      v.role,
      v.importance_rationale,
    ]) ?? []),
  ];
  if (varRows.length > 0) {
    runTable(['Assignment', 'Column', 'Task / Role', 'Rationale'], varRows);
  } else {
    addParagraph('Run AI Recommendations to identify candidate target and predictor columns.');
  }

  // 9. Ranked Algorithm Recommendations
  addSectionHeading(9, 'Ranked Algorithm Recommendations');
  if (report.mlRecommendations?.objective_recommendations.length) {
    addParagraph(report.mlRecommendations.overall_modeling_strategy);
    const algoRows: (string | number)[][] = [];
    for (const obj of report.mlRecommendations.objective_recommendations) {
      for (const algo of obj.ranked_algorithms) {
        algoRows.push([
          obj.objective_name,
          `#${algo.rank}`,
          algo.algorithm_name,
          algo.suitability_rating,
          `${algo.reason_for_recommendation} (Interpretability: ${algo.interpretability})`,
        ]);
      }
    }
    if (algoRows.length > 0) {
      runTable(['Objective', 'Rank', 'Algorithm', 'Suitability', 'Justification'], algoRows);
    }
  } else {
    addParagraph('Run AI Recommendations to generate ranked algorithm evaluations.');
  }

  // 10. Best Algorithm for Each Objective
  addSectionHeading(10, 'Best Algorithm for Each Objective');
  if (report.mlRecommendations?.objective_recommendations.length) {
    runTable(
      ['Objective', 'Recommended Best Model', 'Justification'],
      report.mlRecommendations.objective_recommendations.map((obj) => [
        obj.objective_name,
        obj.best_algorithm_name,
        obj.best_algorithm_justification,
      ]),
    );
  } else {
    addParagraph('Best-algorithm summaries become available after running AI Recommendations.');
  }

  // 11. Statistical Techniques & Observed Correlations
  addSectionHeading(11, 'Statistical Techniques & Observed Relationships');
  if (report.empiricalStats.topCorrelations.length > 0) {
    const topPairs = report.empiricalStats.topCorrelations.slice(0, 5);
    ensureSpace(12 + topPairs.length * 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_900);
    doc.text('Strongest Observed Linear Correlations (|Pearson r|)', marginX, y);
    y += 4;
    const pairLabelW = 58;
    const rValW = 18;
    const corrTrackW = contentWidth - pairLabelW - rValW;
    for (const pair of topPairs) {
      const pairText = sanitizePdfText(`${pair.colA} <-> ${pair.colB}`);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...SLATE_900);
      doc.text(pairText.length > 34 ? `${pairText.slice(0, 31)}...` : pairText, marginX, y + 3);
      doc.setFillColor(...SLATE_200);
      doc.roundedRect(marginX + pairLabelW, y + 0.5, corrTrackW, 3.2, 1, 1, 'F');
      doc.setFillColor(...(pair.pearsonR >= 0 ? BLUE_700 : INDIGO_600));
      const fillW = Math.max(2, Math.min(1, Math.abs(pair.pearsonR)) * corrTrackW);
      doc.roundedRect(marginX + pairLabelW, y + 0.5, fillW, 3.2, 1, 1, 'F');
      doc.setTextColor(...SLATE_600);
      doc.text(
        `r=${pair.pearsonR >= 0 ? '+' : ''}${pair.pearsonR.toFixed(2)}`,
        pageWidth - marginX,
        y + 3,
        { align: 'right' },
      );
      y += 5.8;
    }
    y += 3;

    runTable(
      ['Variable Pair', 'Pearson r', 'Sample Covariance', 'Valid n', 'Strength'],
      report.empiricalStats.topCorrelations.slice(0, 8).map((c) => [
        `${c.colA} <-> ${c.colB}`,
        `${c.pearsonR >= 0 ? '+' : ''}${c.pearsonR.toFixed(3)}`,
        formatStatNumber(c.covariance),
        c.sampleSize,
        `${c.strength} ${c.direction}`,
      ]),
    );
  }
  if (report.statisticalAnalysis) {
    addParagraph(report.statisticalAnalysis.statistical_overview);
    runTable(
      ['Technique', 'Category', 'Fit', 'Variables Involved', 'Plain-English Takeaway'],
      report.statisticalAnalysis.recommended_techniques.map((t) => [
        t.name,
        t.category,
        t.suitability_level,
        t.variables_involved.join(', ') || 'Dataset-wide',
        t.plain_english_takeaway,
      ]),
    );
  } else {
    addParagraph('Run Statistical Analysis for Gemini-recommended hypothesis tests and methods.');
  }

  // 12. Business Applications
  addSectionHeading(12, 'Business Applications');
  if (report.businessInsightsResult) {
    addParagraph(report.businessInsightsResult.executive_narrative);
    runTable(
      ['Application', 'Department / Industry', 'Priority', 'Business Problem & Decision Use'],
      report.businessInsightsResult.business_opportunities.map((o) => [
        o.title,
        `${o.relevant_department} (${o.potential_industry})`,
        o.priority_level,
        `${o.business_problem} · Decision use: ${o.decision_making_application}`,
      ]),
    );
  } else {
    addParagraph('Run Business Insights to generate domain-specific business applications.');
  }

  // 13. Expected Outcomes
  addSectionHeading(13, 'Expected Outcomes');
  const outcomeRows: (string | number)[][] = [
    ...(report.businessInsightsResult?.business_opportunities.map((o) => [
      'Business Intelligence',
      o.title,
      o.expected_outcome,
    ]) ?? []),
    ...(report.statisticalAnalysis?.recommended_techniques.map((t) => [
      'Statistical Analysis',
      t.name,
      t.expected_findings,
    ]) ?? []),
  ];
  if (outcomeRows.length > 0) {
    runTable(['Source Module', 'Application / Method', 'Expected Findings or Outcomes (Advisory)'], outcomeRows);
  } else {
    addParagraph('Expected outcomes appear once Statistical Analysis or Business Insights runs.');
  }

  // 14. Limitations and Assumptions
  addSectionHeading(14, 'Limitations and Assumptions');
  const limRows: (string | number)[][] = [
    ...report.consolidatedAssumptions.map((a) => ['Assumption', a.source, a.text]),
    ...report.consolidatedLimitations.map((l) => ['Limitation', l.source, l.text]),
  ];
  if (limRows.length > 0) {
    runTable(['Type', 'Source', 'Detail'], limRows.slice(0, 20));
  } else {
    addParagraph('No additional assumptions or limitations logged.');
  }

  // 15. Recommended Next Steps
  addSectionHeading(15, 'Recommended Next Steps');
  if (report.consolidatedNextSteps.length > 0) {
    runTable(
      ['Step', 'Action', 'Owner', 'Timeframe', 'Rationale'],
      report.consolidatedNextSteps.map((s) => [
        `#${s.stepNumber}`,
        s.action,
        s.owner,
        s.timeframe,
        s.rationale,
      ]),
    );
  } else {
    addParagraph('Execute the AI analytical modules to populate a tailored step-by-step action plan.');
  }

  // Add consistent header/footer pagination on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(`DataMind AI Report · ${report.datasetFileName}`),
      marginX,
      pageHeight - 8,
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: 'right' },
    );
  }

  return doc;
}

export function downloadExecutivePdf(report: ExecutiveReportModel): void {
  const doc = buildExecutivePdfDocument(report);
  const baseName = report.datasetFileName.replace(/\.[^/.]+$/, '');
  doc.save(`${baseName}-datamind-executive-report.pdf`);
}
