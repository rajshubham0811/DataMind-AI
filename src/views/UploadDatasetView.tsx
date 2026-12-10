import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Columns3,
  FileSpreadsheet,
  Layers,
  RefreshCw,
  Rows3,
  Trash2,
} from 'lucide-react';
import { formatFileSize, processUploadedDataset } from '../services/dataProcessing';
import type {
  DatasetRecord,
  NavSectionId,
  UploadProgressState,
} from '../types/analytics';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { UploadCard } from '../components/ui/UploadCard';

interface UploadDatasetViewProps {
  datasets: DatasetRecord[];
  activeDataset: DatasetRecord | null;
  onDatasetUploaded: (dataset: DatasetRecord, replaceId?: string) => void;
  onSelectDataset: (datasetId: string) => void;
  onSelectWorksheet: (datasetId: string, worksheetName: string) => void;
  onRemoveDataset: (datasetId: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

export const UploadDatasetView: React.FC<UploadDatasetViewProps> = ({
  datasets,
  activeDataset,
  onDatasetUploaded,
  onSelectDataset,
  onSelectWorksheet,
  onRemoveDataset,
  onNavigate,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<UploadProgressState | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewLimit, setPreviewLimit] = useState<10 | 20>(10);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelected = async (file: File, replaceId?: string) => {
    setUploadError(null);
    setIsProcessing(true);
    setProgress({ percent: 5, stage: 'Starting upload' });

    try {
      const record = await processUploadedDataset(file, (state) => {
        setProgress(state);
      });
      onDatasetUploaded(record, replaceId);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while reading the file.',
      );
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const previewRows = useMemo(() => {
    if (!activeDataset) return [];
    const limit = previewLimit === 10 ? 10 : 20;
    return activeDataset.previewRows.slice(0, limit);
  }, [activeDataset, previewLimit]);

  const previewColumns: DataTableColumn<Record<string, string>>[] = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.columns.map((col) => ({
      key: col.key,
      header: col.name,
      numeric: col.inferredType === 'numeric',
      render: (row) => {
        const val = row[col.key];
        return val && val.length > 0 ? (
          val
        ) : (
          <span className="text-slate-400">—</span>
        );
      },
    }));
  }, [activeDataset]);

  const sessionColumns: DataTableColumn<DatasetRecord & Record<string, unknown>>[] = [
    {
      key: 'fileName',
      header: 'File Name',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="font-medium text-slate-900">{row.fileName}</span>
          {row.id === activeDataset?.id && (
            <span className="text-xs font-medium text-blue-700">· Active</span>
          )}
        </div>
      ),
    },
    {
      key: 'selectedWorksheet',
      header: 'Worksheet',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.selectedWorksheet ?? 'Single table (CSV)'}
        </span>
      ),
    },
    {
      key: 'fileSizeBytes',
      header: 'Size',
      numeric: true,
      sortable: true,
      render: (row) => formatFileSize(row.fileSizeBytes),
    },
    {
      key: 'rowCount',
      header: 'Rows',
      numeric: true,
      sortable: true,
      render: (row) => row.rowCount.toLocaleString(),
    },
    {
      key: 'columnCount',
      header: 'Columns',
      numeric: true,
      sortable: true,
      render: (row) => row.columnCount.toLocaleString(),
    },
    {
      key: 'id',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectDataset(row.id)}
            className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
          >
            {row.id === activeDataset?.id ? 'Selected' : 'Select'}
          </button>
          <button
            type="button"
            onClick={() => onRemoveDataset(row.id)}
            aria-label={`Remove ${row.fileName}`}
            className="text-slate-400 transition-colors hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const diagnosticNotices = useMemo(() => {
    if (!activeDataset) return [];
    const notes: string[] = [];
    const d = activeDataset.diagnostics;
    if (d.emptyRowsSkipped > 0) {
      notes.push(
        `${d.emptyRowsSkipped.toLocaleString()} completely blank ${
          d.emptyRowsSkipped === 1 ? 'row was' : 'rows were'
        } skipped.`,
      );
    }
    if (d.missingHeadersGenerated > 0) {
      notes.push(
        `${d.missingHeadersGenerated} missing column ${
          d.missingHeadersGenerated === 1 ? 'header was' : 'headers were'
        } assigned fallback names.`,
      );
    }
    if (d.duplicateHeadersRenamed > 0) {
      notes.push(
        `${d.duplicateHeadersRenamed} duplicate column ${
          d.duplicateHeadersRenamed === 1 ? 'name was' : 'names were'
        } disambiguated so all column data is retained.`,
      );
    }
    if (d.raggedRowsExtended > 0) {
      notes.push(
        `${d.raggedRowsExtended} ${
          d.raggedRowsExtended === 1 ? 'row' : 'rows'
        } contained extra trailing cells; additional columns were preserved.`,
      );
    }
    return notes;
  }, [activeDataset]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Upload Dataset
          </h1>
          <p className="text-sm text-slate-600">
            Upload a CSV or Excel workbook to extract its tabular data, select worksheets, and inspect rows for your session.
          </p>
        </div>
        {activeDataset && (
          <StatusIndicator label="Dataset loaded" tone="success" />
        )}
      </div>

      {/* Hidden input for quick replace action */}
      <input
        ref={replaceInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && activeDataset) {
            void handleFileSelected(file, activeDataset.id);
          }
          if (replaceInputRef.current) {
            replaceInputRef.current.value = '';
          }
        }}
      />

      <UploadCard
        onFileSelected={(file) => handleFileSelected(file)}
        isProcessing={isProcessing}
        progress={progress}
        error={uploadError}
        onClearError={() => setUploadError(null)}
        compact={Boolean(activeDataset)}
      />

      {activeDataset && (
        <div className="space-y-6">
          {/* Active File Summary & Replace/Remove Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                    {activeDataset.fileName}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                    {activeDataset.format.toUpperCase()} · {formatFileSize(activeDataset.fileSizeBytes)} ·{' '}
                    {activeDataset.rowCount.toLocaleString()} rows · {activeDataset.columnCount} columns
                    {activeDataset.selectedWorksheet
                      ? ` · Sheet: ${activeDataset.selectedWorksheet}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => replaceInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Replace File</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveDataset(activeDataset.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('profiling')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
                >
                  <span>Open Data Profiling</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Excel Multi-Worksheet Selector */}
            {activeDataset.worksheetNames.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <Layers className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <span>
                      Workbook Worksheets ({activeDataset.worksheetNames.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Excel worksheets">
                    {activeDataset.worksheetNames.map((sheetName) => {
                      const isSelected = activeDataset.selectedWorksheet === sheetName;
                      return (
                        <button
                          key={sheetName}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => onSelectWorksheet(activeDataset.id, sheetName)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'bg-navy-900 text-white'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {sheetName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Processing Diagnostics Notice */}
            {diagnosticNotices.length > 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-900">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-medium">Parsing notes</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-amber-800">
                      {diagnosticNotices.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dataset Quick Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiCard
              label="Parsed Rows"
              value={activeDataset.rowCount.toLocaleString()}
              helperText="Original records preserved in session"
              icon={Rows3}
              accent="navy"
            />
            <KpiCard
              label="Retained Columns"
              value={activeDataset.columnCount.toLocaleString()}
              helperText="All headers preserved without loss"
              icon={Columns3}
              accent="blue"
            />
            <KpiCard
              label="File Size"
              value={formatFileSize(activeDataset.fileSizeBytes)}
              helperText={
                activeDataset.selectedWorksheet
                  ? `Active sheet: ${activeDataset.selectedWorksheet}`
                  : 'CSV plain-text dataset'
              }
              icon={FileSpreadsheet}
              accent="slate"
            />
          </div>

          {/* First 10-20 Rows Preview */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Dataset Preview
                </h2>
                <p className="text-xs text-slate-500">
                  Showing first {previewRows.length} of {activeDataset.rowCount.toLocaleString()} actual rows
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewLimit(10)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    previewLimit === 10
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  10 rows
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLimit(20)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    previewLimit !== 10
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  20 rows
                </button>
              </div>
            </div>

            <DataTable
              columns={previewColumns}
              data={previewRows}
              rowKey={(_, idx) => `upload_preview_${idx}`}
              emptyTitle="Worksheet has no data rows"
              emptyDescription={
                activeDataset.worksheetNames.length > 1
                  ? 'This worksheet is empty or contains only headers. Select another worksheet above to inspect its data.'
                  : 'No data rows were found beneath the header row.'
              }
            />
          </div>
        </div>
      )}

      {datasets.length > 1 && (
        <DataTable
          title="Session Datasets"
          subtitle="Switch between uploaded datasets or remove files from this session."
          columns={sessionColumns}
          data={datasets as (DatasetRecord & Record<string, unknown>)[]}
          rowKey={(row) => row.id}
        />
      )}
    </div>
  );
};
