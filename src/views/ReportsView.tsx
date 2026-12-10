import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { profileDataset } from '../services/dataProfiling';
import { downloadExecutivePdf } from '../services/pdfReportExporter';
import {
  buildAnalysisCsvExport,
  buildExecutiveReportModel,
  buildMarkdownReport,
} from '../services/reportGenerator';
import { computeEmpiricalStatistics } from '../services/statisticalAnalysis';
import type {
  DatasetEmpiricalStatistics,
  DatasetProfile,
  DatasetRecord,
  GeminiBusinessInsightsResult,
  GeminiDatasetAnalysis,
  GeminiMlRecommendationsResult,
  GeminiStatisticalAnalysisResult,
  NavSectionId,
  WorkspaceSettings,
} from '../types/analytics';
import { ExecutiveReportDocument } from '../components/reports/ExecutiveReportDocument';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface ReportsViewProps {
  activeDataset: DatasetRecord | null;
  profile?: DatasetProfile | null;
  empiricalStats?: DatasetEmpiricalStatistics | null;
  geminiAnalysis: GeminiDatasetAnalysis | null;
  mlRecommendations: GeminiMlRecommendationsResult | null;
  statisticalAnalysis: GeminiStatisticalAnalysisResult | null;
  businessInsightsResult: GeminiBusinessInsightsResult | null;
  settings: WorkspaceSettings;
  onNavigate: (section: NavSectionId) => void;
}

type ReportViewFormat = 'executive' | 'markdown' | 'json';

