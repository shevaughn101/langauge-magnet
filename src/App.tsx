import { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookOpen, GraduationCap, Languages, Link2, MessageSquare } from 'lucide-react';
import { ConnectedSpeechView } from './components/ConnectedSpeechView.tsx';
import { EverydayScenariosView } from './components/EverydayScenariosView.tsx';
import { LanguageCourseView } from './components/LanguageCourseView.tsx';
import { OwnerGateBanner } from './components/OwnerGateBanner.tsx';
import { ProgressView } from './components/ProgressView.tsx';
import { SpanishCourseView } from './components/SpanishCourseView.tsx';
import { SplashScreen } from './components/SplashScreen.tsx';
import { TrilingualStudioView } from './components/TrilingualStudioView.tsx';
import { TutorChatView } from './components/TutorChatView.tsx';
import {
  loadProgress,
  recordPromptPractice,
  resetProgress,
  saveProgress,
  toggleDayComplete,
  toggleTrilingualSetComplete,
} from './lib/progress.ts';
import { initSpeechVoices } from './lib/speech.ts';
import { DIALECT_INFO, type DrillMode, type LanguageCode, type LearnerProgress } from './lib/types.ts';

type ActiveTab = 'spanish' | 'tutor' | 'flow' | 'studio' | 'scenarios' | 'progress';

interface LockState {
  checked: boolean;
  allowed: boolean;
  misconfigured: boolean;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [tab, setTab] = useState<ActiveTab>('spanish');
  const [activeCourseLang, setActiveCourseLang] = useState<LanguageCode>('es');
  const [progress, setProgress] = useState<LearnerProgress>(() => loadProgress());
  const [lockState, setLockState] = useState<LockState>({
    checked: false,
    allowed: true,
    misconfigured: false,
  });

