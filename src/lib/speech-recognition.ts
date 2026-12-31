import { DIALECT_INFO, type LanguageCode } from './types.ts';

export interface WordMatchResult {
  expected: string;
  matched: boolean;
}

export interface SpeechScoreResult {
  accuracy: number;
  heardText: string;
  words: WordMatchResult[];
  label: 'Sounds great!' | 'Very close' | 'Keep practicing';
  tip: string;
}

export function normalizeSpeechText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:"'’“”()\-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * Scores a spoken transcript against a target sentence in the chosen language.
 */
export function scoreSpokenAttempt(target: string, heard: string, lang: LanguageCode): SpeechScoreResult {
  const normTarget = normalizeSpeechText(target);
  const normHeard = normalizeSpeechText(heard);

  if (!normTarget || !normHeard) {
    return {
      accuracy: 0,
      heardText: heard,
      words: [],
      label: 'Keep practicing',
      tip: 'No speech detected. Tap the microphone and speak the full sentence clearly.',
    };
  }

  let accuracy = 0;
  let words: WordMatchResult[] = [];

  if (lang === 'zh') {
    const tChars = normTarget.replace(/\s+/g, '').split('');
    const hCompact = normHeard.replace(/\s+/g, '');
    const dist = editDistance(tChars.join(''), hCompact);
    const maxLen = Math.max(tChars.length, hCompact.length, 1);
    accuracy = Math.max(0, Math.round((1 - dist / maxLen) * 100));
    words = tChars.map((ch) => ({ expected: ch, matched: hCompact.includes(ch) }));
  } else {
    const tWords = normTarget.split(' ').filter(Boolean);
    const hWords = normHeard.split(' ').filter(Boolean);
    const hSet = new Set(hWords);
    const rawTokens = target.replace(/[¿?¡!.,;:"'“”]/g, '').trim().split(/\s+/).filter(Boolean);

    words = rawTokens.map((tok, i) => {
      const nt = tWords[i] ?? normalizeSpeechText(tok);
      const exact = hSet.has(nt);
      const fuzzy = !exact && hWords.some((hw) => {
        const d = editDistance(nt, hw);
        return d <= 1 && nt.length >= 3;
      });
      return { expected: tok, matched: exact || fuzzy };
    });

    const wordHitRatio = words.length > 0 ? words.filter((w) => w.matched).length / words.length : 0;
    const dist = editDistance(normTarget, normHeard);
    const charRatio = Math.max(0, 1 - dist / Math.max(normTarget.length, normHeard.length, 1));
    accuracy = Math.max(0, Math.min(100, Math.round((wordHitRatio * 0.65 + charRatio * 0.35) * 100)));
  }

  let label: SpeechScoreResult['label'] = 'Keep practicing';
  let tip = 'Replay the native voice slowly (0.78×), notice the rhythm, and try again.';

  if (accuracy >= 85) {
    label = 'Sounds great!';
    tip =
      lang === 'zh'
        ? 'Clear match! Double-check that your tones rise and fall smoothly when matching the native audio.'
        : 'Clear match! Compare your rhythm and stress against the native audio button.';
  } else if (accuracy >= 60) {
    label = 'Very close';
    tip = 'Most words came through cleanly. Focus on the highlighted words below and try once more.';
  }

  return { accuracy, heardText: heard, words, label, tip };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function startSpeechCapture({
  lang,
  onResult,
  onError,
  onEnd,
}: {
  lang: LanguageCode;
  onResult: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): (() => void) | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
    return null;
  }

  const rec = new Ctor();
  rec.lang = DIALECT_INFO[lang].bcp47;
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = false;

  rec.onresult = (event) => {
    const first = event.results?.[0]?.[0]?.transcript ?? '';
    if (first.trim()) {
      onResult(first.trim());
    } else {
      onError('Could not hear a clear sentence. Try again closer to the mic.');
    }
  };

  rec.onerror = (event) => {
    if (event.error === 'not-allowed') {
      onError('Microphone access was blocked. Allow microphone permission in your browser bar.');
    } else if (event.error === 'no-speech') {
      onError('No speech detected. Tap the mic and speak right away.');
    } else {
      onError(`Could not capture audio (${event.error}). Try again.`);
    }
  };

  rec.onend = () => {
    onEnd();
  };

  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      // Ignore already-stopped errors.
    }
  };
}
