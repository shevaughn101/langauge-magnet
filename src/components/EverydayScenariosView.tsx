import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Volume2 } from 'lucide-react';
import { loadEverydayScenarios } from '../lib/loader.ts';
import { isSpeechSupported, speakText } from '../lib/speech.ts';
import { DIALECT_INFO, type EverydayScenario, type LanguageCode, type LearnerProgress } from '../lib/types.ts';
import { SpeakAndCheck } from './SpeakAndCheck.tsx';

interface EverydayScenariosViewProps {
  progress: LearnerProgress;
}

const BADGE_CLASS: Record<LanguageCode, string> = {
  es: 'bg-amber-100 text-amber-900',
  fr: 'bg-sky-100 text-sky-900',
  zh: 'bg-teal-100 text-teal-900',
  ko: 'bg-indigo-100 text-indigo-900',
};

export function EverydayScenariosView({ progress }: EverydayScenariosViewProps) {
  const [scenarios, setScenarios] = useState<EverydayScenario[]>([]);
  const [selectedId, setSelectedId] = useState('sc-01');
  const [loading, setLoading] = useState(true);
  const [selectedLang, setSelectedLang] = useState<LanguageCode>('es');
  const speechOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    let cancelled = false;
    loadEverydayScenarios().then((list) => {
      if (cancelled) return;
      setScenarios(list);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const current = scenarios.find((s) => s.id === selectedId) ?? scenarios[0];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Beginner to Everyday Conversation Scenarios
            </h2>
            <p className="text-xs text-zinc-600">
              Practice complete real-life dialogues across the most widely spoken dialect of each language.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Target dialect">
            {(['es', 'fr', 'zh', 'ko'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                role="tab"
                aria-selected={selectedLang === code}
                onClick={() => setSelectedLang(code)}
                className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition ${
                  selectedLang === code
                    ? `${BADGE_CLASS[code]} border-transparent`
                    : 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                {DIALECT_INFO[code].shortLabel} · {DIALECT_INFO[code].label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(['es', 'fr', 'zh', 'ko'] as LanguageCode[]).map((code) => {
            const info = DIALECT_INFO[code];
            return (
              <div
                key={code}
                className={`rounded-xl border p-3 text-xs ${
                  selectedLang === code ? 'border-zinc-900 bg-[#faf8f4]' : 'border-[#ece8df] bg-white'
                }`}
              >
                <div className="font-semibold text-zinc-900">{info.dialect}</div>
                <p className="mt-1 leading-relaxed text-zinc-600">{info.rationale}</p>
              </div>
            );
          })}
        </div>
      </section>

      {loading || !current ? (
        <div className="rounded-2xl border border-[#e4e0d8] bg-white p-10 text-center text-sm text-zinc-500">
          Loading everyday conversation scenarios…
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="space-y-2 lg:col-span-4">
            {scenarios.map((sc) => {
              const active = sc.id === current.id;
              return (
                <button
                  key={sc.id}
                  onClick={() => setSelectedId(sc.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-[#e4e0d8] bg-white text-zinc-900 hover:bg-zinc-50'
                  }`}
                >
                  <div className={`font-mono text-[10px] uppercase ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                    {sc.level}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold">{sc.title}</div>
                  <div className={`mt-1 text-xs ${active ? 'text-zinc-300' : 'text-zinc-600'}`}>{sc.goal}</div>
                </button>
              );
            })}
          </aside>

          <section className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs sm:p-6 lg:col-span-8">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece8df] pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700">
                  <MessageSquare className="h-3 w-3" aria-hidden="true" />
                  {current.level}
                </span>
                <h3 className="mt-1.5 text-xl font-semibold text-zinc-900">{current.title}</h3>
                <p className="text-xs text-zinc-600">{current.goal}</p>
              </div>
              <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${BADGE_CLASS[selectedLang]}`}>
                {DIALECT_INFO[selectedLang].dialect}
              </span>
            </header>

            <div className="mt-5 space-y-3">
              {current.turns.map((turn, idx) => {
                const isUser = turn.speaker === 'B';
                const text =
                  selectedLang === 'es'
                    ? turn.es
                    : selectedLang === 'fr'
                      ? turn.fr
                      : selectedLang === 'zh'
                        ? turn.zh
                        : turn.ko;
                const subline =
                  selectedLang === 'zh' && progress.preferences.showPinyin
                    ? turn.zhPinyin
                    : selectedLang === 'ko' && progress.preferences.showRomanization
                      ? turn.koRom
                      : null;

                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-4 ${
                      isUser ? 'border-amber-200 bg-amber-50/40' : 'border-[#ece8df] bg-[#faf8f4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold uppercase text-zinc-500">
                            {isUser ? 'You (Speaker B)' : 'Partner (Speaker A)'}
                          </span>
                          <span className="text-xs text-zinc-500">· {turn.meaningEn}</span>
                        </div>
                        <p
                          className={`mt-1.5 text-lg font-medium leading-relaxed text-zinc-900 ${
                            selectedLang === 'zh' ? 'font-zh' : selectedLang === 'ko' ? 'font-ko' : ''
                          }`}
                        >
                          {text}
                        </p>
                        {subline && <p className="mt-0.5 text-xs font-medium text-zinc-700">{subline}</p>}
                      </div>

                      {speechOk && (
                        <button
                          aria-label={`Speak line ${idx + 1} in ${DIALECT_INFO[selectedLang].label}`}
                          onClick={() => speakText(text, selectedLang, progress.preferences.speechRate)}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {isUser && (
                      <div className="mt-3 border-t border-amber-200/70 pt-3">
                        <SpeakAndCheck
                          promptKey={`${current.id}-turn-${idx}-${selectedLang}`}
                          targetText={text}
                          lang={selectedLang}
                          speechRate={progress.preferences.speechRate}
                          compact
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
