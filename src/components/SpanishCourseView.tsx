import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Gauge,
  Layers,
  Lightbulb,
  Repeat,
  Volume2,
} from 'lucide-react';
import { SPANISH_PHASES, loadSpanishPhase } from '../lib/loader.ts';
import { isSpeechSupported, speakText, stopSpeaking } from '../lib/speech.ts';
import type { DrillMode, LearnerProgress, SpanishDayUnit } from '../lib/types.ts';
import { SpeakAndCheck } from './SpeakAndCheck.tsx';
import { WordBankBuilder } from './WordBankBuilder.tsx';

interface SpanishCourseViewProps {
  progress: LearnerProgress;
  onToggleDayComplete: (day: number) => void;
  onRecordPractice: (promptId: string, mode: DrillMode) => void;
  onRateChange: (rate: number) => void;
  onSelectDay: (day: number) => void;
}

const FRIENDLY_MODE_META: Record<DrillMode, { badge: string; helper: string; colorClass: string }> = {
  recognise: {
    badge: 'Spot & Assemble',
    helper: 'Tap the words in the prompt to hear them, then assemble the sentence below.',
    colorClass: 'bg-sky-100 text-sky-900',
  },
  build: {
    badge: 'Build It',
    helper: 'Use the word bank or type it to build this Spanish sentence.',
    colorClass: 'bg-amber-100 text-amber-900',
  },
  flip: {
    badge: 'Flip It',
    helper: 'Start with the sentence, then flip it using the toggle to practice changing it.',
    colorClass: 'bg-indigo-100 text-indigo-900',
  },
  transfer: {
    badge: 'Try It Yourself',
    helper: 'Put what you learned together in a fresh everyday sentence.',
    colorClass: 'bg-emerald-100 text-emerald-900',
  },
};

