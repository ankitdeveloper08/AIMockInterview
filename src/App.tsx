import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedbackView } from './components/FeedbackView';
import { HistoryView } from './components/HistoryView';
import { JobPositionView } from './components/JobPositionView';
import { LiveInterviewView } from './components/LiveInterviewView';
import { Navbar } from './components/Navbar';
import { SignInView } from './components/SignInView';
import { SetupView } from './components/SetupView';
import { DEFAULT_TOPICS_BY_ROLE, FALLBACK_VOICES, JOB_POSITION_TOPICS } from './lib/constants';
import { auth, getAuthIdToken, googleProvider, testConnection } from './lib/firebase';
import {
  deleteInterviewRecord,
  ensureUserProfile,
  listUserInterviews,
  saveInterviewSession,
  updateUserPreferences,
} from './lib/interviewStore';
import type {
  AppView,
  FeedbackReport,
  InterviewConfig,
  SavedInterviewRecord,
  TranscriptEntry,
  VoiceOption,
} from './types/interview';

const INITIAL_CONFIG: InterviewConfig = {
  role: '.NET Developer',
  customRole: '',
  experienceLevel: '3–5 years',
  interviewType: 'Technical Interview',
  difficulty: 'Medium',
  durationMinutes: 15,
  voiceName: 'Zephyr',
  topics: DEFAULT_TOPICS_BY_ROLE['.NET Developer'],
  resume: null,
};

