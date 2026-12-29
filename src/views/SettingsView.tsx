import React, { useEffect, useState } from 'react';
import { Loader2, LogOut, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  DEFAULT_WORKSPACE_SETTINGS,
  PROFILE_CONSTRAINTS,
  type UserProfile,
  type UserProfileInput,
  type WorkspaceSettings,
} from '../types/analytics';
import { validateProfileInput } from '../services/userProfileService';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { StatusIndicator } from '../components/ui/StatusIndicator';

interface SettingsViewProps {
  settings: WorkspaceSettings;
  userProfile: UserProfile | null;
  onSaveSettings: (next: WorkspaceSettings) => void;
  onUpdateProfile: (input: UserProfileInput) => Promise<void>;
  onSignOut: () => Promise<void>;
  onClearWorkspace: () => void;
  hasWorkspaceData: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  userProfile,
  onSaveSettings,
  onUpdateProfile,
  onSignOut,
  onClearWorkspace,
  hasWorkspaceData,
}) => {
  const [draft, setDraft] = useState<WorkspaceSettings>(settings);
  const [profileDraft, setProfileDraft] = useState({
    displayName: userProfile?.displayName ?? '',
    roleTitle: userProfile?.roleTitle ?? '',
    organization: userProfile?.organization ?? '',
    primaryGoal: userProfile?.primaryGoal ?? '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!userProfile) return;
    setProfileDraft({
      displayName: userProfile.displayName,
      roleTitle: userProfile.roleTitle,
      organization: userProfile.organization,
      primaryGoal: userProfile.primaryGoal,
    });
  }, [userProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSavedFeedback(null);

    if (userProfile) {
      const combined: UserProfileInput = {
        ...profileDraft,
        defaultDomainContext: draft.defaultDomainContext,
        missingValueStrategy: draft.missingValueStrategy,
        confidenceThreshold: draft.confidenceThreshold,
        defaultExportFormat: draft.defaultExportFormat,
      };
      const validationError = validateProfileInput(combined);
      if (validationError) {
        setSaveError(validationError);
        return;
      }

      setIsSaving(true);
      try {
        await onUpdateProfile(combined);
        onSaveSettings(draft);
        setSavedFeedback('Profile & preferences saved');
      } catch (err) {
        setSaveError(
          err instanceof Error
            ? err.message
            : 'Unable to update your profile right now.',
        );
      } finally {
        setIsSaving(false);
      }
      return;
    }

    onSaveSettings(draft);
    setSavedFeedback('Preferences saved');
  };

  const handleReset = () => {
    setSaveError(null);
    setDraft(DEFAULT_WORKSPACE_SETTINGS);
    onSaveSettings(DEFAULT_WORKSPACE_SETTINGS);
    setSavedFeedback('Restored default preferences');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Profile &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your analyst profile, analytical defaults, report format, and workspace session.
          </p>
        </div>
        {savedFeedback && <StatusIndicator label={savedFeedback} tone="success" />}
      </div>

      {saveError && (
        <ErrorMessage
          title="Could not save changes"
          message={saveError}
          onDismiss={() => setSaveError(null)}
        />
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200"
      >
        {userProfile && (
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Analyst Profile
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Signed in as <span className="font-medium text-slate-700">{userProfile.email}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  required
                  minLength={PROFILE_CONSTRAINTS.displayNameMinLength}
                  maxLength={PROFILE_CONSTRAINTS.displayNameMaxLength}
                  value={profileDraft.displayName}
                  onChange={(e) => {
                    setSavedFeedback(null);
                    setProfileDraft({ ...profileDraft, displayName: e.target.value });
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-role-title"
                  className="block text-xs font-medium text-slate-700"
                >
                  Role / Title
                </label>
                <input
                  id="profile-role-title"
                  type="text"
                  required
                  minLength={PROFILE_CONSTRAINTS.roleTitleMinLength}
                  maxLength={PROFILE_CONSTRAINTS.roleTitleMaxLength}
                  value={profileDraft.roleTitle}
                  onChange={(e) => {
                    setSavedFeedback(null);
                    setProfileDraft({ ...profileDraft, roleTitle: e.target.value });
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-org"
                  className="block text-xs font-medium text-slate-700"
                >
                  Organization / University
                </label>
                <input
                  id="profile-org"
                  type="text"
                  maxLength={PROFILE_CONSTRAINTS.organizationMaxLength}
                  value={profileDraft.organization}
                  onChange={(e) => {
                    setSavedFeedback(null);
                    setProfileDraft({ ...profileDraft, organization: e.target.value });
                  }}
                  placeholder="Optional"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="profile-goal"
                  className="block text-xs font-medium text-slate-700"
                >
                  Primary Analytics Goal
                </label>
                <textarea
                  id="profile-goal"
                  rows={2}
                  maxLength={PROFILE_CONSTRAINTS.primaryGoalMaxLength}
                  value={profileDraft.primaryGoal}
                  onChange={(e) => {
                    setSavedFeedback(null);
                    setProfileDraft({ ...profileDraft, primaryGoal: e.target.value });
                  }}
                  placeholder="Optional focus area for your datasets"
                  className="mt-1.5 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        <div className="p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Analysis Preferences
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Default analytical parameters applied when evaluating newly uploaded datasets.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="domain-context"
                className="block text-xs font-medium text-slate-700"
              >
                Default Business Domain
              </label>
              <select
                id="domain-context"
                value={draft.defaultDomainContext}
                onChange={(e) => {
                  setSavedFeedback(null);
                  setDraft({
                    ...draft,
                    defaultDomainContext: e.target.value as WorkspaceSettings['defaultDomainContext'],
                  });
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="general">General Business Analytics</option>
                <option value="finance">Finance &amp; Risk</option>
                <option value="retail">Retail &amp; E-Commerce</option>
                <option value="operations">Operations &amp; Supply Chain</option>
                <option value="healthcare">Healthcare &amp; Clinical</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="missing-strategy"
                className="block text-xs font-medium text-slate-700"
              >
                Missing Value Strategy
              </label>
              <select
                id="missing-strategy"
                value={draft.missingValueStrategy}
                onChange={(e) => {
                  setSavedFeedback(null);
                  setDraft({
                    ...draft,
                    missingValueStrategy: e.target.value as WorkspaceSettings['missingValueStrategy'],
                  });
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="flag-only">Flag during profiling (non-destructive)</option>
                <option value="median-mode">Recommend median / mode imputation</option>
                <option value="drop-sparse">Recommend dropping sparse columns</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="confidence-level"
                className="block text-xs font-medium text-slate-700"
              >
                Statistical Confidence Level
              </label>
              <select
                id="confidence-level"
                value={draft.confidenceThreshold}
                onChange={(e) => {
                  setSavedFeedback(null);
                  setDraft({
                    ...draft,
                    confidenceThreshold: e.target.value as WorkspaceSettings['confidenceThreshold'],
                  });
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              >
                <option value="0.90">90% (alpha = 0.10)</option>
                <option value="0.95">95% (alpha = 0.05)</option>
                <option value="0.99">99% (alpha = 0.01)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="export-format"
                className="block text-xs font-medium text-slate-700"
              >
                Default Report Format
              </label>
              <select
                id="export-format"
                value={draft.defaultExportFormat}
                onChange={(e) => {
                  setSavedFeedback(null);
                  setDraft({
                    ...draft,
                    defaultExportFormat: e.target.value as WorkspaceSettings['defaultExportFormat'],
                  });
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="print">Executive Report &amp; PDF (Print-ready)</option>
                <option value="markdown">Markdown (.md)</option>
                <option value="json">Structured JSON (.json)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-2">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Session &amp; Privacy Policy
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your analyst profile and default preferences are stored privately under your account. Uploaded datasets remain strictly in active browser memory for your current session and are never persisted to a server database.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 px-6 py-4 rounded-b-xl">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Profile &amp; Preferences</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Clear Workspace Session Data
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Remove all uploaded datasets and recent session history stored in this browser.
          </p>
        </div>

        <button
          type="button"
          disabled={!hasWorkspaceData}
          onClick={() => {
            onClearWorkspace();
            setSavedFeedback('Workspace cleared');
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear Session Data</span>
        </button>
      </div>
    </div>
  );
};
