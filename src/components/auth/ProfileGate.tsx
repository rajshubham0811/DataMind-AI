import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  ExternalLink,
  FileText,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import {
  PROFILE_CONSTRAINTS,
  type UserProfileInput,
  type WorkspaceSettings,
} from '../../types/analytics';
import { validateProfileInput } from '../../services/userProfileService';
import { BrandLogo } from '../ui/BrandLogo';
import { ErrorMessage } from '../ui/ErrorMessage';

interface ProfileGateProps {
  authReady: boolean;
  firebaseUser: User | null;
  profileLoading: boolean;
  isSigningIn: boolean;
  isSubmittingProfile: boolean;
  authError: string | null;
  authSuggestNewTab?: boolean;
  profileError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateProfile: (input: UserProfileInput) => Promise<void>;
  onClearAuthError: () => void;
  onClearProfileError: () => void;
}

const ROLE_SUGGESTIONS = [
  'Student / Researcher',
  'Data Analyst',
  'Business Analyst',
  'Data Scientist',
  'ML Engineer',
  'Product Manager',
];

export const ProfileGate: React.FC<ProfileGateProps> = ({
  authReady,
  firebaseUser,
  profileLoading,
  isSigningIn,
  isSubmittingProfile,
  authError,
  authSuggestNewTab = false,
  profileError,
  onGoogleSignIn,
  onSignOut,
  onCreateProfile,
  onClearAuthError,
  onClearProfileError,
}) => {
  const [form, setForm] = useState<UserProfileInput>({
    displayName: '',
    roleTitle: '',
    organization: '',
    primaryGoal: '',
    defaultDomainContext: 'general',
    missingValueStrategy: 'flag-only',
    confidenceThreshold: '0.95',
    defaultExportFormat: 'print',
  });
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseUser?.displayName) {
      setForm((prev) =>
        prev.displayName.trim().length > 0
          ? prev
          : {
              ...prev,
              displayName: firebaseUser.displayName!.slice(
                0,
                PROFILE_CONSTRAINTS.displayNameMaxLength,
              ),
            },
      );
    }
  }, [firebaseUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearProfileError();

    const validationError = validateProfileInput(form);
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    await onCreateProfile(form);
  };

  if (!authReady || profileLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <BrandLogo variant="light-surface" showTagline />
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
            <span>
              {authReady ? 'Checking your analyst profile...' : 'Preparing your workspace...'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left Brand / Overview Panel */}
      <aside className="flex flex-col justify-between bg-navy-900 px-6 py-10 text-slate-200 sm:px-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div className="space-y-10">
          <BrandLogo variant="dark-surface" showTagline />

          <div className="space-y-4">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white leading-tight sm:text-4xl">
              {firebaseUser
                ? 'Set up your analyst profile'
                : 'Create your profile before you begin'}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 max-w-md">
              {firebaseUser
                ? 'Tell DataMind AI about your role and preferred defaults so every dataset profile, Gemini recommendation, and exported report starts tailored to your work.'
                : 'DataMind AI personalizes domain context, statistical confidence defaults, and executive reports to your analyst profile. Sign in once to create your profile and enter the workspace.'}
            </p>
          </div>

          <ul className="space-y-4 border-t border-slate-800/90 pt-8 text-sm">
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-300">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-white">Automatic Dataset Profiling</p>
                <p className="text-xs text-slate-400">
                  CSV and multi-sheet Excel diagnostics computed directly in browser memory.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-300">
                <BrainCircuit className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-white">Tailored AI Recommendations</p>
                <p className="text-xs text-slate-400">
                  Your saved domain and confidence defaults guide ML and statistical advice.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-300">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-white">Export-Ready Reports</p>
                <p className="text-xs text-slate-400">
                  Generate 15-section executive PDF, print, CSV, and Markdown briefs anytime.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <div className="mt-10 flex items-center gap-2 border-t border-slate-800/80 pt-6 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>Your profile is private to your account; uploaded datasets stay in session memory.</span>
        </div>
      </aside>

      {/* Right Onboarding Surface */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-12 lg:py-12">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {!firebaseUser ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-blue-700">
                  Step 1 of 2 · Sign In
                </p>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                  Welcome to DataMind AI
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Continue with your Google account to create your personal analyst profile and save your workspace preferences across sessions.
                </p>
              </div>

              {authError && (
                <div className="space-y-2.5">
                  <ErrorMessage
                    title="Sign-in failed"
                    message={authError}
                    onDismiss={onClearAuthError}
                  />
                  {authSuggestNewTab && typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open DataMind AI in a new browser tab</span>
                    </a>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void onGoogleSignIn()}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSigningIn ? (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
                ) : (
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <p className="text-xs text-slate-500">
                Next, you will enter your display name, role, and default analytics preferences before entering the dashboard.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-blue-700">
                    Step 2 of 2 · Complete Profile
                  </p>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                    Create Your Analyst Profile
                  </h2>
                  <p className="text-xs text-slate-600">
                    Signed in as <span className="font-medium text-slate-900">{firebaseUser.email}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Switch account</span>
                </button>
              </div>

              {(localError || profileError) && (
                <ErrorMessage
                  title="Could not save profile"
                  message={localError ?? profileError ?? ''}
                  onDismiss={() => {
                    setLocalError(null);
                    onClearProfileError();
                  }}
                />
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onboard-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="onboard-name"
                    type="text"
                    required
                    minLength={PROFILE_CONSTRAINTS.displayNameMinLength}
                    maxLength={PROFILE_CONSTRAINTS.displayNameMaxLength}
                    value={form.displayName}
                    onChange={(e) => {
                      setLocalError(null);
                      setForm({ ...form, displayName: e.target.value });
                    }}
                    placeholder="e.g., Priya Sharma"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboard-role"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Role / Title <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="onboard-role"
                    type="text"
                    list="role-suggestions"
                    required
                    minLength={PROFILE_CONSTRAINTS.roleTitleMinLength}
                    maxLength={PROFILE_CONSTRAINTS.roleTitleMaxLength}
                    value={form.roleTitle}
                    onChange={(e) => {
                      setLocalError(null);
                      setForm({ ...form, roleTitle: e.target.value });
                    }}
                    placeholder="e.g., Data Analyst"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                  <datalist id="role-suggestions">
                    {ROLE_SUGGESTIONS.map((role) => (
                      <option key={role} value={role} />
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="onboard-org"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Organization / University <span className="text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="onboard-org"
                    type="text"
                    maxLength={PROFILE_CONSTRAINTS.organizationMaxLength}
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                    placeholder="e.g., Department of Analytics"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboard-domain"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Default Business Domain
                  </label>
                  <select
                    id="onboard-domain"
                    value={form.defaultDomainContext}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        defaultDomainContext: e.target.value as WorkspaceSettings['defaultDomainContext'],
                      })
                    }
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
                    htmlFor="onboard-confidence"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Statistical Confidence
                  </label>
                  <select
                    id="onboard-confidence"
                    value={form.confidenceThreshold}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        confidenceThreshold: e.target.value as WorkspaceSettings['confidenceThreshold'],
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                  >
                    <option value="0.90">90% (alpha = 0.10)</option>
                    <option value="0.95">95% (alpha = 0.05)</option>
                    <option value="0.99">99% (alpha = 0.01)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="onboard-missing"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Missing Value Strategy
                  </label>
                  <select
                    id="onboard-missing"
                    value={form.missingValueStrategy}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        missingValueStrategy: e.target.value as WorkspaceSettings['missingValueStrategy'],
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="flag-only">Flag during profiling (non-destructive)</option>
                    <option value="median-mode">Recommend median / mode imputation</option>
                    <option value="drop-sparse">Recommend dropping sparse columns</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="onboard-format"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Default Report Format
                  </label>
                  <select
                    id="onboard-format"
                    value={form.defaultExportFormat}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        defaultExportFormat: e.target.value as WorkspaceSettings['defaultExportFormat'],
                      })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="print">Executive Report &amp; PDF (Print-ready)</option>
                    <option value="markdown">Markdown (.md)</option>
                    <option value="json">Structured JSON (.json)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="onboard-goal"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Primary Analytics Goal <span className="text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="onboard-goal"
                    rows={2}
                    maxLength={PROFILE_CONSTRAINTS.primaryGoalMaxLength}
                    value={form.primaryGoal}
                    onChange={(e) => setForm({ ...form, primaryGoal: e.target.value })}
                    placeholder="e.g., Churn prediction, sales forecasting, or coursework data exploration."
                    className="mt-1.5 w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingProfile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmittingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Creating Profile...</span>
                  </>
                ) : (
                  <>
                    <span>Create Profile &amp; Enter Workspace</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
