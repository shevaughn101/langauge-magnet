import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Mic, Square, Volume2 } from 'lucide-react';
import {
  isSpeechRecognitionSupported,
  scoreSpokenAttempt,
  startSpeechCapture,
  type SpeechScoreResult,
} from '../lib/speech-recognition.ts';
import { isSpeechSupported, speakText } from '../lib/speech.ts';
import { DIALECT_INFO, type LanguageCode } from '../lib/types.ts';

interface SpeakAndCheckProps {
  targetText: string;
  lang: LanguageCode;
  speechRate: number;
  promptKey: string;
  compact?: boolean;
  onScore?: (score: SpeechScoreResult) => void;
}

export function SpeakAndCheck({
  targetText,
  lang,
  speechRate,
  promptKey,
  compact = false,
  onScore,
}: SpeakAndCheckProps) {
  const [listening, setListening] = useState(false);
  const [liveText, setLiveText] = useState('');
  const [manualText, setManualText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SpeechScoreResult | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const recSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const ttsSupported = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    if (stopRef.current) {
      stopRef.current();
      stopRef.current = null;
    }
    setListening(false);
    setLiveText('');
    setManualText('');
    setError(null);
    setResult(null);
  }, [promptKey, targetText, lang]);

  useEffect(() => {
    return () => {
      if (stopRef.current) {
        stopRef.current();
        stopRef.current = null;
      }
    };
  }, []);

  function gradeText(text: string) {
    const scored = scoreSpokenAttempt(targetText, text, lang);
    setResult(scored);
    onScore?.(scored);
  }

  function handleToggleListen() {
    if (listening) {
      stopRef.current?.();
      stopRef.current = null;
      setListening(false);
      return;
    }

    setError(null);
    setResult(null);
    setLiveText('');

    const stop = startSpeechCapture({
      lang,
      onInterim: (transcript) => {
        setLiveText(transcript);
      },
      onFinal: (transcript) => {
        setLiveText('');
        setManualText(transcript);
        gradeText(transcript);
      },
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: () => {
        stopRef.current = null;
        setListening(false);
      },
    });

    if (stop) {
      stopRef.current = stop;
      setListening(true);
    }
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3 rounded-2xl border border-[#e4e0d8] bg-white p-4'}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleToggleListen}
          disabled={!recSupported}
          className={`flex min-h-[42px] items-center gap-2 rounded-xl border-b-[3px] px-4 text-sm font-semibold transition ${
            listening
              ? 'border-rose-800 bg-rose-600 text-white'
              : recSupported
                ? 'border-sky-800 bg-sky-600 text-white hover:bg-sky-700'
                : 'border-zinc-300 bg-zinc-200 text-zinc-500'
          }`}
        >
          {listening ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Stop &amp; check
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" aria-hidden="true" />
              Speak &amp; check ({DIALECT_INFO[lang].shortLabel})
            </>
          )}
        </button>

        {ttsSupported && (
          <button
            type="button"
            onClick={() => speakText(targetText, lang, speechRate)}
            className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            <Volume2 className="h-4 w-4 text-amber-700" aria-hidden="true" />
            Play on speaker
          </button>
        )}
      </div>

      {listening && (
        <div
          aria-live="polite"
          className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm text-sky-950"
        >
          <span className="font-semibold">Listening ({DIALECT_INFO[lang].shortLabel}): </span>
          <span className={lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}>
            {liveText || 'Speak the sentence now, then pause or tap Stop & check.'}
          </span>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
          {error}
        </p>
      )}

      {/* Always-available manual check fallback so learners are never blocked */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && manualText.trim()) {
              e.preventDefault();
              gradeText(manualText.trim());
            }
          }}
          placeholder="Or type what you said to check it..."
          className={`min-h-[38px] flex-1 rounded-xl border border-[#d6d0c4] bg-[#faf8f4] px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-sky-600 focus:outline-none ${
            lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''
          }`}
        />
        <button
          type="button"
          disabled={!manualText.trim()}
          onClick={() => gradeText(manualText.trim())}
          className="flex min-h-[38px] items-center gap-1 rounded-xl border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          Check
        </button>
      </div>

      {result && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 ${
            result.accuracy >= 85
              ? 'border-emerald-300 bg-emerald-50'
              : result.accuracy >= 60
                ? 'border-amber-300 bg-amber-50'
                : 'border-rose-200 bg-rose-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-zinc-900">{result.label}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                result.accuracy >= 85
                  ? 'bg-emerald-600 text-white'
                  : result.accuracy >= 60
                    ? 'bg-amber-600 text-white'
                    : 'bg-rose-600 text-white'
              }`}
            >
              {result.accuracy}% match
            </span>
          </div>

          <p className="mt-1.5 text-xs text-zinc-700">
            Checked:{' '}
            <span className={`font-semibold text-zinc-900 ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}>
              “{result.heardText}”
            </span>
          </p>

          {result.words.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {result.words.map((w, i) => (
                <span
                  key={i}
                  className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                    w.matched ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'
                  } ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}
                >
                  {w.matched ? `✓ ${w.expected}` : w.expected}
                </span>
              ))}
            </div>
          )}

          <p className="mt-2 text-xs text-zinc-700">{result.tip}</p>
        </div>
      )}
    </div>
  );
}
