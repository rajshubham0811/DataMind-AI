import React, { useState } from 'react';
import type { DatasetRecord, NavSectionId, UserProfile } from '../../types/analytics';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

interface AppShellProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  activeDataset: DatasetRecord | null;
  userProfile: UserProfile | null;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onSelectSection,
  activeDataset,
  userProfile,
  onSignOut,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 print:bg-white">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={onSelectSection}
        activeDataset={activeDataset}
        userProfile={userProfile}
        onSignOut={onSignOut}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-64 print:pl-0">
        <Header
          activeSection={activeSection}
          onOpenMobileNav={() => setMobileOpen(true)}
          onNavigate={onSelectSection}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:p-0">
          <div className="mx-auto w-full max-w-6xl print:max-w-none">{children}</div>
        </main>
      </div>
    </div>
  );
};
