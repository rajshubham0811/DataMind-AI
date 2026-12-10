import React from 'react';
import { ChevronRight, Menu, UploadCloud } from 'lucide-react';
import { getNavItem } from '../../config/navigation';
import type { NavSectionId } from '../../types/analytics';

interface HeaderProps {
  activeSection: NavSectionId;
  onOpenMobileNav: () => void;
  onNavigate: (section: NavSectionId) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onOpenMobileNav,
  onNavigate,
}) => {
  const current = getNavItem(activeSection);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 print:hidden">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 lg:hidden shrink-0"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="font-medium text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            DataMind AI
          </button>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="font-display font-semibold text-slate-900 truncate">
            {current.label}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {activeSection !== 'upload' && (
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Dataset</span>
          </button>
        )}
      </div>
    </header>
  );
};
