import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { ProfileGate } from './components/auth/ProfileGate';
import { AppShell } from './components/layout/AppShell';
import { NAV_ITEMS } from './config/navigation';
import { auth, mapFirebaseAuthError, signInWithGooglePopup } from './firebase';
import { switchDatasetWorksheet } from './services/dataProcessing';
import { profileDataset } from './services/dataProfiling';
import { computeEmpiricalStatistics } from './services/statisticalAnalysis';
import {
  createUserProfile,
  getUserProfile,
  updateUserProfile,
} from './services/userProfileService';
import {
  DEFAULT_WORKSPACE_SETTINGS,
  type AnalysisSession,
  type DatasetRecord,
  type GeminiBusinessInsightsResult,
  type GeminiDatasetAnalysis,
  type GeminiMlRecommendationsResult,
  type GeminiStatisticalAnalysisResult,
  type NavSectionId,
  type UserProfile,
  type UserProfileInput,
  type WorkspaceSettings,
} from './types/analytics';
import { AiRecommendationsView } from './views/AiRecommendationsView';
import { BusinessInsightsView } from './views/BusinessInsightsView';
import { DashboardView } from './views/DashboardView';
import { DataProfilingView } from './views/DataProfilingView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import { StatisticalAnalysisView } from './views/StatisticalAnalysisView';
import { UploadDatasetView } from './views/UploadDatasetView';

const SETTINGS_STORAGE_KEY = 'datamind_workspace_settings_v1';

const VALID_SECTIONS = new Set<NavSectionId>(NAV_ITEMS.map((item) => item.id));

function readSectionFromHash(): NavSectionId {
  if (typeof window === 'undefined') return 'dashboard';
  const raw = window.location.hash.replace(/^#\/?/, '') as NavSectionId;
  return VALID_SECTIONS.has(raw) ? raw : 'dashboard';
}

function readStoredSettings(): WorkspaceSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as WorkspaceSettings) : DEFAULT_WORKSPACE_SETTINGS;
  } catch {
    return DEFAULT_WORKSPACE_SETTINGS;
  }
}

function getAnalysisCacheKey(dataset: DatasetRecord | null): string | null {
  if (!dataset) return null;
  return `${dataset.id}::${dataset.selectedWorksheet ?? 'csv'}`;
}