  const checkOwnerLock = useCallback(async () => {
    try {
      const res = await fetch('/api/owner-auth', { cache: 'no-store' });
      if (!res.ok && res.status !== 503) {
        // Static local dev server without serverless API -> keep app open locally.
        setLockState({ checked: true, allowed: true, misconfigured: false });
        return;
      }
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setLockState({ checked: true, allowed: true, misconfigured: false });
        return;
      }
      const data = (await res.json()) as { allowed?: boolean; reason?: string };
      setLockState({
        checked: true,
        allowed: data.allowed !== false,
        misconfigured: data.reason === 'misconfigured_fail_closed',
      });
    } catch {
      setLockState({ checked: true, allowed: true, misconfigured: false });
    }
  }, []);

  useEffect(() => {
    checkOwnerLock();
    initSpeechVoices();
  }, [checkOwnerLock]);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  if (lockState.checked && !lockState.allowed) {
    return <OwnerGateBanner misconfigured={lockState.misconfigured} onUnlocked={checkOwnerLock} />;
  }

  const handleToggleDay = (day: number) => setProgress((p) => toggleDayComplete(p, day));
  const handleToggleSet = (id: string) => setProgress((p) => toggleTrilingualSetComplete(p, id));
  const handlePractice = useCallback(
    (promptId: string, mode: DrillMode) => setProgress((p) => recordPromptPractice(p, promptId, mode)),
    [],
  );
  const handleUpdatePrefs = (patch: Partial<LearnerProgress['preferences']>) =>
    setProgress((p) => ({ ...p, preferences: { ...p.preferences, ...patch } }));

  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  if (showSplash) {
    return <SplashScreen onDone={handleSplashDone} />;
  }

  return (
    <div className="min-h-screen bg-[#f7f5f0] text-[#18181b]">
      <header className="sticky top-0 z-20 border-b border-[#e4e0d8] bg-[#f7f5f0]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 font-mono text-xs font-bold text-white">
              60D
            </span>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-zinc-900">
                Everyday Language Transfer Studio
              </h1>
              <p className="text-[11px] text-zinc-600">ES-MX · FR-FR · ZH-CN · KO-KR</p>
            </div>
          </div>

          <nav aria-label="Primary sections" className="flex items-center gap-1 rounded-xl border border-[#e4e0d8] bg-white p-1">
            <button
              onClick={() => setTab('spanish')}
              aria-current={tab === 'spanish' ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                tab === 'spanish' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Learn
            </button>
            <button
              onClick={() => setTab('tutor')}
              aria-current={tab === 'tutor' ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                tab === 'tutor' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              1-on-1 Teacher
            </button>
            <button
              onClick={() => setTab('flow')}
              aria-current={tab === 'flow' ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                tab === 'flow' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              Natural Flow
            </button>
            <button
              onClick={() => setTab('studio')}
              aria-current={tab === 'studio' ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                tab === 'studio' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <Languages className="h-3.5 w-3.5" aria-hidden="true" />
              4-Lang Studio
            </button>
            <button
              onClick={() => setTab('scenarios')}
              aria-current={tab === 'scenarios' ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                tab === 'scenarios' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Everyday Chat
            </button>
            <button
              onClick={() => setTab('progress')}
              aria-current={tab === 'progress' ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                tab === 'progress' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Progress
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {tab === 'spanish' && (
          <div className="space-y-5">
            {/* Prominent 4-Language Course Switcher */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#e4e0d8] bg-white p-3 shadow-xs">
              <span className="px-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Choose language:
              </span>
              {(['es', 'fr', 'zh', 'ko'] as LanguageCode[]).map((code) => {
                const selected = activeCourseLang === code;
                const badgeStyles: Record<LanguageCode, string> = {
                  es: 'border-amber-600 bg-amber-50 text-amber-950',
                  fr: 'border-sky-600 bg-sky-50 text-sky-950',
                  zh: 'border-teal-600 bg-teal-50 text-teal-950',
                  ko: 'border-indigo-600 bg-indigo-50 text-indigo-950',
                };
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveCourseLang(code)}
                    className={`min-h-[40px] rounded-xl border-2 px-3.5 text-sm font-semibold transition ${
                      selected
                        ? badgeStyles[code]
                        : 'border-[#e4e0d8] bg-[#f7f5f0] text-zinc-700 hover:bg-white'
                    }`}
                  >
                    {DIALECT_INFO[code].label}{' '}
                    <span className="font-mono text-[11px] font-medium opacity-75">
                      ({DIALECT_INFO[code].shortLabel})
                    </span>
                  </button>
                );
              })}
            </div>

            {activeCourseLang === 'es' ? (
              <SpanishCourseView
                progress={progress}
                onToggleDayComplete={handleToggleDay}
                onRecordPractice={handlePractice}
                onRateChange={(rate) => handleUpdatePrefs({ speechRate: rate })}
                onSelectDay={(day) => handleUpdatePrefs({ lastOpenedDay: day })}
              />
            ) : (
              <LanguageCourseView
                language={activeCourseLang}
                progress={progress}
                onToggleSetComplete={handleToggleSet}
                onRecordPractice={handlePractice}
                onRateChange={(rate) => handleUpdatePrefs({ speechRate: rate })}
              />
            )}
          </div>
        )}
        {tab === 'tutor' && (
          <TutorChatView initialLang={activeCourseLang} speechRate={progress.preferences.speechRate} />
        )}
        {tab === 'flow' && (
          <ConnectedSpeechView initialLang={activeCourseLang} speechRate={progress.preferences.speechRate} />
        )}
        {tab === 'studio' && (
          <TrilingualStudioView
            progress={progress}
            onToggleSetComplete={handleToggleSet}
            onRecordPractice={handlePractice}
            onUpdatePrefs={handleUpdatePrefs}
          />
        )}
        {tab === 'scenarios' && <EverydayScenariosView progress={progress} />}
        {tab === 'progress' && (
          <ProgressView
            progress={progress}
            onReset={() => setProgress(resetProgress())}
            onJumpToDay={(day) => {
              handleUpdatePrefs({ lastOpenedDay: day });
              setTab('spanish');
            }}
          />
        )}
      </main>
    </div>
  );
}
