import React, { useId, useRef, useState } from 'react';
import { FileSpreadsheet, Loader2, UploadCloud } from 'lucide-react';
import type { UploadProgressState } from '../../types/analytics';
import { ErrorMessage } from './ErrorMessage';

interface UploadCardProps {
  onFileSelected: (file: File) => Promise<void> | void;
  isProcessing?: boolean;
  progress?: UploadProgressState | null;
  error?: string | null;
  onClearError?: () => void;
  acceptedExtensions?: string;
  compact?: boolean;
  replaceLabel?: string;
}

export const UploadCard: React.FC<UploadCardProps> = ({
  onFileSelected,
  isProcessing = false,
  progress = null,
  error = null,
  onClearError,
  acceptedExtensions = '.csv,.xlsx,.xls',
  compact = false,
  replaceLabel,
}) => {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || isProcessing) return;
    await onFileSelected(files[0]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isProcessing) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`relative rounded-xl border border-dashed text-center transition-colors duration-150 ${
          compact ? 'px-5 py-6' : 'px-6 py-10'
        } ${
          isDragging
            ? 'border-blue-600 bg-blue-50/60'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={acceptedExtensions}
          disabled={isProcessing}
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-blue-600">
          {isProcessing ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <UploadCloud className="h-5 w-5" aria-hidden="true" />
          )}
        </div>

        <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
          {isProcessing
            ? progress?.stage ?? 'Processing dataset...'
            : replaceLabel
              ? 'Drop a replacement CSV or Excel file here'
              : 'Drop your CSV or Excel dataset here'}
        </h3>

        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600">
          Supported formats: Comma-Separated Values (<span className="font-mono text-xs text-slate-800">.csv</span>) and Microsoft Excel (<span className="font-mono text-xs text-slate-800">.xlsx</span>, <span className="font-mono text-xs text-slate-800">.xls</span>) up to 50 MB.
        </p>

        {isProcessing && progress && (
          <div className="mx-auto mt-5 max-w-md space-y-2" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>{progress.stage}</span>
              <span className="font-mono tabular-nums">{progress.percent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>
              {isProcessing
                ? 'Reading file...'
                : replaceLabel ?? 'Browse files'}
            </span>
          </button>
        </div>

        <p className="mt-5 text-xs text-slate-500">
          Held in session memory only · Original data preserved without modification
        </p>
      </div>

      {error && (
        <ErrorMessage
          title="Unable to load dataset"
          message={error}
          onDismiss={onClearError}
        />
      )}
    </div>
  );
};
