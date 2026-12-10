import type {
  CorrelationPair,
  DatasetEmpiricalStatistics,
  DatasetProfile,
  DatasetRecord,
  GroupComparisonSummary,
  TimeTrendPoint,
  TimeTrendSummary,
} from '../types/analytics';

const NUMERIC_PATTERN =
  /^[+-]?(?:\$|\u20AC|\u00A3)?\s*(?:\d+(?:,\d{3})*|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?%?$/;

function parseNumericCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || !NUMERIC_PATTERN.test(trimmed)) return null;
  const cleaned = trimmed.replace(/[$,\s%\u20AC\u00A3]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function classifyCorrelationStrength(r: number): CorrelationPair['strength'] {
  const absR = Math.abs(r);
  if (absR >= 0.7) return 'Strong';
  if (absR >= 0.4) return 'Moderate';
  if (absR >= 0.2) return 'Weak';
  return 'Negligible';
}

function computePairwiseStats(
  xs: (number | null)[],
  ys: (number | null)[],
): { r: number | null; cov: number | null; n: number } {
  const pairedX: number[] = [];
  const pairedY: number[] = [];

  for (let i = 0; i < xs.length; i += 1) {
    const x = xs[i];
    const y = ys[i];
    if (x !== null && y !== null) {
      pairedX.push(x);
      pairedY.push(y);
    }
  }

  const n = pairedX.length;
  if (n < 3) return { r: null, cov: null, n };

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += pairedX[i];
    sumY += pairedY[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = pairedX[i] - meanX;
    const dy = pairedY[i] - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  const cov = sxy / (n - 1);
  const denom = Math.sqrt(sxx * syy);
  if (denom === 0) {
    return { r: null, cov: 0, n };
  }

  const r = Math.max(-1, Math.min(1, sxy / denom));
  return { r, cov, n };
}

function formatDateBucket(ms: number, spanDays: number): { key: string; label: string } {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');

  if (spanDays > 180) {
    return { key: `${year}-${month}`, label: `${year}-${month}` };
  }
  return { key: `${year}-${month}-${day}`, label: `${year}-${month}-${day}` };
}

export function computeEmpiricalStatistics(
  dataset: DatasetRecord,
  profile: DatasetProfile,
): DatasetEmpiricalStatistics {
  const { rows } = dataset;

  // Select up to 8 non-constant, non-identifier numerical columns for correlation & covariance matrix
  const numericCols = profile.columns
    .filter(
      (c) =>
        c.detectedType === 'numerical' &&
        !c.isConstant &&
        !c.isPotentialIdentifier,
    )
    .slice(0, 8);

  const parsedSeriesByKey = new Map<string, (number | null)[]>();
  for (const col of numericCols) {
    parsedSeriesByKey.set(
      col.key,
      rows.map((row) => parseNumericCell(row[col.key])),
    );
  }

  const matrixColumns = numericCols.map((c) => ({ key: c.key, name: c.name }));
  const m = matrixColumns.length;
  const correlationMatrix: (number | null)[][] = Array.from({ length: m }, () =>
    new Array<number | null>(m).fill(null),
  );
  const covarianceMatrix: (number | null)[][] = Array.from({ length: m }, () =>
    new Array<number | null>(m).fill(null),
  );
  const pairs: CorrelationPair[] = [];

  for (let i = 0; i < m; i += 1) {
    const colA = matrixColumns[i];
    const seriesA = parsedSeriesByKey.get(colA.key)!;
    correlationMatrix[i][i] = 1;

    // Self-variance on diagonal
    const validA = seriesA.filter((v): v is number => v !== null);
    if (validA.length > 1) {
      const meanA = validA.reduce((s, v) => s + v, 0) / validA.length;
      const varianceA =
        validA.reduce((s, v) => s + (v - meanA) * (v - meanA), 0) /
        (validA.length - 1);
      covarianceMatrix[i][i] = varianceA;
    }

    for (let j = i + 1; j < m; j += 1) {
      const colB = matrixColumns[j];
      const seriesB = parsedSeriesByKey.get(colB.key)!;
      const { r, cov, n } = computePairwiseStats(seriesA, seriesB);

      correlationMatrix[i][j] = r;
      correlationMatrix[j][i] = r;
      covarianceMatrix[i][j] = cov;
      covarianceMatrix[j][i] = cov;

      if (r !== null && cov !== null) {
        pairs.push({
          colAKey: colA.key,
          colA: colA.name,
          colBKey: colB.key,
          colB: colB.name,
          pearsonR: r,
          covariance: cov,
          sampleSize: n,
          strength: classifyCorrelationStrength(r),
          direction: r > 0.05 ? 'Positive' : r < -0.05 ? 'Negative' : 'None',
        });
      }
    }
  }

  const topCorrelations = pairs
    .sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR))
    .slice(0, 12);

  // Observed group comparisons: low-cardinality categorical/boolean cols (2..8 groups) x top numeric cols
  const groupingCols = profile.columns
    .filter(
      (c) =>
        (c.detectedType === 'categorical' || c.detectedType === 'boolean') &&
        !c.isConstant &&
        c.uniqueCount >= 2 &&
        c.uniqueCount <= 8,
    )
    .slice(0, 3);

  const comparisonNumericCols = numericCols.slice(0, 3);
  const groupComparisons: GroupComparisonSummary[] = [];

  for (const catCol of groupingCols) {
    for (const numCol of comparisonNumericCols) {
      const series = parsedSeriesByKey.get(numCol.key);
      if (!series) continue;

      const buckets = new Map<string, number[]>();
      for (let r = 0; r < rows.length; r += 1) {
        const label = (rows[r]?.[catCol.key] ?? '').trim();
        const val = series[r];
        if (!label || val === null) continue;
        const arr = buckets.get(label);
        if (arr) arr.push(val);
        else buckets.set(label, [val]);
      }

      if (buckets.size >= 2) {
        const groups = Array.from(buckets.entries())
          .map(([category, vals]) => ({
            category,
            count: vals.length,
            mean: vals.reduce((s, v) => s + v, 0) / vals.length,
            median: medianOf(vals),
          }))
          .sort((a, b) => b.mean - a.mean);

        groupComparisons.push({
          id: `${catCol.key}__${numCol.key}`,
          categoricalColumn: catCol.name,
          numericColumn: numCol.name,
          groups,
        });
      }
    }
  }

  // Time trends when at least 1 datetime column and 1 numerical column exist
  const dateCols = profile.columns.filter((c) => c.detectedType === 'datetime').slice(0, 2);
  const timeTrends: TimeTrendSummary[] = [];

  for (const dateCol of dateCols) {
    for (const numCol of comparisonNumericCols.slice(0, 2)) {
      const series = parsedSeriesByKey.get(numCol.key);
      if (!series) continue;

      const timestamped: { ms: number; val: number }[] = [];
      for (let r = 0; r < rows.length; r += 1) {
        const rawDate = (rows[r]?.[dateCol.key] ?? '').trim();
        const numVal = series[r];
        if (!rawDate || numVal === null) continue;
        const ms = Date.parse(rawDate);
        if (!Number.isNaN(ms)) {
          timestamped.push({ ms, val: numVal });
        }
      }

      if (timestamped.length < 3) continue;
      timestamped.sort((a, b) => a.ms - b.ms);

      const minMs = timestamped[0].ms;
      const maxMs = timestamped[timestamped.length - 1].ms;
      const spanDays = (maxMs - minMs) / (1000 * 60 * 60 * 24);

      const grouped = new Map<string, { label: string; sum: number; count: number; minMs: number }>();
      for (const pt of timestamped) {
        const { key, label } = formatDateBucket(pt.ms, spanDays);
        const existing = grouped.get(key);
        if (existing) {
          existing.sum += pt.val;
          existing.count += 1;
        } else {
          grouped.set(key, { label, sum: pt.val, count: 1, minMs: pt.ms });
        }
      }

      let points: TimeTrendPoint[] = Array.from(grouped.values())
        .sort((a, b) => a.minMs - b.minMs)
        .map((g) => ({
          label: g.label,
          value: g.sum / g.count,
          count: g.count,
        }));

      // Downsample cleanly if more than 24 buckets for readable chart spacing
      if (points.length > 24) {
        const step = (points.length - 1) / 23;
        const sampled: TimeTrendPoint[] = [];
        for (let i = 0; i < 24; i += 1) {
          sampled.push(points[Math.round(i * step)]);
        }
        points = sampled;
      }

      if (points.length < 2) continue;

      const firstVal = points[0]?.value ?? 0;
      const lastVal = points[points.length - 1]?.value ?? 0;
      const changePercent =
        firstVal !== 0 ? ((lastVal - firstVal) / Math.abs(firstVal)) * 100 : null;

      timeTrends.push({
        id: `${dateCol.key}__${numCol.key}`,
        dateColumn: dateCol.name,
        valueColumn: numCol.name,
        points,
        changePercent,
      });
    }
  }

  return {
    matrixColumns,
    correlationMatrix,
    covarianceMatrix,
    topCorrelations,
    groupComparisons,
    timeTrends,
  };
}
