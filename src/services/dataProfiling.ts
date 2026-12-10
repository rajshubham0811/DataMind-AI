import type {
  CategoricalColumnStats,
  DataQualityIssue,
  DatasetProfile,
  DatasetRecord,
  HistogramBin,
  NumericalColumnStats,
  PreprocessingRecommendation,
  ProfiledColumn,
  ProfiledColumnType,
} from '../types/analytics';

const PLACEHOLDER_TOKENS = new Set([
  'n/a',
  'na',
  'null',
  'nan',
  'none',
  'nil',
  '--',
  '-',
  '?',
  'unknown',
  'undefined',
  'missing',
  'error',
  '#n/a',
  '#value!',
  '#ref!',
]);

const NON_NEGATIVE_HEADER_HINT =
  /\b(age|price|cost|revenue|sales|amount|qty|quantity|count|total|salary|income|weight|height|duration|stock|inventory|units)\b/i;

const IDENTIFIER_HEADER_HINT =
  /^(id|uuid|guid|sku|key|code)$/i;

const IDENTIFIER_HEADER_SUFFIX_OR_WORD =
  /(?:_id$|id$|\b(?:uuid|guid|sku|ssn|email|phone|mobile|account_?no|invoice_?no|order_?no|tracking|zipcode|zip_code|postal_code)\b)/i;

const BOOLEAN_PAIRS: [string, string][] = [
  ['true', 'false'],
  ['yes', 'no'],
  ['y', 'n'],
  ['t', 'f'],
  ['0', '1'],
];

const STRICT_NUMERIC_PATTERN =
  /^[+-]?(?:\$|\u20AC|\u00A3)?\s*(?:\d+(?:,\d{3})*|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?%?$/;

const STRICT_DATE_PATTERN =
  /^(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{2,4}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{2,4})$/i;

function parseStrictNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !STRICT_NUMERIC_PATTERN.test(trimmed)) return null;
  const cleaned = trimmed.replace(/[$,\s%\u20AC\u00A3]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isStrictDate(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || !STRICT_DATE_PATTERN.test(trimmed)) return false;
  const parsed = Date.parse(trimmed);
  return !Number.isNaN(parsed);
}

