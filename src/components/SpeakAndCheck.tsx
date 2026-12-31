import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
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
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SpeechScoreResult | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const recSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const ttsSupported = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    stopRef.current?.();
    stopRef.current = null;
    setListening(false);
    setError(null);
    setResult(null);
  }, [promptKey, targetText, lang]);

  useEffect(() => {
    return () => {
      stopRef.current?.();
    };
  }, []);

  function handleToggleListen() {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }

    setError(null);
    setResult(null);
    setListening(true);

    const stop = startSpeechCapture({
      lang,
      onResult: (transcript) => {
        const scored = scoreSpokenAttempt(targetText, transcript, lang);
        setResult(scored);
        onScore?.(scored);
      },
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: () => {
        setListening(false);
      },
    });

    if (!stop) {
      setListening(false);
    } else {
      stopRef.current = stop;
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
              <MicOff className="h-4 w-4" aria-hidden="true" />
              Listening... tap to stop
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
            Hear native
          </button>
        )}

        {!recSupported && (
          <span className="text-xs text-zinc-500">
            Mic check requires Chrome or Edge.
          </span>
        )}
      </div>

      {!compact && recSupported && !result && !error && !listening && (
        <p className="text-xs text-zinc-500">
          Checks word accuracy using browser speech recognition for <strong>{DIALECT_INFO[lang].dialect}</strong>.
          Listen to native audio alongside your attempt to compare rhythm and tone.
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          {error}
        </p>
      )}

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
            Heard:{' '}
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
