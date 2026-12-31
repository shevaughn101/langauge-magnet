import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Repeat, Shuffle, Volume2 } from 'lucide-react';
import { TRILINGUAL_PACKS, loadFrenchParallels, loadTrilingualPack } from '../lib/loader.ts';
import { isSpeechSupported, speakText } from '../lib/speech.ts';
import {
  DIALECT_INFO,
  type DrillMode,
  type FrenchRealization,
  type LanguageCode,
  type LearnerProgress,
  type TrilingualSet,
} from '../lib/types.ts';
import { WordBankBuilder } from './WordBankBuilder.tsx';

interface TrilingualStudioViewProps {
  progress: LearnerProgress;
  onToggleSetComplete: (setId: string) => void;
  onRecordPractice: (promptId: string, mode: DrillMode) => void;
  onUpdatePrefs: (patch: Partial<LearnerProgress['preferences']>) => void;
}

const LANG_META: Record<LanguageCode, { label: string; badgeClass: string; borderClass: string }> = {
  es: { label: 'ES-MX · Spanish', badgeClass: 'bg-amber-100 text-amber-900', borderClass: 'border-amber-200' },
  fr: { label: 'FR-FR · French', badgeClass: 'bg-sky-100 text-sky-900', borderClass: 'border-sky-200' },
  zh: { label: 'ZH-CN · Mandarin', badgeClass: 'bg-teal-100 text-teal-900', borderClass: 'border-teal-200' },
  ko: { label: 'KO-KR · Korean', badgeClass: 'bg-indigo-100 text-indigo-900', borderClass: 'border-indigo-200' },
};

const DRILL_MODES: DrillMode[] = ['recognise', 'build', 'flip', 'transfer'];