function AkAiMockInterviewApp() {
  const [activeView, setActiveView] = useState<AppView>('setup');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('cadence_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [positionSelected, setPositionSelected] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>(FALLBACK_VOICES);
  const [config, setConfig] = useState<InterviewConfig>(INITIAL_CONFIG);
  const [sessionActive, setSessionActive] = useState(false);

  // Feedback generation state
  const [feedbackReport, setFeedbackReport] = useState<FeedbackReport | null>(null);
  const [feedbackMeta, setFeedbackMeta] = useState<{
    role: string;
    experienceLevel: string;
    interviewType: string;
    difficulty: string;
    actualDurationSec: number;
    questionCount: number;
  } | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [lastFinishedPayload, setLastFinishedPayload] = useState<{
    transcript: TranscriptEntry[];
    actualDurationSec: number;
    questionCount: number;
  } | null>(null);

  // History state
  const [historyRecords, setHistoryRecords] = useState<SavedInterviewRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('cadence_theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  // Verify Firestore connectivity once on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Load dynamic AI voices from server
  useEffect(() => {
    let active = true;
    fetch('/api/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.voices && Array.isArray(data.voices) && data.voices.length > 0) {
          setVoices(data.voices as VoiceOption[]);
        }
      })
      .catch(() => {
        // Fallback voices already initialized
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshHistory = useCallback(async (uid: string) => {
    setHistoryLoading(true);
    try {
      const records = await listUserInterviews(uid);
      setHistoryRecords(records);
    } catch (err) {
      console.error('Failed to load interview history:', err);
      setNotice('Could not load interview history right now. Please try again.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // Firebase Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        try {
          const profile = await ensureUserProfile(config.voiceName, theme);
          if (profile) {
            setConfig((prev) => ({
              ...prev,
              voiceName: profile.preferredVoice || prev.voiceName,
            }));
          }
        } catch (err) {
          console.warn('Profile sync warning:', err);
        }
        await refreshHistory(currentUser.uid);
      } else {
        setHistoryRecords([]);
        setPositionSelected(false);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshHistory]);

  const handleSignIn = useCallback(async (): Promise<User | null> => {
    setNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Sign-in cancelled. Sign in with Google when you are ready to start.'
          : 'Could not complete sign-in. Please allow popups and try again.';
      setNotice(msg);
      return null;
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setSessionActive(false);
    setNotice(null);
    setPositionSelected(false);
    await signOut(auth);
    setActiveView('setup');
  }, []);

  const handleSelectPosition = useCallback((position: string) => {
    const role = position === 'Software Engineer' ? 'Software Engineer' : 'Custom role';
    setConfig((prev) => ({
      ...prev,
      role,
      customRole: role === 'Custom role' ? position : '',
      topics: JOB_POSITION_TOPICS[position] || DEFAULT_TOPICS_BY_ROLE[role],
    }));
    setPositionSelected(true);
    setActiveView('setup');
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (auth.currentUser) {
        void updateUserPreferences({ theme: next });
      }
      return next;
    });
  }, []);

  const handleChangeConfig = useCallback((next: InterviewConfig) => {
    setConfig((prev) => {
      if (auth.currentUser && prev.voiceName !== next.voiceName) {
        void updateUserPreferences({ preferredVoice: next.voiceName });
      }
      return next;
    });
  }, []);

  const handleStartInterview = useCallback(async () => {
    setNotice(null);
    if (config.role === 'Custom role' && !config.customRole.trim()) {
      setNotice('Please enter a custom role title before starting.');
      return;
    }
    if (!auth.currentUser) {
      const signedIn = await handleSignIn();
      if (!signedIn) return;
    }
    setFeedbackReport(null);
    setFeedbackError(null);
    setSessionActive(true);
    setActiveView('live');
  }, [config.customRole, config.role, handleSignIn]);

  const runFeedbackGeneration = useCallback(
    async (payload: {
      transcript: TranscriptEntry[];
      actualDurationSec: number;
      questionCount: number;
    }) => {
      const effectiveRole =
        config.role === 'Custom role'
          ? config.customRole.trim() || 'Software Engineer'
          : config.role;

      const meta = {
        role: effectiveRole,
        experienceLevel: config.experienceLevel,
        interviewType: config.interviewType,
        difficulty: config.difficulty,
        actualDurationSec: payload.actualDurationSec,
        questionCount: payload.questionCount,
      };
      setFeedbackMeta(meta);
      setFeedbackLoading(true);
      setFeedbackError(null);
      setActiveView('feedback');

      try {
        const token = await getAuthIdToken();
        if (!token) {
          setFeedbackError('Your session expired. Please sign in and retry analysis.');
          return;
        }

        const response = await fetch('/api/feedback/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            role: effectiveRole,
            experienceLevel: config.experienceLevel,
            interviewType: config.interviewType,
            difficulty: config.difficulty,
            actualDurationSec: payload.actualDurationSec,
            topics: config.topics,
            transcript: payload.transcript,
          }),
        });

        const rawText = await response.text();
        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          setFeedbackError(
            'The backend API returned HTML instead of JSON. Make sure the server is running via "npm run dev" (not "vite" or "npm run preview").'
          );
          return;
        }

        const data = rawText ? JSON.parse(rawText) : {};
        if (!response.ok) {
          setFeedbackError(data.error || 'Could not generate performance feedback.');
          return;
        }

        const report = data.feedback as FeedbackReport;
        setFeedbackReport(report);

        // Save completed session to Firestore
        if (auth.currentUser) {
          try {
            const saved = await saveInterviewSession({
              config,
              actualDurationSec: payload.actualDurationSec,
              questionCount: payload.questionCount,
              transcript: payload.transcript,
              feedback: report,
            });
            if (saved) {
              setHistoryRecords((prev) => [saved, ...prev]);
            }
          } catch (saveErr) {
            console.error('Could not save interview record:', saveErr);
            setNotice('Your report is ready, though saving to cloud history failed.');
          }
        }
      } catch (err) {
        setFeedbackError(err instanceof Error ? err.message : 'Feedback analysis failed.');
      } finally {
        setFeedbackLoading(false);
      }
    },
    [config]
  );

  const handleFinishInterview = useCallback(
    (payload: {
      transcript: TranscriptEntry[];
      actualDurationSec: number;
      questionCount: number;
    }) => {
      setSessionActive(false);
      setLastFinishedPayload(payload);
      void runFeedbackGeneration(payload);
    },
    [runFeedbackGeneration]
  );

  const handleOpenSavedReport = useCallback((record: SavedInterviewRecord) => {
    setFeedbackReport(record.feedback);
    setFeedbackMeta({
      role: record.role,
      experienceLevel: record.experienceLevel,
      interviewType: record.interviewType,
      difficulty: record.difficulty,
      actualDurationSec: record.actualDurationSec,
      questionCount: record.questionCount,
    });
    setFeedbackError(null);
    setFeedbackLoading(false);
    setActiveView('feedback');
  }, []);

  const handleDeleteHistory = useCallback(async (id: string) => {
    await deleteInterviewRecord(id);
    setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Subtle ambient top mesh gradient */}
      <div
        className="fixed inset-x-0 top-0 h-[420px] pointer-events-none opacity-60 dark:opacity-45 -z-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 50% at 50% -10%, rgba(79,70,229,0.22), rgba(124,58,237,0.10) 45%, transparent 75%)',
        }}
      />

      {authLoading ? (
        <main className="relative z-10 flex min-h-screen items-center justify-center">
          <div
            role="status"
            aria-label="Checking sign-in status"
            className="h-9 w-9 animate-spin rounded-full border-2 border-indigo-500/30 border-t-indigo-500"
          />
        </main>
      ) : !user ? (
        <SignInView
          theme={theme}
          error={notice}
          onToggleTheme={handleToggleTheme}
          onSignIn={() => void handleSignIn()}
        />
      ) : (
        <>
          <Navbar
            activeView={activeView}
            hasActiveSession={sessionActive}
            hasFeedbackReport={Boolean(feedbackReport || feedbackLoading)}
            theme={theme}
            user={user}
            authLoading={authLoading}
            onNavigate={(view) => {
              setNotice(null);
              setActiveView(view);
            }}
            onToggleTheme={handleToggleTheme}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
          />

          {notice && (
            <div className="relative z-20 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
              <div className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-sm text-indigo-800 dark:text-indigo-200">
                <span>{notice}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="text-xs font-medium underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <main className="relative z-10 flex-1">
            {activeView === 'setup' && !positionSelected ? (
              <JobPositionView onStartInterview={handleSelectPosition} />
            ) : (
              <>
            {activeView === 'setup' && (
              <SetupView
                config={config}
                voices={voices}
                user={user}
                onChangeConfig={handleChangeConfig}
                onStartInterview={() => void handleStartInterview()}
                onRequestSignIn={() => void handleSignIn()}
                onChangePosition={() => setPositionSelected(false)}
              />
            )}

            {activeView === 'live' && sessionActive && (
              <LiveInterviewView
                config={config}
                voices={voices}
                onFinishInterview={handleFinishInterview}
                onChangeVoice={(voiceName) => handleChangeConfig({ ...config, voiceName })}
                onExitWithoutSave={() => {
                  setSessionActive(false);
                  setActiveView('setup');
                }}
              />
            )}

            {activeView === 'feedback' && (
              <FeedbackView
                report={feedbackReport}
                meta={feedbackMeta}
                loading={feedbackLoading}
                error={feedbackError}
                onStartNew={() => setActiveView('setup')}
                onViewHistory={() => setActiveView('history')}
                onRetryGenerate={
                  lastFinishedPayload
                    ? () => void runFeedbackGeneration(lastFinishedPayload)
                    : undefined
                }
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                user={user}
                records={historyRecords}
                loading={historyLoading}
                onSignIn={() => void handleSignIn()}
                onStartNew={() => setActiveView('setup')}
                onOpenReport={handleOpenSavedReport}
                onDeleteRecord={handleDeleteHistory}
              />
            )}
              </>
            )}
          </main>

          {activeView !== 'live' && (
            <footer className="relative z-10 border-t border-slate-200/70 dark:border-slate-800/70 mt-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>AV_AI_Mock_Interivew — Real-time AI mock interview studio</span>
                <span>All transcripts and scores are private to your account</span>
              </div>
            </footer>
          )}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AkAiMockInterviewApp />
    </ErrorBoundary>
  );
}
