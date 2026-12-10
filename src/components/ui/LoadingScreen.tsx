import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingScreenProps {
  title?: string;
  description?: string;
  variant?: 'panel' | 'table';
  rows?: number;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  title = 'Loading workspace module',
  description = 'Preparing structural view and checking active dataset state.',
  variant = 'panel',
  rows = 5,
}) => {
  if (variant === 'table') {
    return (
      <div
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
        role="status"
        aria-label={title}
      >
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: rows }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-3.5">
              <div className="h-3.5 w-1/4 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-1/5 animate-pulse rounded bg-slate-100" />
              <div className="h-3.5 w-1/6 animate-pulse rounded bg-slate-100 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      </div>
      <h3 className="mt-4 font-display text-sm font-semibold text-slate-900">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-xs text-slate-500 leading-relaxed">
        {description}
      </p>
    </div>
  );
};
