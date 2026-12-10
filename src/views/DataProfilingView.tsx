import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Columns3,
  CopyCheck,
  Rows3,
} from 'lucide-react';
import { formatFileSize } from '../services/dataProcessing';
import { formatStatNumber, profileDataset } from '../services/dataProfiling';
import type {
  DatasetProfile,
  DatasetRecord,
  NavSectionId,
  NumericalColumnStats,
  ProfiledColumn,
} from '../types/analytics';
import { CategoricalDistributionPanel } from '../components/profiling/CategoricalDistributionPanel';
import { DataTypeDistributionChart } from '../components/profiling/DataTypeDistributionChart';
import { MissingValueChart } from '../components/profiling/MissingValueChart';
import { NumericalDistributionPanel } from '../components/profiling/NumericalDistributionPanel';
import { QualityAndPrepPanel } from '../components/profiling/QualityAndPrepPanel';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/ui/KpiCard';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface DataProfilingViewProps {
  activeDataset: DatasetRecord | null;
  profile?: DatasetProfile | null;
  onSelectWorksheet: (datasetId: string, worksheetName: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

type ProfilingTab = 'all' | 'schema' | 'numerical' | 'categorical' | 'quality';

const TAB_ITEMS: { id: ProfilingTab; label: string }[] = [
  { id: 'all', label: 'All Sections' },
  { id: 'schema', label: 'Columns & Types' },
  { id: 'numerical', label: 'Numerical' },
  { id: 'categorical', label: 'Categorical' },
  { id: 'quality', label: 'Quality & Prep' },
];

export const DataProfilingView: React.FC<DataProfilingViewProps> = ({
  activeDataset,
  profile: providedProfile,
  onSelectWorksheet,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<ProfilingTab>('all');

  const profile = useMemo(
    () => providedProfile ?? (activeDataset ? profileDataset(activeDataset) : null),
    [activeDataset, providedProfile],
  );

  if (!activeDataset || !profile) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Data Profiling
          </h1>
          <p className="text-sm text-slate-600">
            Examine column schemas, inferred types, numerical distributions, categorical breakdowns, and data quality diagnostics.
          </p>
        </div>

        <EmptyState
          icon={BarChart3}
          title="No dataset selected for profiling"
          description="Upload a CSV or Excel dataset first to run the automatic data profiling engine."
          actionLabel="Upload Dataset"
          onAction={() => onNavigate('upload')}
        />
      </div>
    );
  }

  const { overview } = profile;

  const columnTableColumns: DataTableColumn<ProfiledColumn & Record<string, unknown>>[] = [
    {
      key: 'name',
      header: 'Column Name',
      sortable: true,
      render: (row) => (
        <div className="min-w-[120px]">
          <span className="font-medium text-slate-900">{row.name}</span>
          {row.originalHeader !== row.name && (
            <span className="ml-1.5 text-[11px] text-slate-500">
              (orig: {row.originalHeader})
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'detectedType',
      header: 'Detected Type',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-800">{row.detectedType}</span>
      ),
    },
    {
      key: 'missingCount',
      header: 'Missing',
      numeric: true,
      sortable: true,
      render: (row) => (
        <span className={row.missingCount > 0 ? 'font-medium text-amber-700' : 'text-slate-600'}>
          {row.missingCount.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'missingPercentage',
      header: 'Missing %',
      numeric: true,
      sortable: true,
      render: (row) => `${row.missingPercentage.toFixed(1)}%`,
    },
    {
      key: 'uniqueCount',
      header: 'Unique',
      numeric: true,
      sortable: true,
      render: (row) => row.uniqueCount.toLocaleString(),
    },
    {
      key: 'sampleValues',
      header: 'Sample Values',
      render: (row) =>
        row.sampleValues.length > 0 ? (
          <span className="block max-w-[200px] truncate text-xs text-slate-600">
            {row.sampleValues.join(' · ')}
          </span>
        ) : (
          <span className="text-xs text-slate-400">None</span>
        ),
    },
    {
      key: 'analyticalRelevance',
      header: 'Analytical Relevance',
      render: (row) => (
        <span className="block max-w-[260px] text-xs text-slate-600 leading-snug">
          {row.analyticalRelevance}
        </span>
      ),
    },
  ];

  const numericalSummaryColumns: DataTableColumn<NumericalColumnStats & Record<string, unknown>>[] = [
    {
      key: 'columnName',
      header: 'Numerical Column',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.columnName}</span>,
    },
    {
      key: 'mean',
      header: 'Mean',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.mean),
    },
    {
      key: 'median',
      header: 'Median',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.median),
    },
    {
      key: 'stdDev',
      header: 'Std. Dev',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.stdDev),
    },
    {
      key: 'min',
      header: 'Min',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.min),
    },
    {
      key: 'q1',
      header: 'Q1',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.q1),
    },
    {
      key: 'q3',
      header: 'Q3',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.q3),
    },
    {
      key: 'iqr',
      header: 'IQR',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.iqr),
    },
    {
      key: 'max',
      header: 'Max',
      numeric: true,
      sortable: true,
      render: (row) => formatStatNumber(row.max),
    },
    {
      key: 'outlierCount',
      header: 'Outliers',
      numeric: true,
      sortable: true,
      render: (row) => (
        <span className={row.outlierCount > 0 ? 'font-medium text-amber-700' : 'text-slate-600'}>
          {row.outlierCount.toLocaleString()}
        </span>
      ),
    },
  ];

  const criticalIssues = profile.qualityIssues.filter((i) => i.severity === 'critical').length;
  const warningIssues = profile.qualityIssues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="space-y-7">
      {/* Header & Worksheet Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              Data Profiling
            </h1>
            <StatusIndicator
              label={
                criticalIssues > 0
                  ? `${criticalIssues} critical ${criticalIssues === 1 ? 'issue' : 'issues'}`
                  : warningIssues > 0
                    ? `${warningIssues} ${warningIssues === 1 ? 'warning' : 'warnings'}`
                    : 'Profile healthy'
              }
              tone={criticalIssues > 0 ? 'error' : warningIssues > 0 ? 'warning' : 'success'}
            />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {activeDataset.fileName} · {activeDataset.format.toUpperCase()} ·{' '}
            {formatFileSize(activeDataset.fileSizeBytes)}
            {activeDataset.selectedWorksheet
              ? ` · Worksheet: ${activeDataset.selectedWorksheet}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeDataset.worksheetNames.length > 1 && (
            <select
              aria-label="Select Excel worksheet"
              value={activeDataset.selectedWorksheet ?? ''}
              onChange={(e) => onSelectWorksheet(activeDataset.id, e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              {activeDataset.worksheetNames.map((sheetName) => (
                <option key={sheetName} value={sheetName}>
                  Sheet: {sheetName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Manage Upload
          </button>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="inline-flex items-center justify-center rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 whitespace-nowrap shrink-0"
          >
            Analyze with AI
          </button>
        </div>
      </div>

      {/* Dataset Overview KPI Cards */}
      <section aria-label="Dataset overview metrics" className="space-y-3">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Rows"
            value={overview.totalRows.toLocaleString()}
            helperText="Original records inspected in session"
            icon={Rows3}
            accent="navy"
          />
          <KpiCard
            label="Total Columns"
            value={overview.totalColumns.toLocaleString()}
            helperText={`${overview.numericalColumns} numerical · ${overview.categoricalColumns} categorical · ${overview.datetimeColumns} datetime`}
            icon={Columns3}
            accent="blue"
          />
          <KpiCard
            label="Cell Completeness"
            value={`${overview.overallCompletenessPercentage.toFixed(1)}%`}
            helperText={`${overview.totalMissingCells.toLocaleString()} missing cells detected`}
            icon={CheckCircle2}
            accent="violet"
          />
          <KpiCard
            label="Duplicate Rows"
            value={overview.duplicateRows.toLocaleString()}
            helperText={`${overview.duplicateRowPercentage.toFixed(1)}% of total rows · ${overview.identifierColumns} ID cols`}
            icon={CopyCheck}
            accent="slate"
          />
        </div>

        {/* Clean Unboxed Type Breakdown Strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600 tabular-nums">
          <span>
            Numerical: <strong className="font-mono text-slate-900">{overview.numericalColumns}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Categorical: <strong className="font-mono text-slate-900">{overview.categoricalColumns}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Date/Time: <strong className="font-mono text-slate-900">{overview.datetimeColumns}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Boolean: <strong className="font-mono text-slate-900">{overview.booleanColumns}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Potential Identifiers: <strong className="font-mono text-slate-900">{overview.identifierColumns}</strong>
          </span>
          {overview.emptyColumns > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Empty: <strong className="font-mono text-red-700">{overview.emptyColumns}</strong>
              </span>
            </>
          )}
        </div>
      </section>

      {/* Section Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit" role="tablist" aria-label="Profiling sections">
        {TAB_ITEMS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Charts Row: Data Type Distribution & Missing-Value Visualisation */}
      {(activeTab === 'all' || activeTab === 'schema') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
          <DataTypeDistributionChart overview={overview} />
          <MissingValueChart columns={profile.columns} totalRows={overview.totalRows} />
        </div>
      )}

      {/* Column Analysis Table */}
      {(activeTab === 'all' || activeTab === 'schema') && (
        <DataTable
          title="Column Identification & Schema Analysis"
          subtitle="Intelligent type inference, missing-value metrics, uniqueness, and analytical relevance per column."
          columns={columnTableColumns}
          data={profile.columns as (ProfiledColumn & Record<string, unknown>)[]}
          rowKey={(row) => row.key}
          searchable
          searchPlaceholder="Filter columns by name or type..."
          emptyTitle="No columns to profile"
          emptyDescription="The selected worksheet has no header columns."
        />
      )}

      {/* Numerical Analysis & Histogram */}
      {(activeTab === 'all' || activeTab === 'numerical') && (
        <div className="space-y-6">
          <NumericalDistributionPanel numericalStats={profile.numericalAnalysis} />

          {profile.numericalAnalysis.length > 0 && (
            <DataTable
              title="Numerical Columns Summary"
              subtitle="Mean, median, spread, quartiles, IQR, and Tukey outlier counts across all numerical columns."
              columns={numericalSummaryColumns}
              data={profile.numericalAnalysis as (NumericalColumnStats & Record<string, unknown>)[]}
              rowKey={(row) => row.columnKey}
            />
          )}
        </div>
      )}

      {/* Categorical Analysis */}
      {(activeTab === 'all' || activeTab === 'categorical') && (
        <CategoricalDistributionPanel categoricalStats={profile.categoricalAnalysis} />
      )}

      {/* Data Quality Indicators & Preprocessing Recommendations */}
      {(activeTab === 'all' || activeTab === 'quality') && (
        <QualityAndPrepPanel
          qualityIssues={profile.qualityIssues}
          recommendations={profile.preprocessingRecommendations}
        />
      )}
    </div>
  );
};
