import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Keyboard, LayoutGrid, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { isSpeechSupported, speakText } from '../lib/speech.ts';
import type { LanguageCode } from '../lib/types.ts';

interface WordBankBuilderProps {
  promptKey: string;
  targetText: string;
  lang: LanguageCode;
  speechRate: number;
  distractors?: string[];
  onCorrect?: () => void;
  onReveal?: () => void;
  revealLabel?: string;
}

interface Tile {
  id: string;
  word: string;
  used: boolean;
}

function normalizeForCheck(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:"'’“”()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeSentence(text: string, lang: LanguageCode): string[] {
  const cleaned = text.replace(/[¿?¡!.,;:"'“”]/g, '').trim();
  if (!cleaned) return [];
  if (lang === 'zh') {
    // Group Chinese into readable 1-2 character chunks without breaking punctuation.
    const compact = cleaned.replace(/\s+/g, '');
    const chunks: string[] = [];
    let i = 0;
    while (i < compact.length) {
      const size = compact.length - i === 3 ? 1 : i % 2 === 0 && i + 1 < compact.length ? 2 : 1;
      chunks.push(compact.slice(i, i + size));
      i += size;
    }
    return chunks;
  }
  return cleaned.split(/\s+/).filter(Boolean);
}

function deterministicShuffle<T>(items: T[], seedText: string): T[] {
  const out = [...items];
  let seed = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  for (let i = out.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function WordBankBuilder({
  promptKey,
  targetText,
  lang,
  speechRate,
  distractors = [],
  onCorrect,
  onReveal,
  revealLabel = 'Show answer',
}: WordBankBuilderProps) {
  const [inputMode, setInputMode] = useState<'bank' | 'type'>('bank');
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [typedValue, setTypedValue] = useState('');
  const [status, setStatus] = useState<'idle' | 'correct' | 'retry' | 'revealed'>('idle');
  const speechOk = useMemo(() => isSpeechSupported(), []);

  const targetTokens = useMemo(() => tokenizeSentence(targetText, lang), [targetText, lang]);

  useEffect(() => {
    const baseTiles: Tile[] = targetTokens.map((word, idx) => ({
      id: `t-${idx}`,
      word,
      used: false,
    }));

    const existingNorm = new Set(targetTokens.map((t) => normalizeForCheck(t)));
    const extraTiles: Tile[] = distractors
      .filter((w) => w && !existingNorm.has(normalizeForCheck(w)))
      .slice(0, 2)
      .map((word, idx) => ({
        id: `d-${idx}`,
        word,
        used: false,
      }));

    const shuffled = deterministicShuffle([...baseTiles, ...extraTiles], `${promptKey}:${targetText}`);
    setTiles(shuffled);
    setSelectedIds([]);
    setTypedValue('');
    setStatus('idle');
  }, [promptKey, targetText, targetTokens, distractors]);

  const selectedWords = selectedIds
    .map((id) => tiles.find((t) => t.id === id)?.word ?? '')
    .filter(Boolean);

  const builtSentence = lang === 'zh' ? selectedWords.join('') : selectedWords.join(' ');
  const activeAttempt = inputMode === 'bank' ? builtSentence : typedValue;

  function handleAddTile(tile: Tile) {
    if (tile.used || status === 'correct') return;
    if (speechOk) {
      speakText(tile.word, lang, speechRate);
    }
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? { ...t, used: true } : t)));
    setSelectedIds((prev) => [...prev, tile.id]);
    if (status === 'retry') setStatus('idle');
  }

  function handleRemoveSelected(id: string) {
    if (status === 'correct') return;
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setTiles((prev) => prev.map((t) => (t.id === id ? { ...t, used: false } : t)));
    if (status === 'retry') setStatus('idle');
  }

  function handleReset() {
    setSelectedIds([]);
    setTypedValue('');
    setTiles((prev) => prev.map((t) => ({ ...t, used: false })));
    setStatus('idle');
  }

  function handleCheck() {
    const attemptNorm = normalizeForCheck(activeAttempt);
    const targetNorm = normalizeForCheck(targetText);
    if (!attemptNorm) return;

    const compactAttempt = attemptNorm.replace(/\s+/g, '');
    const compactTarget = targetNorm.replace(/\s+/g, '');
    const isMatch = lang === 'zh' ? compactAttempt === compactTarget : attemptNorm === targetNorm;

    if (isMatch) {
      setStatus('correct');
      if (speechOk) {
        speakText(targetText, lang, speechRate);
      }
      onCorrect?.();
    } else {
      setStatus('retry');
    }
  }

  function handleShowAnswer() {
    setStatus('revealed');
    if (speechOk) {
      speakText(targetText, lang, speechRate);
    }
    onReveal?.();
  }

  const attemptTokens = tokenizeSentence(activeAttempt, lang);
  const canCheck = activeAttempt.trim().length > 0 && status !== 'correct';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-600">
          {inputMode === 'bank'
            ? 'Tap the word tiles in order to build your sentence:'
            : 'Type your answer below (accents are optional):'}
        </span>
        <div className="inline-flex rounded-xl border border-[#e4e0d8] bg-white p-0.5">
          <button
            type="button"
            onClick={() => {
              setInputMode('bank');
              setStatus('idle');
            }}
            aria-pressed={inputMode === 'bank'}
            className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${
              inputMode === 'bank' ? 'bg-amber-100 text-amber-950' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Tap words
          </button>
          <button
            type="button"
            onClick={() => {
              setInputMode('type');
              setStatus('idle');
            }}
            aria-pressed={inputMode === 'type'}
            className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition ${
              inputMode === 'type' ? 'bg-amber-100 text-amber-950' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            Type it
          </button>
        </div>
      </div>

      {inputMode === 'bank' ? (
        <div className="space-y-3">
          {/* Answer tray */}
          <div
            aria-label="Your built sentence"
            className={`min-h-[68px] rounded-2xl border-2 border-dashed p-3 transition ${
              status === 'correct'
                ? 'border-emerald-400 bg-emerald-50/70'
                : status === 'retry'
                  ? 'border-amber-400 bg-amber-50/50'
                  : 'border-[#d6d0c4] bg-white'
            }`}
          >
            {selectedIds.length === 0 ? (
              <p className="py-1.5 text-sm text-zinc-400">Your sentence will appear here as you tap words below.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedIds.map((id) => {
                  const tile = tiles.find((t) => t.id === id);
                  if (!tile) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleRemoveSelected(id)}
                      className={`rounded-xl border-2 border-b-[3px] px-3 py-1.5 text-sm font-semibold shadow-xs transition active:translate-y-[1px] ${
                        status === 'correct'
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                          : 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
                      } ${lang === 'zh' ? 'font-zh text-base' : lang === 'ko' ? 'font-ko text-base' : ''}`}
                    >
                      {tile.word}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Word bank */}
          <div className="flex flex-wrap gap-2" aria-label="Word bank">
            {tiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                disabled={tile.used || status === 'correct'}
                onClick={() => handleAddTile(tile)}
                className={`min-h-[42px] rounded-xl border-2 border-b-[3px] px-3.5 py-2 text-sm font-medium transition ${
                  tile.used
                    ? 'border-[#e4e0d8] bg-[#ebe7de] text-transparent select-none'
                    : 'border-[#d6d0c4] bg-white text-zinc-900 hover:border-amber-500 hover:bg-amber-50 active:translate-y-[1px]'
                } ${lang === 'zh' ? 'font-zh text-base' : lang === 'ko' ? 'font-ko text-base' : ''}`}
              >
                {tile.word}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <input
            type="text"
            value={typedValue}
            onChange={(e) => {
              setTypedValue(e.target.value);
              if (status === 'retry') setStatus('idle');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && canCheck) {
                e.preventDefault();
                handleCheck();
              }
            }}
            placeholder="Type your sentence here..."
            className={`min-h-[52px] w-full rounded-2xl border-2 border-[#d6d0c4] bg-white px-4 py-3 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-amber-600 focus:outline-none ${
              lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''
            }`}
          />
        </div>
      )}

      {/* Action row */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCheck}
          disabled={!canCheck}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border-b-[3px] border-emerald-800 bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:border-zinc-300 disabled:bg-zinc-200 disabled:text-zinc-500"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Check
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-3.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear
        </button>

        <button
          type="button"
          onClick={handleShowAnswer}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#d6d0c4] bg-white px-3.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
        >
          {revealLabel}
        </button>
      </div>

      {/* Friendly Feedback Banner */}
      {status === 'correct' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950"
        >
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Nice job! You framed it right.</p>
              <p className={`mt-0.5 text-base font-medium ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}>
                {targetText}
              </p>
            </div>
          </div>
          {speechOk && (
            <button
              type="button"
              onClick={() => speakText(targetText, lang, speechRate)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-emerald-900 shadow-xs hover:bg-emerald-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Listen
            </button>
          )}
        </div>
      )}

      {status === 'retry' && (
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="text-sm font-semibold">Almost there! Compare word by word:</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {targetTokens.map((expected, idx) => {
              const got = attemptTokens[idx];
              const match = got && normalizeForCheck(got) === normalizeForCheck(expected);
              return (
                <span
                  key={idx}
                  className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                    match
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  {match ? `✓ ${expected}` : `${idx + 1}. try again`}
                </span>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-amber-900">
            Green words are in the right spot. Swap or reorder the remaining word(s) and press <strong>Check</strong>.
          </p>
        </div>
      )}

      {status === 'revealed' && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-300 bg-white p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Target sentence</p>
            <p className={`mt-1 text-lg font-semibold text-zinc-900 ${lang === 'zh' ? 'font-zh' : lang === 'ko' ? 'font-ko' : ''}`}>
              {targetText}
            </p>
          </div>
          {speechOk && (
            <button
              type="button"
              onClick={() => speakText(targetText, lang, speechRate)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-[#faf8f4] px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Listen
            </button>
          )}
        </div>
      )}
    </div>
  );
}
