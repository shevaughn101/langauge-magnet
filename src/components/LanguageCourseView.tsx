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
import { loadAllTrilingualSets, loadFrenchParallels } from '../lib/loader.ts';
import { isSpeechSupported, speakText } from '../lib/speech.ts';
import {
  DIALECT_INFO,
  type DrillMode,
  type FrenchRealization,
  type LearnerProgress,
  type TrilingualSet,
} from '../lib/types.ts';
import { SpeakAndCheck } from './SpeakAndCheck.tsx';
import { WordBankBuilder } from './WordBankBuilder.tsx';

interface LanguageCourseViewProps {
  language: 'fr' | 'zh' | 'ko';
  progress: LearnerProgress;
  onToggleSetComplete: (setId: string) => void;
  onRecordPractice: (promptId: string, mode: DrillMode) => void;
  onRateChange: (rate: number) => void;
}

const TRACK_META = {
  fr: {
    badgeClass: 'bg-sky-100 text-sky-900',
    accentBorder: 'border-sky-600 bg-sky-50 text-sky-950',
    units: [
      { id: 1, title: 'Lessons 1–10', subtitle: 'Beginner Foundations & Daily Needs' },
      { id: 2, title: 'Lessons 11–20', subtitle: 'Time, Past, Opinions & Requests' },
      { id: 3, title: 'Lessons 21–30', subtitle: 'Conditionals, Nuance & Repair' },
    ],
  },
  zh: {
    badgeClass: 'bg-teal-100 text-teal-900',
    accentBorder: 'border-teal-600 bg-teal-50 text-teal-950',
    units: [
      { id: 1, title: 'Lessons 1–10', subtitle: 'Tones, Core Verbs & Daily Needs' },
      { id: 2, title: 'Lessons 11–20', subtitle: 'Aspect (了/过/在), Opinions & Questions' },
      { id: 3, title: 'Lessons 21–30', subtitle: 'Conditionals, Hedging & Fast Repair' },
    ],
  },
  ko: {
    badgeClass: 'bg-indigo-100 text-indigo-900',
    accentBorder: 'border-indigo-600 bg-indigo-50 text-indigo-950',
    units: [
      { id: 1, title: 'Lessons 1–10', subtitle: 'SOV Order, Particles & Polite -요' },
      { id: 2, title: 'Lessons 11–20', subtitle: 'Past, Experience, Progressive & Requests' },
      { id: 3, title: 'Lessons 21–30', subtitle: 'Conditionals, Honorifics & Repair' },
    ],
  },
};