function stripDatasetCacheKeys<T>(
  prev: Record<string, T>,
  datasetId: string,
): Record<string, T> {
  const next = { ...prev };
  for (const key of Object.keys(next)) {
    if (key.startsWith(`${datasetId}::`)) delete next[key];
  }
  return next;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSubmittingProfile, setIsSubmittingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuggestNewTab, setAuthSuggestNewTab] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const loadingProfileUidRef = useRef<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSectionId>(() =>
    readSectionFromHash(),
  );
  const [settings, setSettings] = useState<WorkspaceSettings>(() =>
    readStoredSettings(),
  );

  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisSession[]>([]);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [geminiAnalysesByKey, setGeminiAnalysesByKey] = useState<
    Record<string, GeminiDatasetAnalysis>
  >({});
  const [mlRecommendationsByKey, setMlRecommendationsByKey] = useState<
    Record<string, GeminiMlRecommendationsResult>
  >({});
  const [statisticalAnalysesByKey, setStatisticalAnalysesByKey] = useState<
    Record<string, GeminiStatisticalAnalysisResult>
  >({});
  const [businessInsightsByKey, setBusinessInsightsByKey] = useState<
    Record<string, GeminiBusinessInsightsResult>
  >({});

  const loadProfileForUser = async (user: User) => {
    if (loadingProfileUidRef.current === user.uid) return;
    loadingProfileUidRef.current = user.uid;
    setProfileLoading(true);
    setProfileError(null);
    try {
      const profile = await getUserProfile(user.uid);
      setUserProfile(profile);
      if (profile) {
        setSettings({
          defaultDomainContext: profile.defaultDomainContext,
          missingValueStrategy: profile.missingValueStrategy,
          confidenceThreshold: profile.confidenceThreshold,
          defaultExportFormat: profile.defaultExportFormat,
          persistRecentSession: false,
        });
      }
    } catch (err) {
      let detail = 'Unable to load your saved profile right now.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          if (parsed?.error) detail = parsed.error;
        } catch {
          detail = err.message;
        }
      }
      setProfileError(`${detail} You can still switch accounts or retry.`);
    } finally {
      loadingProfileUidRef.current = null;
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        loadingProfileUidRef.current = null;
        setUserProfile(null);
        setProfileLoading(false);
        return;
      }
      void loadProfileForUser(user);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveSection(readSectionFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [settings]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSuggestNewTab(false);
    setIsSigningIn(true);
    try {
      const credential = await signInWithGooglePopup();
      if (credential.user) {
        setFirebaseUser(credential.user);
        setAuthReady(true);
        await loadProfileForUser(credential.user);
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setAuthSuggestNewTab(mapped.suggestNewTab);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setProfileError(null);
    await signOut(auth);
    setUserProfile(null);
    handleClearWorkspace();
  };

  const handleCreateProfile = async (input: UserProfileInput) => {
    if (!firebaseUser) return;
    setProfileError(null);
    setIsSubmittingProfile(true);
    try {
      const created = await createUserProfile(firebaseUser, input);
      setUserProfile(created);
      setSettings({
        defaultDomainContext: created.defaultDomainContext,
        missingValueStrategy: created.missingValueStrategy,
        confidenceThreshold: created.confidenceThreshold,
        defaultExportFormat: created.defaultExportFormat,
        persistRecentSession: false,
      });
      navigateTo('dashboard');
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : 'Could not create your profile. Please try again.',
      );
    } finally {
      setIsSubmittingProfile(false);
    }
  };

  const handleUpdateProfile = async (input: UserProfileInput) => {
    if (!userProfile) return;
    const updated = await updateUserProfile(
      userProfile.uid,
      input,
      userProfile.photoURL,
    );
    setUserProfile((prev) => (prev ? { ...prev, ...updated } : prev));
  };

  const navigateTo = (section: NavSectionId) => {
    setActiveSection(section);
    if (window.location.hash !== `#${section}`) {
      window.location.hash = section;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeDataset = useMemo(
    () => datasets.find((ds) => ds.id === activeDatasetId) ?? null,
    [activeDatasetId, datasets],
  );

  const activeProfile = useMemo(
    () => (activeDataset ? profileDataset(activeDataset) : null),
    [activeDataset],
  );

  const activeEmpiricalStats = useMemo(
    () =>
      activeDataset && activeProfile
        ? computeEmpiricalStatistics(activeDataset, activeProfile)
        : null,
    [activeDataset, activeProfile],
  );

  const activeAnalysisKey = getAnalysisCacheKey(activeDataset);
  const activeGeminiAnalysis = activeAnalysisKey
    ? geminiAnalysesByKey[activeAnalysisKey] ?? null
    : null;
  const activeMlRecommendations = activeAnalysisKey
    ? mlRecommendationsByKey[activeAnalysisKey] ?? null
    : null;
  const activeStatisticalAnalysis = activeAnalysisKey
    ? statisticalAnalysesByKey[activeAnalysisKey] ?? null
    : null;
  const activeBusinessInsights = activeAnalysisKey
    ? businessInsightsByKey[activeAnalysisKey] ?? null
    : null;

  const handleDatasetUploaded = (dataset: DatasetRecord, replaceId?: string) => {
    if (replaceId) {
      setDatasets((prev) =>
        prev.map((existing) => (existing.id === replaceId ? dataset : existing)),
      );
      setAnalyses((prev) => [
        {
          id: `an_${Date.now()}`,
          datasetId: dataset.id,
          datasetName: dataset.fileName,
          createdAt: dataset.uploadedAt,
          status: 'profiled',
          summary: `Replaced dataset · ${dataset.rowCount.toLocaleString()} rows across ${dataset.columnCount} columns${
            dataset.selectedWorksheet ? ` (${dataset.selectedWorksheet})` : ''
          }`,
        },
        ...prev.filter((an) => an.datasetId !== replaceId),
      ]);
      setGeminiAnalysesByKey((prev) => stripDatasetCacheKeys(prev, replaceId));
      setMlRecommendationsByKey((prev) => stripDatasetCacheKeys(prev, replaceId));
      setStatisticalAnalysesByKey((prev) => stripDatasetCacheKeys(prev, replaceId));
      setBusinessInsightsByKey((prev) => stripDatasetCacheKeys(prev, replaceId));
    } else {
      setDatasets((prev) => [dataset, ...prev]);
      setAnalyses((prev) => [
        {
          id: `an_${Date.now()}`,
          datasetId: dataset.id,
          datasetName: dataset.fileName,
          createdAt: dataset.uploadedAt,
          status: 'profiled',
          summary: `Parsed ${dataset.rowCount.toLocaleString()} rows across ${dataset.columnCount} columns${
            dataset.selectedWorksheet ? ` (${dataset.selectedWorksheet})` : ''
          }`,
        },
        ...prev,
      ]);
    }

    setActiveDatasetId(dataset.id);
  };

  const handleSelectWorksheet = (datasetId: string, worksheetName: string) => {
    const targetDataset = datasets.find((ds) => ds.id === datasetId);
    if (!targetDataset) return;

    const updated = switchDatasetWorksheet(targetDataset, worksheetName);
    const worksheetKey = getAnalysisCacheKey(updated);
    const hasCachedAnalysis = Boolean(
      worksheetKey &&
        (geminiAnalysesByKey[worksheetKey] ||
          mlRecommendationsByKey[worksheetKey] ||
          statisticalAnalysesByKey[worksheetKey] ||
          businessInsightsByKey[worksheetKey]),
    );

    setDatasets((prev) =>
      prev.map((ds) => (ds.id === datasetId ? updated : ds)),
    );
    setAnalyses((prev) =>
      prev.map((an) =>
        an.datasetId === datasetId
          ? {
              ...an,
              status: hasCachedAnalysis ? 'analyzed' : 'profiled',
              summary: `Parsed ${updated.rowCount.toLocaleString()} rows across ${updated.columnCount} columns (${worksheetName})`,
            }
          : an,
      ),
    );
  };

  const handleGeminiAnalysisComplete = (
    dataset: DatasetRecord,
    analysis: GeminiDatasetAnalysis | null,
    mlResult: GeminiMlRecommendationsResult | null,
  ) => {
    const key = getAnalysisCacheKey(dataset);
    if (key) {
      if (analysis) {
        setGeminiAnalysesByKey((prev) => ({
          ...prev,
          [key]: analysis,
        }));
      }
      if (mlResult) {
        setMlRecommendationsByKey((prev) => ({
          ...prev,
          [key]: mlResult,
        }));
      }
    }
    if (analysis && mlResult) {
      setAnalyses((prev) =>
        prev.map((an) =>
          an.datasetId === dataset.id
            ? {
                ...an,
                status: 'analyzed',
                summary: `Gemini analyzed ${dataset.rowCount.toLocaleString()} rows · ${mlResult.objective_recommendations.length} ML objectives`,
              }
            : an,
        ),
      );
    }
  };

  const handleStatisticsComplete = (
    dataset: DatasetRecord,
    result: GeminiStatisticalAnalysisResult,
  ) => {
    const key = getAnalysisCacheKey(dataset);
    if (key) {
      setStatisticalAnalysesByKey((prev) => ({
        ...prev,
        [key]: result,
      }));
    }
    setAnalyses((prev) =>
      prev.map((an) =>
        an.datasetId === dataset.id
          ? {
              ...an,
              status: 'analyzed',
              summary:
                an.status === 'analyzed'
                  ? an.summary
                  : `Statistical analysis completed · ${result.recommended_techniques.length} recommended techniques`,
            }
          : an,
      ),
    );
  };

  const handleBusinessInsightsComplete = (
    dataset: DatasetRecord,
    result: GeminiBusinessInsightsResult,
  ) => {
    const key = getAnalysisCacheKey(dataset);
    if (key) {
      setBusinessInsightsByKey((prev) => ({
        ...prev,
        [key]: result,
      }));
    }
    setAnalyses((prev) =>
      prev.map((an) =>
        an.datasetId === dataset.id
          ? {
              ...an,
              status: 'analyzed',
              summary:
                an.status === 'analyzed'
                  ? an.summary
                  : `Business intelligence generated · ${result.business_opportunities.length} opportunities`,
            }
          : an,
      ),
    );
  };

  const handleRemoveDataset = (datasetId: string) => {
    setDatasets((prev) => {
      const next = prev.filter((ds) => ds.id !== datasetId);
      if (activeDatasetId === datasetId) {
        setActiveDatasetId(next[0]?.id ?? null);
      }
      return next;
    });
    setAnalyses((prev) => prev.filter((an) => an.datasetId !== datasetId));
    setGeminiAnalysesByKey((prev) => stripDatasetCacheKeys(prev, datasetId));
    setMlRecommendationsByKey((prev) => stripDatasetCacheKeys(prev, datasetId));
    setStatisticalAnalysesByKey((prev) => stripDatasetCacheKeys(prev, datasetId));
    setBusinessInsightsByKey((prev) => stripDatasetCacheKeys(prev, datasetId));
  };

  const handleClearWorkspace = () => {
    setDatasets([]);
    setAnalyses([]);
    setActiveDatasetId(null);
    setGeminiAnalysesByKey({});
    setMlRecommendationsByKey({});
    setStatisticalAnalysesByKey({});
    setBusinessInsightsByKey({});
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <DashboardView
            datasets={datasets}
            activeDataset={activeDataset}
            analyses={analyses}
            onNavigate={navigateTo}
            onSelectDataset={setActiveDatasetId}
          />
        );
      case 'upload':
        return (
          <UploadDatasetView
            datasets={datasets}
            activeDataset={activeDataset}
            onDatasetUploaded={handleDatasetUploaded}
            onSelectDataset={setActiveDatasetId}
            onSelectWorksheet={handleSelectWorksheet}
            onRemoveDataset={handleRemoveDataset}
            onNavigate={navigateTo}
          />
        );
      case 'profiling':
        return (
          <DataProfilingView
            activeDataset={activeDataset}
            profile={activeProfile}
            onSelectWorksheet={handleSelectWorksheet}
            onNavigate={navigateTo}
          />
        );
      case 'recommendations':
        return (
          <AiRecommendationsView
            activeDataset={activeDataset}
            profile={activeProfile}
            settings={settings}
            analysisResult={activeGeminiAnalysis}
            mlRecommendations={activeMlRecommendations}
            onAnalysisComplete={handleGeminiAnalysisComplete}
            onNavigate={navigateTo}
          />
        );
      case 'statistics':
        return (
          <StatisticalAnalysisView
            activeDataset={activeDataset}
            profile={activeProfile}
            empiricalStats={activeEmpiricalStats}
            settings={settings}
            geminiAnalysis={activeGeminiAnalysis}
            statisticalAnalysis={activeStatisticalAnalysis}
            onStatisticsComplete={handleStatisticsComplete}
            onNavigate={navigateTo}
          />
        );
      case 'insights':
        return (
          <BusinessInsightsView
            activeDataset={activeDataset}
            profile={activeProfile}
            empiricalStats={activeEmpiricalStats}
            settings={settings}
            geminiAnalysis={activeGeminiAnalysis}
            businessInsights={activeBusinessInsights}
            onInsightsComplete={handleBusinessInsightsComplete}
            onNavigate={navigateTo}
          />
        );
      case 'reports':
        return (
          <ReportsView
            activeDataset={activeDataset}
            profile={activeProfile}
            empiricalStats={activeEmpiricalStats}
            geminiAnalysis={activeGeminiAnalysis}
            mlRecommendations={activeMlRecommendations}
            statisticalAnalysis={activeStatisticalAnalysis}
            businessInsightsResult={activeBusinessInsights}
            settings={settings}
            onNavigate={navigateTo}
          />
        );
      case 'settings':
        return (
          <SettingsView
            settings={settings}
            userProfile={userProfile}
            onSaveSettings={setSettings}
            onUpdateProfile={handleUpdateProfile}
            onSignOut={handleSignOut}
            onClearWorkspace={handleClearWorkspace}
            hasWorkspaceData={datasets.length > 0 || analyses.length > 0}
          />
        );
    }
  };

  if (!authReady || !firebaseUser || profileLoading || !userProfile) {
    return (
      <ProfileGate
        authReady={authReady}
        firebaseUser={firebaseUser}
        profileLoading={profileLoading}
        isSigningIn={isSigningIn}
        isSubmittingProfile={isSubmittingProfile}
        authError={authError}
        authSuggestNewTab={authSuggestNewTab}
        profileError={profileError}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onCreateProfile={handleCreateProfile}
        onClearAuthError={() => {
          setAuthError(null);
          setAuthSuggestNewTab(false);
        }}
        onClearProfileError={() => setProfileError(null)}
      />
    );
  }

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={navigateTo}
      activeDataset={activeDataset}
      userProfile={userProfile}
      onSignOut={() => void handleSignOut()}
    >
      {renderSection()}
    </AppShell>
  );
}
