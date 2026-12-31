import { useState } from 'react';
import { Brain, Link2, Volume2 } from 'lucide-react';
import { CONNECTED_SPEECH_PACKS } from '../data/courses/connected-speech.ts';
import { speakText } from '../lib/speech.ts';
import { DIALECT_INFO, type LanguageCode } from '../lib/types.ts';
import { SpeakAndCheck } from './SpeakAndCheck.tsx';

interface ConnectedSpeechViewProps {
  initialLang: LanguageCode;
  speechRate: number;
}

export function ConnectedSpeechView({ initialLang, speechRate }: ConnectedSpeechViewProps) {
  const [lang, setLang] = useState<LanguageCode>(initialLang);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const pack = CONNECTED_SPEECH_PACKS[lang];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
              <Link2 className="h-5 w-5 text-sky-700" aria-hidden="true" />
              Natural Flow, Word Linking &amp; Thinking in the Language
            </h2>
            <p className="text-xs text-zinc-600">
              Learn how natives join words and drop syllables — then practice thinking directly in the target language
              without translating word-by-word.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['fr', 'es', 'zh', 'ko'] as LanguageCode[]).map((code) => {
              const active = code === lang;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`min-h-[38px] rounded-xl border-2 px-3.5 text-xs font-semibold transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-[#e4e0d8] bg-[#f7f5f0] text-zinc-700 hover:bg-white'
                  }`}
                >
                  {DIALECT_INFO[code].label} ({DIALECT_INFO[code].shortLabel})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e4e0d8] bg-white p-5 shadow-xs sm:p-6">
        <h3 className="text-lg font-semibold text-zinc-900">{pack.headline}</h3>
        <p className="mt-1 text-sm text-zinc-600">{pack.summary}</p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {pack.examples.map((ex) => (
            <article key={ex.id} className="rounded-2xl border border-[#ece8df] bg-[#faf8f4] p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-900">
                  {ex.ruleName}
                </span>
                <button
                  type="button"
                  onClick={() => speakText(ex.written, lang, speechRate)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <Volume2 className="h-3.5 w-3.5 text-amber-700" />
                  Hear
                </button>
              </div>

              <div className="mt-3 space-y-1">
                <p className="text-xs text-zinc-500">
                  Written:{' '}
                  <span className={`font-medium text-zinc-800 ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}>
                    {ex.written}
                  </span>
                </p>
                <p className={`text-lg font-semibold text-zinc-900 ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}>
                  Spoken flow: {ex.spokenFlow}
                </p>
                <p className="text-xs font-medium text-zinc-600">Meaning: {ex.meaningEn}</p>
              </div>

              <p className="mt-2.5 border-t border-[#e4e0d8] pt-2 text-xs leading-relaxed text-zinc-700">{ex.tip}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Level 2: Think directly in the language */}
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-2">
          <Brain className="h-5 w-5 text-indigo-700" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-indigo-950">Think in {DIALECT_INFO[lang].label} (Zero-Translation Drill)</h3>
        </div>
        <p className="mt-1 text-sm text-indigo-900">
          Picture the situation for 2 seconds and fire the natural linked thought straight out loud — do not translate
          word by word from English.
        </p>

        <div className="mt-4 space-y-4">
          {pack.thinkPrompts.map((tp) => {
            const open = Boolean(revealedIds[tp.id]);
            return (
              <div key={tp.id} className="rounded-2xl border border-indigo-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Situation</p>
                <p className="mt-1 text-base font-medium text-zinc-900">{tp.situation}</p>
                <p className="mt-0.5 text-xs text-zinc-600">{tp.thoughtGoal}</p>

                <div className="mt-3">
                  <SpeakAndCheck
                    promptKey={tp.id}
                    targetText={tp.target}
                    lang={lang}
                    speechRate={speechRate}
                    compact
                  />
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setRevealedIds((prev) => ({ ...prev, [tp.id]: !prev[tp.id] }))}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {open ? 'Hide native thought' : 'Reveal native thought'}
                  </button>
                  {open && (
                    <span className={`text-sm font-semibold text-zinc-900 ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}>
                      {tp.target}{' '}
                      {tp.subline && <span className="font-mono text-xs font-normal text-zinc-500">({tp.subline})</span>}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