export function LanguageCourseView({
  language,
  progress,
  onToggleSetComplete,
  onRecordPractice,
  onRateChange,
}: LanguageCourseViewProps) {
  const [sets, setSets] = useState<TrilingualSet[]>([]);
  const [frenchMap, setFrenchMap] = useState<Record<string, FrenchRealization>>({});
  const [loading, setLoading] = useState(true);
  const [unitPack, setUnitPack] = useState<1 | 2 | 3>(1);
  const [lessonIdx, setLessonIdx] = useState(0);
  const [showFlip, setShowFlip] = useState(false);
  const speechOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([loadAllTrilingualSets(), loadFrenchParallels()]).then(([allSets, fr]) => {
      if (cancelled) return;
      setSets(allSets);
      setFrenchMap(fr);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setShowFlip(false);
  }, [language, unitPack, lessonIdx]);

  const unitSets = useMemo(() => sets.filter((s) => s.pack === unitPack), [sets, unitPack]);
  const currentSet = unitSets[lessonIdx] ?? unitSets[0];
  const currentFr = currentSet ? frenchMap[currentSet.id] : undefined;
  const dialect = DIALECT_INFO[language];
  const meta = TRACK_META[language];

  const completionKey = currentSet ? `${language}-${currentSet.id}` : '';
  const isCompleted = completionKey ? progress.completedTrilingualSets.includes(completionKey) : false;

  const targetText = useMemo(() => {
    if (!currentSet) return '';
    if (language === 'fr') {
      if (!currentFr) return '';
      return showFlip ? currentFr.flippedText : currentFr.text;
    }
    if (language === 'zh') {
      return showFlip ? currentSet.zh.flippedHanzi : currentSet.zh.hanzi;
    }
    return showFlip ? currentSet.ko.flippedHangul : currentSet.ko.hangul;
  }, [currentSet, currentFr, language, showFlip]);

  const helperSubline = useMemo(() => {
    if (!currentSet) return null;
    if (language === 'fr' && currentFr) return currentFr.pronunciationHint;
    if (language === 'zh') return showFlip ? currentSet.zh.flippedPinyin : currentSet.zh.pinyin;
    return showFlip ? currentSet.ko.flippedRomanization : currentSet.ko.romanization;
  }, [currentSet, currentFr, language, showFlip]);

  const flipInstruction = useMemo(() => {
    if (!currentSet) return '';
    if (language === 'fr' && currentFr) return currentFr.flipInstruction;
    if (language === 'zh') return currentSet.zh.flipInstruction;
    return currentSet.ko.flipInstruction;
  }, [currentSet, currentFr, language]);

  const slotMap = useMemo(() => {
    if (!currentSet) return [];
    if (language === 'fr' && currentFr) return currentFr.slotMap;
    if (language === 'zh') return currentSet.zh.slotMap;
    return currentSet.ko.slotMap;
  }, [currentSet, currentFr, language]);

  const grammarNote = useMemo(() => {
    if (!currentSet) return '';
    if (language === 'fr' && currentFr) return currentFr.grammarNote;
    if (language === 'zh') return currentSet.zh.grammarNote;
    return currentSet.ko.grammarNote;
  }, [currentSet, currentFr, language]);

  const doneCount = progress.completedTrilingualSets.filter((id) => id.startsWith(`${language}-`)).length;

  function stepLesson(delta: number) {
    if (unitSets.length === 0) return;
    setLessonIdx((idx) => (idx + delta + unitSets.length) % unitSets.length);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-900">
              {dialect.label} Course ({dialect.dialect})
            </h2>
            <p className="text-xs text-zinc-600">{dialect.rationale}</p>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 font-mono text-xs font-semibold text-emerald-900">
            {doneCount} / 30 lessons done
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-3" role="tablist" aria-label="Course units">
          {meta.units.map((u) => {
            const active = u.id === unitPack;
            return (
              <button
                key={u.id}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setUnitPack(u.id as 1 | 2 | 3);
                  setLessonIdx(0);
                }}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                  active ? meta.accentBorder : 'border-[#e4e0d8] bg-[#f7f5f0] text-zinc-700 hover:bg-white'
                }`}
              >
                <div className="font-mono text-[11px] font-semibold uppercase">{u.title}</div>
                <div className="mt-0.5 text-xs">{u.subtitle}</div>
              </button>
            );
          })}
        </div>

        {!loading && unitSets.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {unitSets.map((s, idx) => {
              const selected = idx === lessonIdx;
              const done = progress.completedTrilingualSets.includes(`${language}-${s.id}`);
              const lessonNum = (unitPack - 1) * 10 + idx + 1;
              return (
                <button
                  key={s.id}
                  onClick={() => setLessonIdx(idx)}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    selected
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-[#e4e0d8] bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <span>L{lessonNum}: {s.category}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {loading || !currentSet ? (
        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-10 text-center text-sm text-zinc-500">
          Loading {dialect.label} lessons...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="min-w-0 space-y-5 lg:col-span-8">
            <article className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs sm:p-6">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ece8df] pb-4">
                <div className="min-w-0 flex-1">
                  <span className={`rounded-lg px-2.5 py-0.5 font-mono text-xs font-semibold ${meta.badgeClass}`}>
                    {dialect.shortLabel} · Lesson {(unitPack - 1) * 10 + lessonIdx + 1}
                  </span>
                  <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-zinc-900">
                    {currentSet.category}: “{currentSet.coreMeaning}”
                  </h3>
                  <p className="mt-1 text-sm text-zinc-600">{currentSet.wordOrderNote}</p>
                </div>

                <button
                  onClick={() => onToggleSetComplete(completionKey)}
                  aria-pressed={isCompleted}
                  className={`flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl border-b-[3px] px-3.5 text-sm font-semibold transition ${
                    isCompleted
                      ? 'border-emerald-800 bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50'
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                  {isCompleted ? 'Completed' : 'Mark done'}
                </button>
              </header>

              {/* Pattern Tip */}
              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-4">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wide text-amber-900">Quick pattern tip</div>
                  <p className="mt-1 text-sm leading-relaxed text-amber-950">{grammarNote}</p>
                  {helperSubline && (
                    <p className="mt-1.5 text-xs font-medium text-amber-900">
                      Pronunciation guide: <span className="font-mono">{helperSubline}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Interactive Exercise Stage */}
              <div className="mt-6 space-y-5 rounded-2xl border border-[#e4e0d8] bg-[#faf8f4] p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  {speechOk && (
                    <button
                      type="button"
                      onClick={() => speakText(targetText, language, progress.preferences.speechRate)}
                      className="flex min-h-[40px] items-center gap-2 rounded-xl border border-[#d6d0c4] bg-white px-3.5 text-sm font-medium text-zinc-800 shadow-xs hover:bg-zinc-50"
                    >
                      <Volume2 className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      Hear sentence
                    </button>
                  )}

                  {speechOk && (
                    <button
                      type="button"
                      onClick={() => onRateChange(progress.preferences.speechRate < 0.85 ? 0.96 : 0.78)}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                      {progress.preferences.speechRate < 0.85 ? '0.78× slow' : '0.96× normal'}
                    </button>
                  )}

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
                    {showFlip ? `Flipped: ${flipInstruction}` : `Flip: ${flipInstruction}`}
                  </button>
                </div>

                <WordBankBuilder
                  promptKey={`${language}-${currentSet.id}-${showFlip ? 'flip' : 'base'}`}
                  targetText={targetText}
                  lang={language}
                  speechRate={progress.preferences.speechRate}
                  onCorrect={() => onRecordPractice(`${language}-${currentSet.id}`, 'build')}
                  onReveal={() => onRecordPractice(`${language}-${currentSet.id}`, 'recognise')}
                />

                <SpeakAndCheck
                  promptKey={`${language}-${currentSet.id}-${showFlip ? 'flip' : 'base'}-mic`}
                  targetText={targetText}
                  lang={language}
                  speechRate={progress.preferences.speechRate}
                  onScore={() => onRecordPractice(`${language}-${currentSet.id}-speak`, 'transfer')}
                />

                <div className="flex items-center justify-between border-t border-[#e4e0d8] pt-4">
                  <button
                    type="button"
                    onClick={() => stepLesson(-1)}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-4 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLesson(1)}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800"
                  >
                    Next lesson
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          </section>

          <aside className="min-w-0 space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                <Layers className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                How to frame it
              </h4>
              <p className="mt-1 text-xs text-zinc-600">Build the sentence in this exact slot order:</p>
              <div className="mt-3 flex flex-col gap-2">
                {slotMap.map((slot, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 rounded-xl border border-[#ece8df] bg-[#faf8f4] px-3 py-2 text-xs"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 font-mono text-[10px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="break-words font-medium text-zinc-800">{slot}</span>
                  </div>
                ))}
              </div>
            </div>

            {language === 'fr' && currentFr && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 shadow-xs">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-sky-900">Watch out (ES ↔ FR)</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-800">{currentFr.interferenceNote}</p>
              </div>
            )}

            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-xs">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-900">Common mistake check</h4>
              <div className="mt-2 space-y-2">
                {currentSet.interferenceWarnings.map((w, i) => (
                  <div key={i} className="rounded-xl border border-rose-200 bg-white p-3 text-xs">
                    <div className="font-semibold text-rose-900">{w.title}</div>
                    <p className="mt-0.5 text-zinc-700">{w.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