const resolveInitialReportFormat = (
  preferred: WorkspaceSettings['defaultExportFormat'],
): ReportViewFormat => {
  if (preferred === 'json') return 'json';
  if (preferred === 'markdown') return 'markdown';
  return 'executive';
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  activeDataset,
  profile: providedProfile,
  empiricalStats: providedEmpirical,
  geminiAnalysis,
  mlRecommendations,
  statisticalAnalysis,
  businessInsightsResult,
  settings,
  onNavigate,
}) => {
  const [format, setFormat] = useState<ReportViewFormat>(() =>
    resolveInitialReportFormat(settings.defaultExportFormat),
  );
  const [pendingPrint, setPendingPrint] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    setFormat(resolveInitialReportFormat(settings.defaultExportFormat));
  }, [settings.defaultExportFormat]);

  useEffect(() => {
    if (!exportNotice) return;
    const timer = window.setTimeout(() => setExportNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [exportNotice]);

  const profile = useMemo(
    () => providedProfile ?? (activeDataset ? profileDataset(activeDataset) : null),
    [activeDataset, providedProfile],
  );

  const empiricalStats = useMemo(
    () =>
      providedEmpirical ??
      (activeDataset && profile
        ? computeEmpiricalStatistics(activeDataset, profile)
        : null),
    [activeDataset, profile, providedEmpirical],
  );

  const executiveReport = useMemo(() => {
    if (!activeDataset || !profile || !empiricalStats) return null;
    return buildExecutiveReportModel({
      dataset: activeDataset,
      profile,
      empiricalStats,
      geminiAnalysis,
      mlRecommendations,
      statisticalAnalysis,
      businessInsightsResult,
      settings,
      recommendations: [],
      statisticalTests: [],
      businessInsights: [],
    });
  }, [
    activeDataset,
    businessInsightsResult,
    empiricalStats,
    geminiAnalysis,
    mlRecommendations,
    profile,
    settings,
    statisticalAnalysis,
  ]);

  const markdownContent = useMemo(() => {
    if (!activeDataset || !profile || !empiricalStats) return '';
    return buildMarkdownReport({
      dataset: activeDataset,
      profile,
      empiricalStats,
      geminiAnalysis,
      mlRecommendations,
      statisticalAnalysis,
      businessInsightsResult,
      settings,
      recommendations: [],
      statisticalTests: [],
      businessInsights: [],
    });
  }, [
    activeDataset,
    businessInsightsResult,
    empiricalStats,
    geminiAnalysis,
    mlRecommendations,
    profile,
    settings,
    statisticalAnalysis,
  ]);

  const jsonContent = useMemo(() => {
    if (!activeDataset || !executiveReport) return '';
    return JSON.stringify(
      {
        applicationName: executiveReport.applicationName,
        reportTitle: executiveReport.reportTitle,
        analysisDate: executiveReport.analysisDateIso,
        dataset: {
          fileName: activeDataset.fileName,
          format: activeDataset.format,
          selectedWorksheet: activeDataset.selectedWorksheet,
          fileSizeBytes: activeDataset.fileSizeBytes,
          rowCount: activeDataset.rowCount,
          columnCount: activeDataset.columnCount,
          columns: activeDataset.columns,
        },
        profilingOverview: executiveReport.profile.overview,
        numericalAnalysis: executiveReport.profile.numericalAnalysis,
        categoricalAnalysis: executiveReport.profile.categoricalAnalysis,
        qualityIssues: executiveReport.profile.qualityIssues,
        preprocessingRecommendations:
          executiveReport.profile.preprocessingRecommendations,
        empiricalStatistics: {
          topCorrelations: executiveReport.empiricalStats.topCorrelations,
          groupComparisons: executiveReport.empiricalStats.groupComparisons,
          timeTrends: executiveReport.empiricalStats.timeTrends,
        },
        geminiAnalysis: geminiAnalysis ?? null,
        mlRecommendations: mlRecommendations ?? null,
        statisticalAnalysis: statisticalAnalysis ?? null,
        businessInsights: businessInsightsResult ?? null,
      },
      null,
      2,
    );
  }, [
    activeDataset,
    businessInsightsResult,
    executiveReport,
    geminiAnalysis,
    mlRecommendations,
    statisticalAnalysis,
  ]);

  useEffect(() => {
    if (!pendingPrint || format !== 'executive') return;
    const id = window.requestAnimationFrame(() => {
      window.print();
      setPendingPrint(false);
    });
    return () => window.cancelAnimationFrame(id);
  }, [pendingPrint, format]);

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  const handleDownloadPdf = () => {
    if (!executiveReport) return;
    setExportError(null);
    try {
      downloadExecutivePdf(executiveReport);
      setExportNotice(`Downloaded PDF report for ${executiveReport.datasetFileName}`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `PDF export failed: ${err.message}`
          : 'Unable to generate PDF report for this dataset.',
      );
    }
  };

  const handleDownloadCsv = () => {
    if (!activeDataset || !profile || !empiricalStats) return;
    setExportError(null);
    try {
      const csv = buildAnalysisCsvExport({
        dataset: activeDataset,
        profile,
        empiricalStats,
        geminiAnalysis,
        mlRecommendations,
        statisticalAnalysis,
        businessInsightsResult,
        settings,
        recommendations: [],
        statisticalTests: [],
        businessInsights: [],
      });
      const baseName = activeDataset.fileName.replace(/\.[^/.]+$/, '');
      const filename = `${baseName}-datamind-analysis.csv`;
      triggerDownload(csv, filename, 'text/csv;charset=utf-8;');
      setExportNotice(`Downloaded CSV export (${filename})`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `CSV export failed: ${err.message}`
          : 'Unable to export analysis CSV.',
      );
    }
  };

  const handleDownloadSource = () => {
    if (!activeDataset) return;
    setExportError(null);
    try {
      const baseName = activeDataset.fileName.replace(/\.[^/.]+$/, '');
      if (format === 'json') {
        const filename = `${baseName}-datamind-report.json`;
        triggerDownload(jsonContent, filename, 'application/json');
        setExportNotice(`Downloaded JSON report (${filename})`);
      } else {
        const filename = `${baseName}-datamind-report.md`;
        triggerDownload(markdownContent, filename, 'text/markdown');
        setExportNotice(`Downloaded Markdown report (${filename})`);
      }
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Report export failed: ${err.message}`
          : 'Unable to export report file.',
      );
    }
  };

  const handlePrint = () => {
    setExportError(null);
    if (format !== 'executive') {
      setFormat('executive');
      setPendingPrint(true);
      return;
    }
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between print:hidden">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Reports &amp; Export
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete 15-section executive analytics report with charts, ranked algorithms, PDF, print, and CSV exports.
          </p>
        </div>

        {activeDataset && executiveReport && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setFormat('executive')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  format === 'executive'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Executive Report
              </button>
              <button
                type="button"
                onClick={() => setFormat('markdown')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  format === 'markdown'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Markdown
              </button>
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  format === 'json'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                JSON
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Report</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            {format !== 'executive' && (
              <button
                type="button"
                onClick={handleDownloadSource}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{format === 'json' ? 'Download JSON' : 'Download MD'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
          </div>
        )}
      </div>

      {exportError && (
        <div className="print:hidden">
          <ErrorMessage
            title="Report export error"
            message={exportError}
            onDismiss={() => setExportError(null)}
          />
        </div>
      )}

      {exportNotice && !exportError && (
        <div className="flex justify-end print:hidden">
          <StatusIndicator label={exportNotice} tone="success" />
        </div>
      )}

      {!activeDataset || !executiveReport ? (
        <EmptyState
          icon={FileText}
          title="No dataset available for report generation"
          description="Upload a CSV or Excel dataset first to generate a structured PDF, printable executive report, CSV analysis export, Markdown, or JSON summary."
          actionLabel="Upload Dataset"
          onAction={() => onNavigate('upload')}
        />
      ) : format === 'executive' ? (
        <ExecutiveReportDocument report={executiveReport} onNavigate={onNavigate} />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="text-xs font-medium text-slate-700">
              {format === 'json' ? 'Structured JSON' : 'Markdown Report'} ·{' '}
              {activeDataset.fileName}
            </div>
            <StatusIndicator
              label={
                executiveReport.coverage.completedAiModulesCount > 0
                  ? `Includes ${executiveReport.coverage.completedAiModulesCount} AI analytical modules`
                  : 'Profiling & empirical summary'
              }
              tone={
                executiveReport.coverage.completedAiModulesCount > 0 ? 'success' : 'info'
              }
            />
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
            {format === 'json' ? jsonContent : markdownContent}
          </pre>
        </div>
      )}
    </div>
  );
};