export function TrilingualStudioView({
  progress,
  onToggleSetComplete,
  onRecordPractice,
  onUpdatePrefs,
}: TrilingualStudioViewProps) {
  const [activePack, setActivePack] = useState<1 | 2 | 3>(1);
  const [sets, setSets] = useState<TrilingualSet[]>([]);
  const [frenchMap, setFrenchMap] = useState<Record<string, FrenchRealization>>({});
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeDrillMode, setActiveDrillMode] = useState<DrillMode>('build');
  const [showFlipped, setShowFlipped] = useState(false);
  const speechOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([loadTrilingualPack(activePack), loadFrenchParallels()]).then(([loaded, fr]) => {
      if (cancelled) return;
      setSets(loaded);
      setFrenchMap(fr);
      setActiveIndex(0);
      setShowFlipped(false);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [activePack]);

  const currentSet = sets[activeIndex] ?? sets[0];
  const currentFr = currentSet ? frenchMap[currentSet.id] : undefined;
  const activeLanguages = progress.preferences.activeLanguages;
  const activeDrill = currentSet?.drills.find((d) => d.mode === activeDrillMode) ?? currentSet?.drills[0];

  function toggleLang(code: LanguageCode) {
    const exists = activeLanguages.includes(code);
    if (exists && activeLanguages.length === 1) return;
    const next = exists ? activeLanguages.filter((l) => l !== code) : [...activeLanguages, code];
    onUpdatePrefs({ activeLanguages: next });
  }

  function handleRandomJump() {
    if (sets.length <= 1) return;
    const nextIdx = (activeIndex + 1 + Math.floor(Math.random() * (sets.length - 1))) % sets.length;
    setActiveIndex(nextIdx);
    setShowFlipped(false);
    setActiveDrillMode(DRILL_MODES[Math.floor(Math.random() * DRILL_MODES.length)]);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Parallel Language Studio (ES-MX / FR-FR / ZH-CN / KO-KR)
            </h2>
            <p className="text-xs text-zinc-600">
              One core meaning mapped across the most widely spoken dialect of Spanish, French, Mandarin, and Korean.
            </p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-medium text-teal-900">
            {progress.completedTrilingualSets.length} / 30 sets mastered
          </span>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3" role="tablist" aria-label="Trilingual packs">
          {TRILINGUAL_PACKS.map((p) => {
            const active = p.pack === activePack;
            return (
              <button
                key={p.pack}
                role="tab"
                aria-selected={active}
                onClick={() => setActivePack(p.pack)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-[#e4e0d8] bg-[#f7f5f0] text-zinc-800 hover:bg-white'
                }`}
              >
                <div className="text-xs font-semibold">
                  Pack {p.pack}: {p.title}
                </div>
                <div className={`mt-1 text-[11px] ${active ? 'text-zinc-300' : 'text-zinc-600'}`}>{p.summary}</div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ece8df] pt-4">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Languages:</span>
          {(['es', 'fr', 'zh', 'ko'] as LanguageCode[]).map((code) => {
            const on = activeLanguages.includes(code);
            return (
              <button
                key={code}
                aria-pressed={on}
                title={DIALECT_INFO[code].dialect}
                onClick={() => toggleLang(code)}
                className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition ${
                  on ? `${LANG_META[code].badgeClass} border-transparent` : 'border-zinc-300 bg-white text-zinc-500'
                }`}
              >
                {LANG_META[code].label}
              </button>
            );
          })}

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              aria-pressed={progress.preferences.showPinyin}
              onClick={() => onUpdatePrefs({ showPinyin: !progress.preferences.showPinyin })}
              className="min-h-[36px] rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Pinyin: {progress.preferences.showPinyin ? 'On' : 'Off'}
            </button>
            <button
              aria-pressed={progress.preferences.showRomanization}
              onClick={() => onUpdatePrefs({ showRomanization: !progress.preferences.showRomanization })}
              className="min-h-[36px] rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Romanization: {progress.preferences.showRomanization ? 'On' : 'Off'}
            </button>
            <button
              onClick={handleRandomJump}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              Switch random
            </button>
          </div>
        </div>
      </section>

      {loading || !currentSet ? (
        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-10 text-center text-sm text-zinc-500">
          Loading Trilingual Pack {activePack}…
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5" aria-label="Sets in pack">
            {sets.map((s, idx) => {
              const selected = idx === activeIndex;
              const done = progress.completedTrilingualSets.includes(s.id);
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    setActiveIndex(idx);
                    setShowFlipped(false);
                  }}
                  className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                    selected
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : done
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-[#e4e0d8] bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <span>{idx + 1}. {s.category}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <section className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs sm:p-6">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ece8df] pb-4">
              <div>
                <span className="font-mono text-xs uppercase text-zinc-500">{currentSet.category}</span>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
                  “{currentSet.coreMeaning}”
                </h3>
                <p className="mt-1 text-sm text-zinc-600">{currentSet.wordOrderNote}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowFlipped((v) => !v)}
                  aria-pressed={showFlipped}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition ${
                    showFlipped
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50'
                  }`}
                >
                  <Repeat className="h-4 w-4" aria-hidden="true" />
                  {showFlipped ? 'Showing flipped' : 'Flip all 3'}
                </button>
                <button
                  onClick={() => onToggleSetComplete(currentSet.id)}
                  aria-pressed={progress.completedTrilingualSets.includes(currentSet.id)}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition ${
                    progress.completedTrilingualSets.includes(currentSet.id)
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {progress.completedTrilingualSets.includes(currentSet.id) ? 'Mastered' : 'Mark mastered'}
                </button>
              </div>
            </header>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {activeLanguages.includes('es') && (
                <article className={`flex flex-col rounded-xl border ${LANG_META.es.borderClass} bg-amber-50/35 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${LANG_META.es.badgeClass}`}>
                      {DIALECT_INFO.es.shortLabel} · Mexican Spanish
                    </span>
                    {speechOk && (
                      <button
                        aria-label="Speak Spanish"
                        onClick={() =>
                          speakText(
                            showFlipped ? currentSet.es.flippedText : currentSet.es.text,
                            'es',
                            progress.preferences.speechRate,
                          )
                        }
                        className="rounded-lg p-1.5 text-amber-900 hover:bg-amber-100"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-3 text-xl font-semibold leading-snug text-zinc-900">
                    {showFlipped ? currentSet.es.flippedText : currentSet.es.text}
                  </p>
                  <p className="mt-1 text-xs text-amber-900">
                    Flip: {currentSet.es.flipInstruction}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {currentSet.es.slotMap.map((slot, i) => (
                      <span key={i} className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                        {slot}
                      </span>
                    ))}
                  </div>
                  <p className="mt-auto pt-3 text-xs leading-relaxed text-zinc-700">{currentSet.es.grammarNote}</p>
                </article>
              )}

              {activeLanguages.includes('fr') && currentFr && (
                <article className={`flex flex-col rounded-xl border ${LANG_META.fr.borderClass} bg-sky-50/35 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${LANG_META.fr.badgeClass}`}>
                      {DIALECT_INFO.fr.shortLabel} · Metropolitan French
                    </span>
                    {speechOk && (
                      <button
                        aria-label="Speak French"
                        onClick={() =>
                          speakText(
                            showFlipped ? currentFr.flippedText : currentFr.text,
                            'fr',
                            progress.preferences.speechRate,
                          )
                        }
                        className="rounded-lg p-1.5 text-sky-900 hover:bg-sky-100"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-3 text-xl font-semibold leading-snug text-zinc-900">
                    {showFlipped ? currentFr.flippedText : currentFr.text}
                  </p>
                  {progress.preferences.showRomanization && (
                    <p className="mt-0.5 text-xs font-medium text-sky-900">{currentFr.pronunciationHint}</p>
                  )}
                  <p className="mt-1 text-xs text-sky-900">Flip: {currentFr.flipInstruction}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {currentFr.slotMap.map((slot, i) => (
                      <span key={i} className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                        {slot}
                      </span>
                    ))}
                  </div>
                  <p className="mt-auto pt-3 text-xs leading-relaxed text-zinc-700">{currentFr.grammarNote}</p>
                </article>
              )}

              {activeLanguages.includes('zh') && (
                <article className={`flex flex-col rounded-xl border ${LANG_META.zh.borderClass} bg-teal-50/35 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${LANG_META.zh.badgeClass}`}>
                      ZH · Mandarin
                    </span>
                    {speechOk && (
                      <button
                        aria-label="Speak Mandarin"
                        onClick={() =>
                          speakText(
                            showFlipped ? currentSet.zh.flippedHanzi : currentSet.zh.hanzi,
                            'zh',
                            progress.preferences.speechRate,
                          )
                        }
                        className="rounded-lg p-1.5 text-teal-900 hover:bg-teal-100"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="font-zh mt-3 text-2xl font-medium leading-relaxed text-zinc-900">
                    {showFlipped ? currentSet.zh.flippedHanzi : currentSet.zh.hanzi}
                  </p>
                  {progress.preferences.showPinyin && (
                    <p className="mt-0.5 text-sm font-medium text-teal-900">
                      {showFlipped ? currentSet.zh.flippedPinyin : currentSet.zh.pinyin}
                    </p>
                  )}
                  <p className="mt-1 font-mono text-[11px] text-teal-800">
                    Tones: {currentSet.zh.tonePattern} · {currentSet.zh.flipInstruction}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {currentSet.zh.slotMap.map((slot, i) => (
                      <span key={i} className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                        {slot}
                      </span>
                    ))}
                  </div>
                  <p className="mt-auto pt-3 text-xs leading-relaxed text-zinc-700">{currentSet.zh.grammarNote}</p>
                </article>
              )}

              {activeLanguages.includes('ko') && (
                <article className={`flex flex-col rounded-xl border ${LANG_META.ko.borderClass} bg-indigo-50/35 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${LANG_META.ko.badgeClass}`}>
                      KO · Korean
                    </span>
                    {speechOk && (
                      <button
                        aria-label="Speak Korean"
                        onClick={() =>
                          speakText(
                            showFlipped ? currentSet.ko.flippedHangul : currentSet.ko.hangul,
                            'ko',
                            progress.preferences.speechRate,
                          )
                        }
                        className="rounded-lg p-1.5 text-indigo-900 hover:bg-indigo-100"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="font-ko mt-3 text-2xl font-medium leading-relaxed text-zinc-900">
                    {showFlipped ? currentSet.ko.flippedHangul : currentSet.ko.hangul}
                  </p>
                  {progress.preferences.showRomanization && (
                    <p className="mt-0.5 text-sm font-medium text-indigo-900">
                      {showFlipped ? currentSet.ko.flippedRomanization : currentSet.ko.romanization}
                    </p>
                  )}
                  <p className="mt-1 font-mono text-[11px] text-indigo-800">
                    Politeness: {currentSet.ko.politeness} · {currentSet.ko.flipInstruction}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {currentSet.ko.slotMap.map((slot, i) => (
                      <span key={i} className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                        {slot}
                      </span>
                    ))}
                  </div>
                  <p className="mt-auto pt-3 text-xs leading-relaxed text-zinc-700">{currentSet.ko.grammarNote}</p>
                </article>
              )}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-zinc-900">Switch-on-the-Fly Drill</h4>
                <div className="flex flex-wrap gap-1" role="tablist" aria-label="Drill mode">
                  {DRILL_MODES.map((mode) => (
                    <button
                      key={mode}
                      role="tab"
                      aria-selected={activeDrillMode === mode}
                      onClick={() => {
                        setActiveDrillMode(mode);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition ${
                        activeDrillMode === mode
                          ? 'bg-zinc-900 text-white'
                          : 'bg-[#f1eee7] text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {activeDrill && (
                <div className="mt-4 rounded-xl border border-[#ece8df] bg-[#faf8f4] p-4" aria-live="polite">
                  <div className="flex items-center gap-2 text-xs">
                    {activeDrill.sourceLang && (
                      <span className="rounded bg-zinc-200 px-2 py-0.5 font-mono uppercase text-zinc-800">
                        From {activeDrill.sourceLang}
                      </span>
                    )}
                    <span className={`rounded px-2 py-0.5 font-mono uppercase ${LANG_META[activeDrill.targetLang].badgeClass}`}>
                      Target {activeDrill.targetLang}
                    </span>
                  </div>
                  <p className="mt-3 text-base font-medium text-zinc-900">{activeDrill.instruction}</p>
                  {activeDrill.subline && (
                    <p className="mt-1 text-xs text-zinc-500">Hint: {activeDrill.subline}</p>
                  )}

                  <div className="mt-4">
                    <WordBankBuilder
                      promptKey={`${currentSet.id}-${activeDrill.mode}-${activeDrill.targetLang}`}
                      targetText={activeDrill.answer}
                      lang={activeDrill.targetLang}
                      speechRate={progress.preferences.speechRate}
                      onCorrect={() => onRecordPractice(`${currentSet.id}-${activeDrill.mode}`, activeDrill.mode)}
                      onReveal={() => onRecordPractice(`${currentSet.id}-${activeDrill.mode}`, activeDrill.mode)}
                    />
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 shadow-xs lg:col-span-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-rose-950">
                <AlertTriangle className="h-4 w-4 text-rose-700" aria-hidden="true" />
                Cross-Language Interference Warnings
              </h4>
              <div className="mt-3 space-y-3">
                {currentSet.interferenceWarnings.map((warn, i) => (
                  <div key={i} className="rounded-xl border border-rose-200 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-rose-900">{warn.title}</span>
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-rose-800">
                        {warn.pair}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-700">{warn.detail}</p>
                  </div>
                ))}
                {currentFr && activeLanguages.includes('fr') && (
                  <div className="rounded-xl border border-sky-200 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-sky-900">French-specific transfer note</span>
                      <span className="rounded bg-sky-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-sky-800">
                        ES↔FR
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-700">{currentFr.interferenceNote}</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
