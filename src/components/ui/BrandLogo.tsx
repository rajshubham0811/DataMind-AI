import React from 'react';

interface BrandLogoProps {
  variant?: 'dark-surface' | 'light-surface';
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark-surface',
  showTagline = false,
}) => {
  const isDark = variant === 'dark-surface';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
          isDark
            ? 'border-slate-700/80 bg-slate-900 text-blue-400'
            : 'border-slate-200 bg-navy-900 text-blue-400'
        }`}
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 17V7L10 3.5L16 7V17L10 20.5L4 17Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M10 12L16 8.5M10 12V20.5M10 12L4 8.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
            opacity="0.7"
          />
          <path
            d="M16 14.5L20 12.2V7.8L16 5.5"
            stroke="#818CF8"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <div
          className={`font-display text-base font-semibold tracking-tight whitespace-nowrap ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          DataMind AI
        </div>
        {showTagline && (
          <p
            className={`text-xs truncate ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            Analytics Advisor
          </p>
        )}
      </div>
    </div>
  );
};
