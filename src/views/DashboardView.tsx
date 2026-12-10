import React from 'react';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Clock,
  Database,
  FileText,
  Lightbulb,
  Sigma,
  UploadCloud,
} from 'lucide-react';
import { formatFileSize } from '../services/dataProcessing';
import type { AnalysisSession, DatasetRecord, NavSectionId } from '../types/analytics';
import { BrandLogo } from '../components/ui/BrandLogo';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface DashboardViewProps {
  datasets: DatasetRecord[];
  activeDataset: DatasetRecord | null;
  analyses: AnalysisSession[];
  onNavigate: (section: NavSectionId) => void;
  onSelectDataset: (datasetId: string) => void;
}

const CAPABILITIES = [
  {
    title: 'Automated Data Profiling',
    description:
      'Inspect column schemas, inferred data types, completeness ratios, and sample rows immediately upon dataset import.',
    target: 'profiling' as NavSectionId,
    icon: BarChart3,
  },
  {
    title: 'ML Algorithm Selection',
    description:
      'Receive structured Google Gemini recommendations tailored to dataset size, feature types, and predictive objectives.',
    target: 'recommendations' as NavSectionId,
    icon: BrainCircuit,
  },
  {
    title: 'Statistical Diagnostics',
    description:
      'Identify appropriate hypothesis tests, correlation methods, and distribution checks aligned to your variable types.',
    target: 'statistics' as NavSectionId,
    icon: Sigma,
  },
  {
    title: 'Executive Insights & Reports',
    description:
      'Translate analytical findings into clear business actions and export structured summaries for stakeholders.',
    target: 'reports' as NavSectionId,
    icon: FileText,
  },
];

const QUICK_MODULES: {
  id: NavSectionId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'upload',
    label: 'Upload Dataset',
    description: 'Import CSV or Excel files',
    icon: UploadCloud,
  },
  {
    id: 'profiling',
    label: 'Data Profiling',
    description: 'Review columns & quality',
    icon: BarChart3,
  },
  {
    id: 'recommendations',
    label: 'AI Recommendations',
    description: 'ML model guidance',
    icon: BrainCircuit,
  },
  {
    id: 'statistics',
    label: 'Statistical Analysis',
    description: 'Tests & distributions',
    icon: Sigma,
  },
  {
    id: 'insights',
    label: 'Business Insights',
    description: 'Decision takeaways',
    icon: Lightbulb,
  },
  {
    id: 'reports',
    label: 'Reports',
    description: 'Exportable summaries',
    icon: FileText,
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  datasets,
  activeDataset,
  analyses,
  onNavigate,
  onSelectDataset,
}) => {
  const totalRowsInspected = datasets.reduce((sum, ds) => sum + ds.rowCount, 0);

  const analysisColumns: DataTableColumn<AnalysisSession & Record<string, unknown>>[] = [
    {
      key: 'datasetName',
      header: 'Dataset',
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-900">{row.datasetName}</span>
      ),
    },
    {
      key: 'summary',
      header: 'Activity',
    },
    {
      key: 'status',
      header: 'Stage',
      render: (row) => (
        <StatusIndicator
          label={
            row.status === 'analyzed'
              ? 'Analyzed'
              : row.status === 'profiled'
                ? 'Profiled'
                : 'Uploaded'
          }
          tone={row.status === 'analyzed' ? 'success' : 'info'}
        />
      ),
    },
    {
      key: 'createdAt',
      header: 'Timestamp',
      align: 'right',
      numeric: true,
      render: (row) => new Date(row.createdAt).toLocaleString(),
    },
    {
      key: 'datasetId',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => {
            onSelectDataset(row.datasetId);
            onNavigate('profiling');
          }}
          className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
        >
          Open profile
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero / Welcome Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <BrandLogo variant="light-surface" />
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
              Turn Your Data Into Smarter Decisions.
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed sm:text-base">
              DataMind AI helps analysts and business teams inspect CSV and Excel datasets,
              identify optimal machine learning algorithms, plan rigorous statistical tests,
              and generate executive insights powered by Google Gemini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              <span>Upload Dataset</span>
            </button>
            {activeDataset && (
              <button
                type="button"
                onClick={() => onNavigate('profiling')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
              >
                <span>Inspect Active Dataset</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Workspace KPI Summary */}
      <section aria-label="Workspace metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Datasets Loaded"
            value={datasets.length}
            helperText={
              datasets.length === 0
                ? 'Upload a CSV or Excel file to begin'
                : 'Available in current workspace'
            }
            icon={Database}
            accent="navy"
          />
          <KpiCard
            label="Rows Inspected"
            value={totalRowsInspected > 0 ? totalRowsInspected.toLocaleString() : '0'}
            helperText="Factual record count across parsed tables"
            icon={BarChart3}
            accent="blue"
          />
          <KpiCard
            label="Active Schema Columns"
            value={activeDataset?.columnCount ?? '—'}
            helperText={
              activeDataset
                ? `${activeDataset.fileName} (${formatFileSize(activeDataset.fileSizeBytes)})`
                : 'No dataset currently selected'
            }
            icon={Sigma}
            accent="violet"
          />
          <KpiCard
            label="Analyses Completed"
            value={analyses.filter((a) => a.status === 'analyzed').length}
            helperText="Gemini analytical sessions saved"
            icon={BrainCircuit}
            accent="slate"
          />
        </div>
      </section>

      {/* Capabilities Overview */}
      <section aria-labelledby="capabilities-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              id="capabilities-heading"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Platform Capabilities
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              A structured workflow from raw spreadsheet import to decision-ready guidance.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CAPABILITIES.map((capability) => {
            const Icon = capability.icon;
            return (
              <div
                key={capability.title}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-150 hover:border-slate-300"
              >
                <div className="flex items-start gap-4">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-navy-900"
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {capability.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      {capability.description}
                    </p>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate(capability.target)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 transition-colors hover:text-blue-900 whitespace-nowrap"
                  >
                    <span>Open module</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Analyses (Genuine Empty State until analyses exist) */}
      <section aria-labelledby="recent-analyses-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              id="recent-analyses-heading"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Recent Analyses
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Uploaded datasets and completed analytical sessions appear here.
            </p>
          </div>
        </div>

        {analyses.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No analyses recorded yet"
            description="Your workspace has no dataset sessions yet. Upload a CSV or Excel dataset to profile its structure and prepare it for Gemini-guided analysis."
            actionLabel="Upload Dataset"
            onAction={() => onNavigate('upload')}
          />
        ) : (
          <DataTable
            columns={analysisColumns}
            data={analyses as (AnalysisSession & Record<string, unknown>)[]}
            rowKey={(row) => row.id}
            searchable
            searchPlaceholder="Filter recent sessions..."
          />
        )}
      </section>

      {/* Quick Access to Major Modules */}
      <section aria-labelledby="quick-access-heading" className="space-y-4">
        <div>
          <h2
            id="quick-access-heading"
            className="font-display text-lg font-semibold text-slate-900"
          >
            Quick Access
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Jump directly to any analytical stage in the DataMind AI workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors group-hover:bg-blue-600/10 group-hover:text-blue-700"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm font-semibold text-slate-900 truncate">
                      {mod.label}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {mod.description}
                    </div>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-blue-700"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
