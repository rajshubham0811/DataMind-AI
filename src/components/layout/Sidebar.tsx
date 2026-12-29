import React from 'react';
import {
  BarChart3,
  BrainCircuit,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Settings,
  Sigma,
  UploadCloud,
  X,
} from 'lucide-react';
import { NAV_GROUPS, NAV_ITEMS } from '../../config/navigation';
import { formatFileSize } from '../../services/dataProcessing';
import type { DatasetRecord, NavSectionId, UserProfile } from '../../types/analytics';
import { BrandLogo } from '../ui/BrandLogo';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  activeDataset: DatasetRecord | null;
  userProfile: UserProfile | null;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ICONS: Record<NavSectionId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  upload: UploadCloud,
  profiling: BarChart3,
  recommendations: BrainCircuit,
  statistics: Sigma,
  insights: Lightbulb,
  reports: FileText,
  settings: Settings,
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  activeDataset,
  userProfile,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const userInitials = userProfile?.displayName
    ? userProfile.displayName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : 'DM';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200 border-r border-slate-800/80">
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 rounded-md"
        >
          <BrandLogo variant="dark-surface" showTagline />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group.id);
          return (
            <div key={group.id}>
              <p className="px-3 text-xs font-medium text-slate-400">
                {group.label}
              </p>
              <ul className="mt-2 space-y-1">
                {items.map((item) => {
                  const Icon = NAV_ICONS[item.id];
                  const isActive = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
                          isActive
                            ? 'bg-blue-600/20 text-white'
                            : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            isActive
                              ? 'text-blue-400'
                              : 'text-slate-400 group-hover:text-slate-200'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-slate-800/80 p-4">
        {activeDataset ? (
          <button
            type="button"
            onClick={() => handleSelect('profiling')}
            className="w-full rounded-lg border border-slate-800 bg-navy-950/70 p-3 text-left transition-colors hover:border-slate-700"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Active dataset</span>
            </div>
            <p className="mt-1.5 truncate text-xs font-medium text-white">
              {activeDataset.fileName}
            </p>
            <p className="mt-1 text-[11px] text-slate-400 tabular-nums truncate">
              {activeDataset.format.toUpperCase()} · {formatFileSize(activeDataset.fileSizeBytes)} ·{' '}
              {activeDataset.rowCount.toLocaleString()} rows
              {activeDataset.selectedWorksheet ? ` · ${activeDataset.selectedWorksheet}` : ''}
            </p>
          </button>
        ) : (
          <div className="rounded-lg border border-slate-800/80 bg-navy-950/40 px-3 py-2.5">
            <p className="text-xs font-medium text-slate-300">No active dataset</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Upload a CSV or Excel file to begin profiling.
            </p>
          </div>
        )}

        {userProfile && (
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-800/80 bg-navy-950/60 p-2.5">
            <button
              type="button"
              onClick={() => handleSelect('settings')}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-90"
            >
              {userProfile.photoURL ? (
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                  {userInitials}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-white">
                  {userProfile.displayName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {userProfile.roleTitle}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 print:hidden">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
