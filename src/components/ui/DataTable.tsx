import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, Table2 } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { ErrorMessage } from './ErrorMessage';
import { LoadingScreen } from './LoadingScreen';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  numeric?: boolean;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  title?: string;
  subtitle?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  isLoading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  rowKey,
  title,
  subtitle,
  searchable = false,
  searchPlaceholder = 'Filter rows...',
  isLoading = false,
  error = null,
  emptyTitle = 'No records available',
  emptyDescription = 'Records will populate here once a dataset or analysis is loaded.',
  emptyActionLabel,
  onEmptyAction,
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortState, setSortState] = useState<{
    key: string;
    direction: 'asc' | 'desc';
  } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, data]);

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    let rows = data;

    if (query.length > 0) {
      rows = data.filter((row) =>
        columns.some((col) => {
          const val = row[col.key];
          return val !== undefined && val !== null && String(val).toLowerCase().includes(query);
        }),
      );
    }

    if (sortState) {
      const targetCol = columns.find((col) => col.key === sortState.key);
      rows = [...rows].sort((a, b) => {
        const valA = targetCol?.sortValue ? targetCol.sortValue(a) : (a[sortState.key] as string | number);
        const valB = targetCol?.sortValue ? targetCol.sortValue(b) : (b[sortState.key] as string | number);

        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortState.direction === 'asc' ? valA - valB : valB - valA;
        }
        return sortState.direction === 'asc'
          ? String(valA ?? '').localeCompare(String(valB ?? ''))
          : String(valB ?? '').localeCompare(String(valA ?? ''));
      });
    }

    return rows;
  }, [columns, data, searchQuery, sortState]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const visibleRows = useMemo(
    () =>
      filteredAndSorted.length > pageSize
        ? filteredAndSorted.slice(pageStart, pageStart + pageSize)
        : filteredAndSorted,
    [filteredAndSorted, pageSize, pageStart],
  );

  const handleSort = (key: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== key) return { key, direction: 'asc' };
      if (prev.direction === 'asc') return { key, direction: 'desc' };
      return null;
    });
  };

  if (isLoading) {
    return <LoadingScreen variant="table" title="Loading table rows" />;
  }

  if (error) {
    return <ErrorMessage title="Table data error" message={error} />;
  }

  if (data.length === 0) {
    return (
      <EmptyState
        icon={Table2}
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {(title || subtitle || searchable) && (
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {title && (
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
          {searchable && (
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
              {columns.map((col) => {
                const isSorted = sortState?.key === col.key;
                const alignRight = col.align === 'right' || col.numeric;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-2.5 whitespace-nowrap ${
                      alignRight ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          alignRight ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortState.direction === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-xs text-slate-500"
                >
                  No rows match &ldquo;{searchQuery}&rdquo;.
                </td>
              </tr>
            ) : (
              visibleRows.map((row, index) => (
                <tr
                  key={rowKey(row, pageStart + index)}
                  className="transition-colors duration-100 hover:bg-slate-50/80"
                >
                  {columns.map((col) => {
                    const alignRight = col.align === 'right' || col.numeric;
                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-2.5 text-xs text-slate-700 ${
                          alignRight ? 'text-right font-mono tabular-nums' : 'text-left'
                        }`}
                      >
                        {col.render
                          ? col.render(row)
                          : String(row[col.key] ?? '—')}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {filteredAndSorted.length > pageSize && (
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-600 tabular-nums">
          <span>
            Showing <strong className="text-slate-900">{pageStart + 1}</strong>–
            <strong className="text-slate-900">
              {Math.min(pageStart + pageSize, filteredAndSorted.length)}
            </strong>{' '}
            of <strong className="text-slate-900">{filteredAndSorted.length.toLocaleString()}</strong>
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono text-[11px] text-slate-700">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
