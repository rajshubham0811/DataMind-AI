import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  ColumnInferredType,
  ColumnSchemaSummary,
  DatasetFormat,
  DatasetProcessingDiagnostics,
  DatasetRecord,
  UploadProgressState,
} from '../types/analytics';

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const SUPPORTED_EXTENSIONS: DatasetFormat[] = ['csv', 'xlsx', 'xls'];
const PREVIEW_ROW_LIMIT = 20;
const TYPE_INFERENCE_SAMPLE_LIMIT = 1000;

export interface FileValidationResult {
  valid: boolean;
  format?: DatasetFormat;
  error?: string;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateDatasetFile(file: {
  name: string;
  size: number;
}): FileValidationResult {
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (!extension || !SUPPORTED_EXTENSIONS.includes(extension as DatasetFormat)) {
    return {
      valid: false,
      error: `Unsupported file format "${extension ?? 'unknown'}". Please upload a .csv, .xlsx, or .xls file.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'The selected file is empty (0 bytes). Choose a file containing tabular data.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the 50 MB upload limit.`,
    };
  }

  return {
    valid: true,
    format: extension as DatasetFormat,
  };
}

function inferColumnType(sampleValues: string[]): ColumnInferredType {
  if (sampleValues.length === 0) return 'unknown';

  const booleanSet = new Set(['true', 'false', 'yes', 'no']);
  if (sampleValues.every((v) => booleanSet.has(v.toLowerCase()))) {
    return 'boolean';
  }

  const numericPattern = /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;
  if (
    sampleValues.every((v) => {
      const cleaned = v.replace(/[$,\s]/g, '');
      return cleaned.length > 0 && !Number.isNaN(Number(cleaned)) && numericPattern.test(v.replace(/^\$/, ''));
    })
  ) {
    return 'numeric';
  }

  const datePattern = /^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[T\s].*)?$|^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/;
  if (sampleValues.every((v) => datePattern.test(v) && !Number.isNaN(Date.parse(v)))) {
    return 'datetime';
  }

  return 'categorical';
}

function normalizeCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export interface NormalizedTableResult {
  columns: ColumnSchemaSummary[];
  rows: Record<string, string>[];
  previewRows: Record<string, string>[];
  diagnostics: DatasetProcessingDiagnostics;
}

export function buildTabularDatasetFromMatrix(
  rawMatrix: unknown[][],
  options: { allowEmptyDataRows?: boolean } = {},
): NormalizedTableResult {
  // Filter completely blank rows while counting them transparently
  let emptyRowsSkipped = 0;
  const nonEmptyRows: string[][] = [];

  for (let i = 0; i < rawMatrix.length; i += 1) {
    const rawRow = Array.isArray(rawMatrix[i]) ? rawMatrix[i] : [];
    const normalizedRow = rawRow.map(normalizeCell);
    const hasValue = normalizedRow.some((cell) => cell.length > 0);
    if (!hasValue) {
      emptyRowsSkipped += 1;
    } else {
      nonEmptyRows.push(normalizedRow);
    }
  }

  if (nonEmptyRows.length === 0) {
    if (options.allowEmptyDataRows) {
      return {
        columns: [],
        rows: [],
        previewRows: [],
        diagnostics: {
          emptyRowsSkipped,
          missingHeadersGenerated: 0,
          duplicateHeadersRenamed: 0,
          raggedRowsExtended: 0,
        },
      };
    }
    throw new Error('The file contains no readable rows or column headers.');
  }

  const rawHeaderRow = nonEmptyRows[0];
  const dataRowsRaw = nonEmptyRows.slice(1);

  // Determine widest row so ragged rows never silently lose trailing columns
  let maxColumnCount = rawHeaderRow.length;
  let raggedRowsExtended = 0;
  for (let i = 0; i < dataRowsRaw.length; i += 1) {
    if (dataRowsRaw[i].length > maxColumnCount) {
      maxColumnCount = dataRowsRaw[i].length;
      raggedRowsExtended += 1;
    }
  }

  let missingHeadersGenerated = 0;
  let duplicateHeadersRenamed = 0;
  const seenCounts = new Map<string, number>();

  const headerDescriptors: { key: string; name: string; originalHeader: string }[] = [];

  for (let colIdx = 0; colIdx < maxColumnCount; colIdx += 1) {
    const rawCell = rawHeaderRow[colIdx] ?? '';
    const originalHeader = rawCell.trim();
    let baseName = originalHeader;

    if (baseName.length === 0) {
      baseName = `Column_${colIdx + 1}`;
      missingHeadersGenerated += 1;
    }

    const currentCount = seenCounts.get(baseName) ?? 0;
    seenCounts.set(baseName, currentCount + 1);

    let uniqueName = baseName;
    if (currentCount > 0) {
      uniqueName = `${baseName} (${currentCount + 1})`;
      // Guard against collision with an existing column literally named "Foo (2)"
      while (seenCounts.has(uniqueName)) {
        const nextSuffix = (seenCounts.get(baseName) ?? currentCount) + 1;
        seenCounts.set(baseName, nextSuffix);
        uniqueName = `${baseName} (${nextSuffix})`;
      }
      seenCounts.set(uniqueName, 1);
      duplicateHeadersRenamed += 1;
    }

    headerDescriptors.push({
      key: uniqueName,
      name: uniqueName,
      originalHeader: originalHeader || baseName,
    });
  }

  const nonNullCounts = new Array<number>(maxColumnCount).fill(0);
  const sampleBuckets: string[][] = Array.from({ length: maxColumnCount }, () => []);
  const rows: Record<string, string>[] = new Array(dataRowsRaw.length);

  for (let r = 0; r < dataRowsRaw.length; r += 1) {
    const rawRow = dataRowsRaw[r];
    const rowObject: Record<string, string> = {};

    for (let c = 0; c < maxColumnCount; c += 1) {
      const value = rawRow[c] ?? '';
      const key = headerDescriptors[c].key;
      Object.defineProperty(rowObject, key, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });

      if (value.length > 0) {
        nonNullCounts[c] += 1;
        if (sampleBuckets[c].length < TYPE_INFERENCE_SAMPLE_LIMIT) {
          sampleBuckets[c].push(value);
        }
      }
    }

    rows[r] = rowObject;
  }

  const totalDataRows = rows.length;
  const columns: ColumnSchemaSummary[] = headerDescriptors.map((desc, idx) => ({
    key: desc.key,
    name: desc.name,
    originalHeader: desc.originalHeader,
    inferredType: inferColumnType(sampleBuckets[idx]),
    nonNullCount: nonNullCounts[idx],
    missingCount: totalDataRows - nonNullCounts[idx],
    sampleValues: sampleBuckets[idx].slice(0, 3),
  }));

  return {
    columns,
    rows,
    previewRows: rows.slice(0, PREVIEW_ROW_LIMIT),
    diagnostics: {
      emptyRowsSkipped,
      missingHeadersGenerated,
      duplicateHeadersRenamed,
      raggedRowsExtended,
    },
  };
}