export function SpanishCourseView({
  progress,
  onToggleDayComplete,
  onRecordPractice,
  onRateChange,
  onSelectDay,
}: SpanishCourseViewProps) {
  const initialPhase = (Math.ceil(progress.preferences.lastOpenedDay / 10) || 1) as 1 | 2 | 3 | 4 | 5 | 6;
  const [activePhase, setActivePhase] = useState<1 | 2 | 3 | 4 | 5 | 6>(initialPhase);
  const [phaseDays, setPhaseDays] = useState<SpanishDayUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeDayNum, setActiveDayNum] = useState<number>(progress.preferences.lastOpenedDay || 1);
  const [promptIdx, setPromptIdx] = useState(0);
  const [showFlip, setShowFlip] = useState(false);
  const [showFrames, setShowFrames] = useState(true);
  const speechOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadSpanishPhase(activePhase).then((days) => {
      if (cancelled) return;
      setPhaseDays(days);
      setLoading(false);
      if (!days.some((d) => d.day === activeDayNum) && days.length > 0) {
        setActiveDayNum(days[0].day);
        setPromptIdx(0);
        setShowFlip(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePhase, activeDayNum]);

  const currentDay = phaseDays.find((d) => d.day === activeDayNum) ?? phaseDays[0];
  const currentPrompt = currentDay?.prompts[promptIdx] ?? currentDay?.prompts[0];
  const isCompleted = currentDay ? progress.completedDays.includes(currentDay.day) : false;

  const activeTargetEs =
    currentPrompt && showFlip && currentPrompt.flipTargetEs
      ? currentPrompt.flipTargetEs
      : (currentPrompt?.targetEs ?? '');

  // Pick up to 2 gentle distractor words from other prompts in the same day.
  const distractors = useMemo(() => {
    if (!currentDay || !currentPrompt) return [];
    const pool = currentDay.prompts
      .filter((p) => p.id !== currentPrompt.id)
      .flatMap((p) => p.targetEs.replace(/[¿?¡!.,;:]/g, '').split(/\s+/))
      .filter((w) => w.length >= 2 && w.length <= 12);
    return Array.from(new Set(pool)).slice(0, 6);
  }, [currentDay, currentPrompt]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!currentDay || !currentPrompt) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPromptIdx((idx) => (idx + 1) % currentDay.prompts.length);
        setShowFlip(false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPromptIdx((idx) => (idx - 1 + currentDay.prompts.length) % currentDay.prompts.length);
        setShowFlip(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        speakText(activeTargetEs, 'es', progress.preferences.speechRate);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopSpeaking();
    };
  }, [currentDay, currentPrompt, activeTargetEs, progress.preferences.speechRate]);

  function handleDayPick(day: number) {
    setActiveDayNum(day);
    setPromptIdx(0);
    setShowFlip(false);
    onSelectDay(day);
  }

  function stepPrompt(delta: number) {
    if (!currentDay) return;
    setPromptIdx((idx) => (idx + delta + currentDay.prompts.length) % currentDay.prompts.length);
    setShowFlip(false);
  }

  const phaseMeta = SPANISH_PHASES.find((p) => p.phase === activePhase)!;
  const modeMeta = currentPrompt ? FRIENDLY_MODE_META[currentPrompt.mode] : FRIENDLY_MODE_META.build;
  const progressPct = currentDay ? Math.round(((promptIdx + 1) / currentDay.prompts.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <section aria-label="Course phases" className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-900">60-Day Spanish Course (Mexican Spanish · ES-MX)</h2>
            <p className="text-xs text-zinc-600">{phaseMeta.summary}</p>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 font-mono text-xs font-semibold text-emerald-900">
            {progress.completedDays.length} / 60 done
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" role="tablist" aria-label="Spanish phases">
          {SPANISH_PHASES.map((meta) => {
            const doneInPhase = progress.completedDays.filter(
              (d) => d >= meta.dayStart && d <= meta.dayEnd,
            ).length;
            const active = meta.phase === activePhase;
            return (
              <button
                key={meta.phase}
                role="tab"
                aria-selected={active}
                onClick={() => setActivePhase(meta.phase)}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-amber-600 bg-amber-50 text-amber-950'
                    : 'border-[#e4e0d8] bg-[#f7f5f0] text-zinc-700 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11px] uppercase">
                  <span>Phase {meta.phase}</span>
                  <span>{doneInPhase}/10</span>
                </div>
                <div className="mt-1 truncate text-xs font-medium">
                  Days {meta.dayStart}–{meta.dayEnd}
                </div>
              </button>
            );
          })}
        </div>

        {!loading && phaseDays.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Days in selected phase">
            {phaseDays.map((d) => {
              const selected = currentDay?.day === d.day;
              const done = progress.completedDays.includes(d.day);
              return (
                <button
                  key={d.day}
                  onClick={() => handleDayPick(d.day)}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    selected
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                        : 'border-[#e4e0d8] bg-white text-zinc-700 hover:bg-amber-50'
                  }`}
                >
                  <span>Day {d.day}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {loading || !currentDay || !currentPrompt ? (
        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-10 text-center text-sm text-zinc-500">
          Loading Phase {activePhase} lessons…
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="min-w-0 space-y-5 lg:col-span-8">
            <article className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs sm:p-6">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ece8df] pb-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-900">
                      Day {currentDay.day}
                    </span>
                    <span className="text-xs text-zinc-500">Phase {currentDay.phase}</span>
                  </div>
                  <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-zinc-900">{currentDay.title}</h3>
                  <p className="mt-1 text-sm text-zinc-600">{currentDay.objective}</p>
                </div>

                <button
                  onClick={() => onToggleDayComplete(currentDay.day)}
                  aria-pressed={isCompleted}
                  className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border-b-[3px] px-3.5 text-sm font-semibold transition ${
                    isCompleted
                      ? 'border-emerald-800 bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50'
                  }`}
                >
                  {isCompleted ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Completed
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4" aria-hidden="true" />
                      Mark done
                    </>
                  )}
                </button>
              </header>

              {/* Friendly Quick Tip */}
              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-4">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wide text-amber-900">Quick pattern tip</div>
                  <p className="mt-1 text-sm leading-relaxed text-amber-950">{currentDay.deductionRule}</p>
                  {currentDay.cognateFocus && (
                    <p className="mt-2 break-words font-mono text-xs text-amber-800">
                      Easy word links: {currentDay.cognateFocus}
                    </p>
                  )}
                </div>
              </div>

              {/* Interactive Prompt Card */}
              <div aria-live="polite" className="mt-6 rounded-2xl border border-[#e4e0d8] bg-[#faf8f4] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${modeMeta.colorClass}`}>
                    {modeMeta.badge}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium text-zinc-500">
                      Step {promptIdx + 1} of {currentDay.prompts.length}
                    </span>
                    <div className="h-2.5 w-24 overflow-hidden rounded-full bg-zinc-200">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <h4 className="mt-4 text-xl font-semibold leading-snug text-zinc-900">
                  {currentPrompt.promptEn}
                </h4>
                <p className="mt-1 text-sm text-zinc-600">
                  {modeMeta.helper} <span className="text-zinc-500">({currentPrompt.hint})</span>
                </p>

                {/* Tap-to-hear audio controls */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {speechOk && (
                    <button
                      type="button"
                      onClick={() => speakText(activeTargetEs, 'es', progress.preferences.speechRate)}
                      className="flex min-h-[40px] items-center gap-2 rounded-xl border border-[#d6d0c4] bg-white px-3.5 text-sm font-medium text-zinc-800 shadow-xs hover:bg-amber-50"
                    >
                      <Volume2 className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      Hear sentence
                    </button>
                  )}

                  {speechOk && (
                    <button
                      type="button"
                      onClick={() => onRateChange(progress.preferences.speechRate < 0.85 ? 0.96 : 0.78)}
                      aria-pressed={progress.preferences.speechRate < 0.85}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                      {progress.preferences.speechRate < 0.85 ? '0.78× slow' : '0.96× normal'}
                    </button>
                  )}

                  {currentPrompt.flipTargetEs && (
                    <button
                      type="button"
                      onClick={() => setShowFlip((v) => !v)}
                      aria-pressed={showFlip}
                      className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition ${
                        showFlip
                          ? 'border-indigo-700 bg-indigo-600 text-white'
                          : 'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                      }`}
                    >
                      <Repeat className="h-4 w-4" aria-hidden="true" />
                      {showFlip ? `Flipped: ${currentPrompt.flipLabel}` : `Flip: ${currentPrompt.flipLabel}`}
                    </button>
                  )}
                </div>

                {/* Duolingo-style Interactive Word Bank + Type-It Input */}
                <div className="mt-5 space-y-4 border-t border-[#e4e0d8] pt-5">
                  <WordBankBuilder
                    promptKey={`${currentPrompt.id}-${showFlip ? 'flip' : 'base'}`}
                    targetText={activeTargetEs}
                    lang="es"
                    speechRate={progress.preferences.speechRate}
                    distractors={distractors}
                    onCorrect={() => onRecordPractice(currentPrompt.id, currentPrompt.mode)}
                    onReveal={() => onRecordPractice(currentPrompt.id, currentPrompt.mode)}
                  />
                  <SpeakAndCheck
                    promptKey={`${currentPrompt.id}-${showFlip ? 'flip' : 'base'}-mic`}
                    targetText={activeTargetEs}
                    lang="es"
                    speechRate={progress.preferences.speechRate}
                    onScore={() => onRecordPractice(`${currentPrompt.id}-speak`, 'transfer')}
                  />
                </div>

                {/* Prev / Next Navigation */}
                <div className="mt-5 flex items-center justify-between border-t border-[#e4e0d8] pt-4">
                  <button
                    type="button"
                    onClick={() => stepPrompt(-1)}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => stepPrompt(1)}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    Next prompt
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          </section>

          <aside className="min-w-0 space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                  <Layers className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  How to frame it
                </h4>
                <button
                  onClick={() => setShowFrames((v) => !v)}
                  className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
                >
                  {showFrames ? 'Hide' : 'Show'}
                </button>
              </div>

              {showFrames && (
                <div className="mt-4 space-y-3">
                  {currentDay.frames.map((frame, i) => (
                    <div key={i} className="rounded-xl border border-[#ece8df] bg-[#faf8f4] p-3.5">
                      <div className="break-words font-mono text-xs font-semibold text-amber-900">
                        {frame.pattern}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-600">{frame.meaning}</div>
                      <div className="mt-2.5 flex flex-col gap-1.5">
                        {frame.slots.map((slot, sIdx) => (
                          <div
                            key={sIdx}
                            className="break-words rounded-lg border border-[#e4e0d8] bg-white px-2.5 py-1.5 text-xs text-zinc-700"
                          >
                            <span className="font-semibold text-zinc-900">{slot.label}:</span> {slot.example}
                          </div>
                        ))}
                      </div>
                      <div className="mt-2.5 border-t border-[#e4e0d8] pt-2 text-xs">
                        <p className="break-words font-semibold text-zinc-900">{frame.exampleEs}</p>
                        <p className="break-words text-zinc-500">{frame.exampleEn}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Skills practiced</h4>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {currentDay.recyclingTags.map((tag) => (
                  <span key={tag} className="rounded-full bg-[#f1eee7] px-2.5 py-1 text-xs font-medium text-zinc-700">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
