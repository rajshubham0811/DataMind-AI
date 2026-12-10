import React from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  helperText?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: 'navy' | 'blue' | 'violet' | 'slate';
}

const ACCENT_ICON_BG: Record<NonNullable<KpiCardProps['accent']>, string> = {
  navy: 'bg-slate-900/5 text-slate-800',
  blue: 'bg-blue-600/10 text-blue-700',
  violet: 'bg-indigo-600/10 text-indigo-700',
  slate: 'bg-slate-100 text-slate-600',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  helperText,
  icon: Icon,
  accent = 'slate',
}) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-150 hover:border-slate-300">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ACCENT_ICON_BG[accent]}`}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      {helperText && (
        <p className="mt-3 text-xs text-slate-500 leading-relaxed">{helperText}</p>
      )}
    </div>
  );
};