export function parseCsvTextToDataset(
  csvText: string,
  meta: { id: string; fileName: string; fileSizeBytes: number; uploadedAt: string },
): DatasetRecord {
  if (csvText.includes('\u0000')) {
    throw new Error(
      'The selected .csv file appears to contain binary data rather than readable text.',
    );
  }

  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: false,
    dynamicTyping: false,
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(
      `CSV parsing failed: ${parsed.errors[0]?.message ?? 'Malformed CSV syntax.'}`,
    );
  }

  const normalized = buildTabularDatasetFromMatrix(parsed.data);

  return {
    id: meta.id,
    fileName: meta.fileName,
    fileSizeBytes: meta.fileSizeBytes,
    format: 'csv',
    uploadedAt: meta.uploadedAt,
    worksheetNames: [],
    selectedWorksheet: null,
    rowCount: normalized.rows.length,
    columnCount: normalized.columns.length,
    columns: normalized.columns,
    rows: normalized.rows,
    previewRows: normalized.previewRows,
    diagnostics: normalized.diagnostics,
  };
}

export function extractExcelWorksheetToDataset(
  workbook: XLSX.WorkBook,
  worksheetName: string,
  meta: {
    id: string;
    fileName: string;
    fileSizeBytes: number;
    format: 'xlsx' | 'xls';
    uploadedAt: string;
  },
): DatasetRecord {
  const sheet = workbook.Sheets[worksheetName];
  if (!sheet) {
    throw new Error(`Worksheet "${worksheetName}" could not be found in the workbook.`);
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: true,
  });

  const normalized = buildTabularDatasetFromMatrix(matrix, {
    allowEmptyDataRows: workbook.SheetNames.length > 1,
  });

  return {
    id: meta.id,
    fileName: meta.fileName,
    fileSizeBytes: meta.fileSizeBytes,
    format: meta.format,
    uploadedAt: meta.uploadedAt,
    worksheetNames: [...workbook.SheetNames],
    selectedWorksheet: worksheetName,
    rowCount: normalized.rows.length,
    columnCount: normalized.columns.length,
    columns: normalized.columns,
    rows: normalized.rows,
    previewRows: normalized.previewRows,
    diagnostics: normalized.diagnostics,
    rawWorkbook: workbook,
  };
}