function isBooleanSet(distinctLower: string[]): boolean {
  if (distinctLower.length === 0 || distinctLower.length > 2) return false;
  return BOOLEAN_PAIRS.some(([a, b]) =>
    distinctLower.every((val) => val === a || val === b),
  );
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = p * (sorted.length - 1);
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  const weight = pos - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

export function formatStatNumber(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1000) {
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
  if (abs >= 1) {
    return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  return value.toPrecision(3);
}

function buildHistogram(sorted: number[]): HistogramBin[] {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  if (min === max) {
    return [
      {
        label: formatStatNumber(min),
        min,
        max,
        count: sorted.length,
      },
    ];
  }

  const binCount = Math.min(10, Math.max(5, Math.ceil(Math.log2(sorted.length) + 1)));
  const width = (max - min) / binCount;
  const counts = new Array<number>(binCount).fill(0);

  for (let i = 0; i < sorted.length; i += 1) {
    const idx = Math.min(
      binCount - 1,
      Math.max(0, Math.floor((sorted[i] - min) / width)),
    );
    counts[idx] += 1;
  }

  return counts.map((count, idx) => {
    const binMin = min + idx * width;
    const binMax = idx === binCount - 1 ? max : min + (idx + 1) * width;
    return {
      label: `${formatStatNumber(binMin)} – ${formatStatNumber(binMax)}`,
      min: binMin,
      max: binMax,
      count,
    };
  });
}

function isMonotonicIntegerSequence(nums: number[]): boolean {
  if (nums.length < 5) return false;
  for (let i = 0; i < nums.length; i += 1) {
    if (!Number.isInteger(nums[i])) return false;
    if (i > 0 && nums[i] - nums[i - 1] !== 1) return false;
  }
  return true;
}

function looksLikeStructuredCode(values: string[]): boolean {
  if (values.length < 5) return false;
  const sample = values.slice(0, 50);
  const codePattern = /^[A-Za-z0-9_-]{4,40}$/;
  return sample.every((v) => codePattern.test(v) && /[A-Za-z]/.test(v) && /\d/.test(v));
}

export function profileDataset(dataset: DatasetRecord): DatasetProfile {
  const { rows, columns } = dataset;
  const totalRows = rows.length;
  const totalColumns = columns.length;
  const colKeys = columns.map((c) => c.key);

  // 1. Exact duplicate row detection without mutating dataset
  const seenRowSignatures = new Set<string>();
  let duplicateRows = 0;
  for (let r = 0; r < totalRows; r += 1) {
    const row = rows[r];
    let sig = '';
    for (let k = 0; k < colKeys.length; k += 1) {
      if (k > 0) sig += '\u001f';
      sig += row[colKeys[k]] ?? '';
    }
    if (seenRowSignatures.has(sig)) {
      duplicateRows += 1;
    } else {
      seenRowSignatures.add(sig);
    }
  }

  const profiledColumns: ProfiledColumn[] = [];
  const numericalAnalysis: NumericalColumnStats[] = [];
  const categoricalAnalysis: CategoricalColumnStats[] = [];
  const qualityIssues: DataQualityIssue[] = [];
  const preprocessingRecommendations: PreprocessingRecommendation[] = [];

  let totalMissingCells = 0;
  let numericalColumnsCount = 0;
  let categoricalColumnsCount = 0;
  let datetimeColumnsCount = 0;
  let booleanColumnsCount = 0;
  let identifierColumnsCount = 0;
  let emptyColumnsCount = 0;

  const missingColumnsNeedingPrep: string[] = [];
  const highMissingDropCandidates: string[] = [];
  const lowCardCategoricalCols: string[] = [];
  const highCardCategoricalCols: string[] = [];
  const skewedNumericCols: string[] = [];
  const normalNumericCols: string[] = [];
  const outlierNumericCols: string[] = [];
  const constantOrEmptyCols: string[] = [];
  const identifierCols: string[] = [];
  const datetimeCols: string[] = [];
  const inconsistentCategoricalCols: string[] = [];

  for (let c = 0; c < columns.length; c += 1) {
    const col = columns[c];
    const rawValues: string[] = [];
    const distinctValues = new Set<string>();
    const normalizedLowerSet = new Set<string>();
    const placeholderMatches: string[] = [];

    let missingCount = 0;
    const parsedNumbers: number[] = [];
    let dateMatches = 0;
    let textOnlyCount = 0;
    const sampleMixedTokens: string[] = [];

    for (let r = 0; r < totalRows; r += 1) {
      const val = (rows[r]?.[col.key] ?? '').trim();
      if (val.length === 0) {
        missingCount += 1;
        continue;
      }

      rawValues.push(val);
      distinctValues.add(val);
      normalizedLowerSet.add(val.toLowerCase());

      if (PLACEHOLDER_TOKENS.has(val.toLowerCase())) {
        if (placeholderMatches.length < 3 && !placeholderMatches.includes(val)) {
          placeholderMatches.push(val);
        }
      }

      const num = parseStrictNumber(val);
      if (num !== null) {
        parsedNumbers.push(num);
      } else if (isStrictDate(val)) {
        dateMatches += 1;
      } else {
        textOnlyCount += 1;
        if (sampleMixedTokens.length < 3 && !sampleMixedTokens.includes(val)) {
          sampleMixedTokens.push(val);
        }
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = rawValues.length;
    const uniqueCount = distinctValues.size;
    const missingPercentage = totalRows > 0 ? (missingCount / totalRows) * 100 : 0;
    const isConstant = nonNullCount > 0 && uniqueCount === 1;

    const nonPlaceholderCount = rawValues.filter(
      (v) => !PLACEHOLDER_TOKENS.has(v.toLowerCase()),
    ).length;
    const distinctLower = Array.from(normalizedLowerSet);
    const numericRatio = nonNullCount > 0 ? parsedNumbers.length / nonNullCount : 0;
    const cleanNumericRatio =
      nonPlaceholderCount > 0 ? parsedNumbers.length / nonPlaceholderCount : 0;
    const dateRatio = nonNullCount > 0 ? dateMatches / nonNullCount : 0;
    const cleanDateRatio =
      nonPlaceholderCount > 0 ? dateMatches / nonPlaceholderCount : 0;
    const uniquenessRatio = nonNullCount > 0 ? uniqueCount / nonNullCount : 0;

    // Intelligent type inference
    let detectedType: ProfiledColumnType = 'categorical';
    let isPotentialIdentifier = false;
    let hasMixedTypes = false;
    let mixedTypeNote: string | undefined;

    if (nonNullCount === 0) {
      detectedType = 'empty';
      emptyColumnsCount += 1;
      constantOrEmptyCols.push(col.name);
    } else if (isBooleanSet(distinctLower)) {
      detectedType = 'boolean';
      booleanColumnsCount += 1;
    } else if (dateRatio >= 0.85 || (dateMatches >= 2 && cleanDateRatio >= 0.85)) {
      detectedType = 'datetime';
      datetimeColumnsCount += 1;
      datetimeCols.push(col.name);
      if (dateRatio < 1) {
        hasMixedTypes = true;
        mixedTypeNote = `${nonNullCount - dateMatches} non-date values found alongside dates (${sampleMixedTokens.join(', ')})`;
      }
    } else {
      const headerMatchesId =
        IDENTIFIER_HEADER_HINT.test(col.name.trim()) ||
        IDENTIFIER_HEADER_SUFFIX_OR_WORD.test(col.name.trim());
      const allIntegers =
        parsedNumbers.length === nonNullCount &&
        parsedNumbers.every((n) => Number.isInteger(n));

      const looksQuantitativeMetric =
        /(?:^|_)(age|tenure|months|years|days|score|rating|price|cost|revenue|sales|amount|salary|income|weight|height|bmi|temperature|temp|count|qty|quantity|duration)(?:$|_)/i.test(
          col.name.trim(),
        );

      const looksLikeId =
        (headerMatchesId && uniquenessRatio >= 0.8 && nonNullCount >= 3) ||
        (uniquenessRatio === 1 &&
          nonNullCount >= 10 &&
          ((!looksQuantitativeMetric && isMonotonicIntegerSequence(parsedNumbers)) ||
            looksLikeStructuredCode(rawValues) ||
            (allIntegers && headerMatchesId)));

      if (looksLikeId) {
        detectedType = 'identifier';
        isPotentialIdentifier = true;
        identifierColumnsCount += 1;
        identifierCols.push(col.name);
      } else if (numericRatio >= 0.8 || (parsedNumbers.length >= 2 && cleanNumericRatio >= 0.85)) {
        detectedType = 'numerical';
        numericalColumnsCount += 1;
        if (numericRatio < 1) {
          hasMixedTypes = true;
          mixedTypeNote = `${nonNullCount - parsedNumbers.length} non-numeric entries (${sampleMixedTokens.join(', ')}) found in a mostly numerical column`;
        }
      } else {
        detectedType = 'categorical';
        categoricalColumnsCount += 1;
        if (parsedNumbers.length > 0 && textOnlyCount > 0) {
          const minorityRatio =
            Math.min(parsedNumbers.length, textOnlyCount) / nonNullCount;
          if (minorityRatio >= 0.1) {
            hasMixedTypes = true;
            mixedTypeNote = `Mix of ${parsedNumbers.length} numeric and ${textOnlyCount} text values`;
          }
        }
      }
    }

    if (isConstant) {
      constantOrEmptyCols.push(col.name);
    }

    // Analytical relevance explanation
    let analyticalRelevance = '';
    switch (detectedType) {
      case 'empty':
        analyticalRelevance = 'No populated values; exclude from analysis';
        break;
      case 'identifier':
        analyticalRelevance = 'Likely record identifier; keep for joins, exclude from predictive features';
        break;
      case 'datetime':
        analyticalRelevance = 'Temporal dimension suitable for time-series indexing and calendar feature extraction';
        break;
      case 'boolean':
        analyticalRelevance = 'Binary indicator suitable as a target label or encoded feature';
        break;
      case 'numerical':
        analyticalRelevance = isConstant
          ? 'Constant numeric value (zero variance)'
          : uniqueCount <= 10
            ? 'Discrete quantitative feature with few distinct levels'
            : 'Continuous quantitative variable for regression, clustering, and correlation';
        break;
      case 'categorical':
        if (isConstant) {
          analyticalRelevance = 'Constant single category (zero variance)';
        } else if (uniqueCount > 20 && uniquenessRatio > 0.3) {
          analyticalRelevance = 'High-cardinality text/categorical feature; requires aggregation or specialized encoding';
        } else {
          analyticalRelevance = `Grouping factor with ${uniqueCount} distinct ${uniqueCount === 1 ? 'level' : 'levels'}`;
        }
        break;
    }

    profiledColumns.push({
      key: col.key,
      name: col.name,
      originalHeader: col.originalHeader,
      detectedType,
      missingCount,
      missingPercentage,
      nonNullCount,
      uniqueCount,
      sampleValues: Array.from(distinctValues).slice(0, 5),
      analyticalRelevance,
      isConstant,
      isPotentialIdentifier,
      hasMixedTypes,
      mixedTypeNote,
    });

    // Quality tracking per column
    if (missingCount > 0 && detectedType !== 'empty') {
      if (missingPercentage >= 50) {
        highMissingDropCandidates.push(col.name);
      } else {
        missingColumnsNeedingPrep.push(col.name);
      }
      qualityIssues.push({
        id: `qi_missing_${col.key}`,
        category: 'missing_values',
        severity: missingPercentage >= 30 ? 'critical' : missingPercentage >= 5 ? 'warning' : 'info',
        title: `Missing values in ${col.name}`,
        description: `${missingCount.toLocaleString()} of ${totalRows.toLocaleString()} rows (${missingPercentage.toFixed(1)}%) are blank.`,
        affectedColumns: [col.name],
        affectedCount: missingCount,
      });
    }

    if (detectedType === 'empty') {
      qualityIssues.push({
        id: `qi_empty_${col.key}`,
        category: 'empty_column',
        severity: 'critical',
        title: `Empty column: ${col.name}`,
        description: 'All cells in this column are empty and carry zero analytical signal.',
        affectedColumns: [col.name],
        affectedCount: totalRows,
      });
    } else if (isConstant) {
      qualityIssues.push({
        id: `qi_const_${col.key}`,
        category: 'constant_column',
        severity: 'warning',
        title: `Constant column: ${col.name}`,
        description: `Every populated row holds the same value ("${rawValues[0]}"). Zero variance columns do not aid modeling.`,
        affectedColumns: [col.name],
        affectedCount: nonNullCount,
      });
    }

    if (hasMixedTypes && mixedTypeNote) {
      qualityIssues.push({
        id: `qi_mixed_${col.key}`,
        category: 'mixed_types',
        severity: 'warning',
        title: `Mixed data types in ${col.name}`,
        description: mixedTypeNote,
        affectedColumns: [col.name],
        affectedCount: nonNullCount,
      });
    }

    if (placeholderMatches.length > 0 && detectedType !== 'boolean') {
      qualityIssues.push({
        id: `qi_placeholder_${col.key}`,
        category: 'inconsistent_values',
        severity: 'warning',
        title: `Placeholder text tokens in ${col.name}`,
        description: `Contains explicit placeholder strings (${placeholderMatches.join(', ')}) that may represent missing data.`,
        affectedColumns: [col.name],
        affectedCount: placeholderMatches.length,
      });
    }

    // Numerical Statistics
    if (detectedType === 'numerical' && parsedNumbers.length > 0) {
      const sorted = [...parsedNumbers].sort((a, b) => a - b);
      const count = sorted.length;
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      const mean = sum / count;
      const median = percentile(sorted, 0.5);
      const min = sorted[0];
      const max = sorted[count - 1];
      const q1 = percentile(sorted, 0.25);
      const q3 = percentile(sorted, 0.75);
      const iqr = q3 - q1;

      let sumSq = 0;
      for (let i = 0; i < count; i += 1) {
        const diff = sorted[i] - mean;
        sumSq += diff * diff;
      }
      const stdDev = count > 1 ? Math.sqrt(sumSq / (count - 1)) : 0;

      // Outlier detection: Tukey 1.5*IQR fence (fallback to 3-sigma if IQR is 0)
      let lowerFence = q1 - 1.5 * iqr;
      let upperFence = q3 + 1.5 * iqr;
      if (iqr === 0 && stdDev > 0) {
        lowerFence = mean - 3 * stdDev;
        upperFence = mean + 3 * stdDev;
      }

      const outliers: number[] = [];
      if (iqr > 0 || stdDev > 0) {
        for (let i = 0; i < count; i += 1) {
          if (sorted[i] < lowerFence || sorted[i] > upperFence) {
            outliers.push(sorted[i]);
          }
        }
      }

      const outlierCount = outliers.length;
      const outlierPercentage = (outlierCount / count) * 100;
      const pearsonSkew = stdDev > 0 ? (3 * (mean - median)) / stdDev : 0;
      const isSkewed = Math.abs(pearsonSkew) > 0.5;

      if (!isConstant) {
        if (isSkewed) skewedNumericCols.push(col.name);
        else normalNumericCols.push(col.name);
      }

      if (outlierCount > 0) {
        outlierNumericCols.push(col.name);
        qualityIssues.push({
          id: `qi_outliers_${col.key}`,
          category: 'outliers',
          severity: outlierPercentage > 5 ? 'warning' : 'info',
          title: `Potential outliers in ${col.name}`,
          description: `${outlierCount.toLocaleString()} values (${outlierPercentage.toFixed(1)}%) fall outside [${formatStatNumber(lowerFence)}, ${formatStatNumber(upperFence)}].`,
          affectedColumns: [col.name],
          affectedCount: outlierCount,
        });
      }

      if (min < 0 && NON_NEGATIVE_HEADER_HINT.test(col.name)) {
        const negCount = sorted.filter((n) => n < 0).length;
        qualityIssues.push({
          id: `qi_negative_${col.key}`,
          category: 'inconsistent_values',
          severity: 'warning',
          title: `Negative values in ${col.name}`,
          description: `${negCount.toLocaleString()} negative entries detected (minimum ${formatStatNumber(min)}) in a column expected to be non-negative.`,
          affectedColumns: [col.name],
          affectedCount: negCount,
        });
      }

      numericalAnalysis.push({
        columnKey: col.key,
        columnName: col.name,
        count,
        mean,
        median,
        min,
        max,
        stdDev,
        q1,
        q3,
        iqr,
        outlierCount,
        outlierPercentage,
        lowerFence,
        upperFence,
        sampleOutliers: outliers.slice(0, 5),
        isSkewed,
        histogram: buildHistogram(sorted),
      });
    }

    // Categorical & Boolean Statistics
    if (
      (detectedType === 'categorical' || detectedType === 'boolean') &&
      nonNullCount > 0
    ) {
      const freqMap = new Map<string, number>();
      for (let i = 0; i < rawValues.length; i += 1) {
        const val = rawValues[i];
        freqMap.set(val, (freqMap.get(val) ?? 0) + 1);
      }

      const sortedEntries = Array.from(freqMap.entries()).sort(
        (a, b) => b[1] - a[1],
      );
      const [mostFrequentCategory, mostFrequentCount] = sortedEntries[0];
      const mostFrequentPercentage = (mostFrequentCount / nonNullCount) * 100;

      const topEntries = sortedEntries.slice(0, 8).map(([value, count]) => ({
        value,
        count,
        percentage: (count / nonNullCount) * 100,
      }));

      if (sortedEntries.length > 8) {
        const otherCount = sortedEntries
          .slice(8)
          .reduce((acc, [, cnt]) => acc + cnt, 0);
        topEntries.push({
          value: `Other (${sortedEntries.length - 8} categories)`,
          count: otherCount,
          percentage: (otherCount / nonNullCount) * 100,
        });
      }

      const highCardinalityWarning =
        detectedType === 'categorical' &&
        ((uniqueCount > 20 && uniquenessRatio > 0.3) || uniqueCount > 50);

      if (highCardinalityWarning) {
        highCardCategoricalCols.push(col.name);
      } else if (detectedType === 'categorical' && !isConstant) {
        lowCardCategoricalCols.push(col.name);
      }

      // Case / formatting inconsistency check in categorical strings
      if (detectedType === 'categorical' && normalizedLowerSet.size < uniqueCount) {
        inconsistentCategoricalCols.push(col.name);
        qualityIssues.push({
          id: `qi_case_${col.key}`,
          category: 'inconsistent_values',
          severity: 'info',
          title: `Case variations in ${col.name}`,
          description: `${uniqueCount - normalizedLowerSet.size} duplicate category labels differ only by letter casing (e.g. "North" vs "north").`,
          affectedColumns: [col.name],
          affectedCount: uniqueCount - normalizedLowerSet.size,
        });
      }

      categoricalAnalysis.push({
        columnKey: col.key,
        columnName: col.name,
        nonNullCount,
        uniqueCount,
        mostFrequentCategory,
        mostFrequentCount,
        mostFrequentPercentage,
        distribution: topEntries,
        highCardinalityWarning,
        highCardinalityReason: highCardinalityWarning
          ? `${uniqueCount.toLocaleString()} unique categories across ${nonNullCount.toLocaleString()} rows (${(uniquenessRatio * 100).toFixed(0)}% unique).`
          : undefined,
      });
    }
  }

  // Dataset-level quality checks
  if (duplicateRows > 0) {
    qualityIssues.unshift({
      id: 'qi_duplicate_rows',
      category: 'duplicate_rows',
      severity: duplicateRows / Math.max(1, totalRows) > 0.05 ? 'critical' : 'warning',
      title: 'Duplicate records detected',
      description: `${duplicateRows.toLocaleString()} exact duplicate ${duplicateRows === 1 ? 'row' : 'rows'} (${((duplicateRows / Math.max(1, totalRows)) * 100).toFixed(1)}%) found across all columns.`,
      affectedColumns: ['All columns'],
      affectedCount: duplicateRows,
    });
  }

  if (identifierCols.length > 0) {
    qualityIssues.push({
      id: 'qi_identifiers',
      category: 'suspicious_identifier',
      severity: 'info',
      title: 'Identifier columns detected',
      description: `${identifierCols.join(', ')} appear to be unique record identifiers. Exclude identifier fields from model training to prevent leakage.`,
      affectedColumns: identifierCols,
      affectedCount: identifierCols.length,
    });
  }

  // Build grounded Preprocessing Recommendations
  if (duplicateRows > 0) {
    preprocessingRecommendations.push({
      id: 'prep_deduplicate',
      actionType: 'deduplication',
      title: 'Remove exact duplicate rows',
      targetColumns: ['All columns'],
      suggestedTechnique: 'Drop identical row records while keeping the first occurrence',
      rationale: `${duplicateRows.toLocaleString()} duplicate rows can bias summary statistics, inflate validation metrics, and cause train/test leakage.`,
    });
  }

  if (highMissingDropCandidates.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_drop_sparse',
      actionType: 'feature_selection',
      title: 'Evaluate high-missingness columns for removal',
      targetColumns: highMissingDropCandidates,
      suggestedTechnique: 'Drop columns exceeding 50% missingness unless domain-critical',
      rationale: 'Imputing more than half of a column introduces heavy synthetic distortion and weakens statistical reliability.',
    });
  }

  if (missingColumnsNeedingPrep.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_imputation',
      actionType: 'imputation',
      title: 'Impute missing values',
      targetColumns: missingColumnsNeedingPrep,
      suggestedTechnique:
        'Use median imputation for skewed numerical fields, mean for symmetric fields, and mode or "Unknown" for categoricals',
      rationale: `${missingColumnsNeedingPrep.length} ${missingColumnsNeedingPrep.length === 1 ? 'column contains' : 'columns contain'} missing entries that most statistical and ML algorithms cannot ingest directly.`,
    });
  }

  if (constantOrEmptyCols.length > 0 || identifierCols.length > 0) {
    const excludeTargets = Array.from(new Set([...constantOrEmptyCols, ...identifierCols]));
    preprocessingRecommendations.push({
      id: 'prep_feature_selection',
      actionType: 'feature_selection',
      title: 'Exclude non-predictive identifier and zero-variance columns',
      targetColumns: excludeTargets,
      suggestedTechnique: 'Remove ID keys, empty fields, and constant columns from modeling inputs',
      rationale: 'Identifiers cause overfitting and data leakage, while empty or constant columns contribute zero variance.',
    });
  }

  if (outlierNumericCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_outliers',
      actionType: 'outlier_treatment',
      title: 'Review and treat statistical outliers',
      targetColumns: outlierNumericCols,
      suggestedTechnique: 'Inspect extreme values for entry errors; apply IQR winsorisation or robust scaling where appropriate',
      rationale: 'Extreme values outside 1.5 × IQR distort means, standard deviations, and linear or distance-based models.',
    });
  }

  if (skewedNumericCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_scaling_robust',
      actionType: 'normalisation',
      title: 'Apply log transformation or robust scaling to skewed features',
      targetColumns: skewedNumericCols,
      suggestedTechnique: 'Log1p transform or RobustScaler (median/IQR scaling)',
      rationale: 'These numerical columns exhibit asymmetric skew; normalising reduces the pull of long tails on model weights.',
    });
  }

  if (normalNumericCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_standardisation',
      actionType: 'standardisation',
      title: 'Standardise numerical feature scales',
      targetColumns: normalNumericCols,
      suggestedTechnique: 'Z-score standardisation (zero mean, unit variance) or Min-Max scaling',
      rationale: 'Aligned numeric scales improve convergence for gradient-based models and prevent large-magnitude columns from dominating distance metrics.',
    });
  }

  if (lowCardCategoricalCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_onehot',
      actionType: 'encoding',
      title: 'Encode low-cardinality categorical columns',
      targetColumns: lowCardCategoricalCols,
      suggestedTechnique: 'One-hot encoding (dummy variables)',
      rationale: 'These categorical features have manageable distinct levels and can be safely expanded into binary indicator columns without ordinal assumptions.',
    });
  }

  if (highCardCategoricalCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_high_card_encoding',
      actionType: 'encoding',
      title: 'Consolidate or target-encode high-cardinality categories',
      targetColumns: highCardCategoricalCols,
      suggestedTechnique: 'Frequency encoding, rare-category grouping, or out-of-fold target encoding',
      rationale: 'One-hot encoding columns with dozens of distinct labels creates sparse, high-dimensional matrices prone to overfitting.',
    });
  }

  if (inconsistentCategoricalCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_text_norm',
      actionType: 'encoding',
      title: 'Standardise category casing',
      targetColumns: inconsistentCategoricalCols,
      suggestedTechnique: 'Normalise letter casing and whitespace before grouping or encoding',
      rationale: 'Inconsistent casing splits identical real-world categories into separate groups during aggregation.',
    });
  }

  if (datetimeCols.length > 0) {
    preprocessingRecommendations.push({
      id: 'prep_datetime',
      actionType: 'date_transformation',
      title: 'Extract structured features from date/time columns',
      targetColumns: datetimeCols,
      suggestedTechnique: 'Derive year, month, day-of-week, quarter, or elapsed duration features',
      rationale: 'Raw timestamp strings cannot be consumed directly by tabular models; decomposed calendar components capture seasonality and trend.',
    });
  }

  const totalCells = totalRows * totalColumns;
  const overallCompletenessPercentage =
    totalCells > 0 ? ((totalCells - totalMissingCells) / totalCells) * 100 : 100;

  return {
    datasetId: dataset.id,
    fileName: dataset.fileName,
    selectedWorksheet: dataset.selectedWorksheet,
    generatedAt: new Date().toISOString(),
    overview: {
      totalRows,
      totalColumns,
      numericalColumns: numericalColumnsCount,
      categoricalColumns: categoricalColumnsCount,
      datetimeColumns: datetimeColumnsCount,
      booleanColumns: booleanColumnsCount,
      identifierColumns: identifierColumnsCount,
      emptyColumns: emptyColumnsCount,
      duplicateRows,
      duplicateRowPercentage:
        totalRows > 0 ? (duplicateRows / totalRows) * 100 : 0,
      totalMissingCells,
      overallCompletenessPercentage,
    },
    columns: profiledColumns,
    numericalAnalysis,
    categoricalAnalysis,
    qualityIssues,
    preprocessingRecommendations,
  };
}