export function parseExcelBufferToDataset(
  buffer: ArrayBuffer,
  meta: {
    id: string;
    fileName: string;
    fileSizeBytes: number;
    format: 'xlsx' | 'xls';
    uploadedAt: string;
  },
  preferredWorksheet?: string,
): DatasetRecord {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4) {
    throw new Error(
      'The uploaded Excel file is too small or incomplete to be a valid workbook.',
    );
  }

  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // PK (.xlsx)
  const isOle2 =
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0; // OLE2 (.xls)
  const isBiffStream = bytes[0] === 0x09 && (bytes[1] === 0x08 || bytes[1] === 0x04 || bytes[1] === 0x02 || bytes[1] === 0x00);
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.slice(0, 64))
    .trimStart();
  const isSpreadsheetXml = headText.startsWith('<?xml') || headText.startsWith('<Workbook');

  if (meta.format === 'xlsx' && !isZip) {
    throw new Error(
      'Invalid or corrupted .xlsx file. The file header does not match a valid Excel OpenXML workbook.',
    );
  }

  if (meta.format === 'xls' && !isOle2 && !isBiffStream && !isSpreadsheetXml) {
    throw new Error(
      'Invalid or corrupted .xls file. The file does not match a recognized Excel workbook format.',
    );
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error(
      'Unable to read this Excel workbook. The file may be corrupted, password-protected, or not a valid .xlsx/.xls archive.',
    );
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded Excel file does not contain any worksheets.');
  }

  let targetSheet =
    preferredWorksheet && workbook.SheetNames.includes(preferredWorksheet)
      ? preferredWorksheet
      : workbook.SheetNames[0];

  // If the first sheet is empty and others exist, pick the first populated sheet automatically
  if (!preferredWorksheet && workbook.SheetNames.length > 1) {
    for (const candidate of workbook.SheetNames) {
      const candidateSheet = workbook.Sheets[candidate];
      const candidateMatrix = XLSX.utils.sheet_to_json<unknown[]>(candidateSheet, {
        header: 1,
        raw: false,
        defval: '',
      });
      const hasContent = candidateMatrix.some(
        (row) => Array.isArray(row) && row.some((cell) => normalizeCell(cell).length > 0),
      );
      if (hasContent) {
        targetSheet = candidate;
        break;
      }
    }
  }

  const record = extractExcelWorksheetToDataset(workbook, targetSheet, meta);
  if (record.columns.length === 0 && workbook.SheetNames.length === 1) {
    throw new Error('The Excel worksheet contains no readable rows or column headers.');
  }

  return record;
}

function readFileWithProgress(
  file: File,
  mode: 'text' | 'arrayBuffer',
  onProgress?: (percent: number) => void,
): Promise<string | ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const ratio = Math.min(1, event.loaded / event.total);
        onProgress(Math.round(15 + ratio * 45));
      }
    };

    reader.onerror = () => {
      reject(new Error('Failed to read the file from disk. Please try selecting it again.'));
    };

    reader.onload = () => {
      if (reader.result === null) {
        reject(new Error('File reading returned empty content.'));
        return;
      }
      resolve(reader.result);
    };

    if (mode === 'text') {
      reader.readAsText(file, 'utf-8');
    } else {
      reader.readAsArrayBuffer(file);
    }
  });
}

export async function processUploadedDataset(
  file: File,
  onProgress?: (progress: UploadProgressState) => void,
): Promise<DatasetRecord> {
  onProgress?.({ percent: 10, stage: 'Validating file format and size' });

  const validation = validateDatasetFile(file);
  if (!validation.valid || !validation.format) {
    throw new Error(validation.error ?? 'Invalid dataset file.');
  }

  const id = `ds_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const uploadedAt = new Date().toISOString();

  onProgress?.({ percent: 20, stage: 'Reading file contents' });

  if (validation.format === 'csv') {
    const rawText = (await readFileWithProgress(file, 'text', (pct) =>
      onProgress?.({ percent: pct, stage: 'Reading CSV stream' }),
    )) as string;

    onProgress?.({ percent: 75, stage: 'Parsing CSV rows and headers' });
    const record = parseCsvTextToDataset(rawText, {
      id,
      fileName: file.name,
      fileSizeBytes: file.size,
      uploadedAt,
    });

    onProgress?.({ percent: 100, stage: 'Dataset ready' });
    return record;
  }

  const buffer = (await readFileWithProgress(file, 'arrayBuffer', (pct) =>
    onProgress?.({ percent: pct, stage: 'Reading Excel workbook' }),
  )) as ArrayBuffer;

  onProgress?.({ percent: 75, stage: 'Extracting Excel worksheets' });
  const record = parseExcelBufferToDataset(buffer, {
    id,
    fileName: file.name,
    fileSizeBytes: file.size,
    format: validation.format,
    uploadedAt,
  });

  onProgress?.({ percent: 100, stage: 'Dataset ready' });
  return record;
}

export function switchDatasetWorksheet(
  dataset: DatasetRecord,
  worksheetName: string,
): DatasetRecord {
  if (dataset.format === 'csv' || !dataset.rawWorkbook) {
    return dataset;
  }

  return extractExcelWorksheetToDataset(
    dataset.rawWorkbook as XLSX.WorkBook,
    worksheetName,
    {
      id: dataset.id,
      fileName: dataset.fileName,
      fileSizeBytes: dataset.fileSizeBytes,
      format: dataset.format,
      uploadedAt: dataset.uploadedAt,
    },
  );
}
