import { DIALECT_INFO, type LanguageCode } from './types.ts';
import { stopSpeaking } from './speech.ts';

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
 * Scores a spoken or typed attempt against a target sentence in the chosen language.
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
      tip: 'No speech detected. Speak clearly or type your reply below to check it.',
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
      const fuzzy =
        !exact &&
        hWords.some((hw) => {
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
        ? 'Clear match! Double-check that your tones rise and fall smoothly alongside the native audio.'
        : 'Clear match! Compare your rhythm and stress against the native audio button.';
  } else if (accuracy >= 60) {
    label = 'Very close';
    tip = 'Most words came through cleanly. Focus on the unhighlighted words and try once more.';
  }

  return { accuracy, heardText: heard, words, label, tip };
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    isFinal?: boolean;
    0?: { transcript?: string };
  }>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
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

let activeInstance: SpeechRecognitionInstance | null = null;
let currentSessionId = 0;
let lastTeardownAt = 0;

function clearActiveRecognition() {
  if (activeInstance) {
    const prev = activeInstance;
    activeInstance = null;
    lastTeardownAt = Date.now();
    prev.onstart = null;
    prev.onresult = null;
    prev.onerror = null;
    prev.onend = null;
    try {
      prev.abort?.();
    } catch {
      // Ignore abort errors on cleanup.
    }
  }
}

/**
 * Captures a single utterance cleanly with unique session IDs and teardown cooldown
 * so consecutive turns (Step 1 -> Step 2 -> Step 3) never stall or drop audio in Chrome/Edge.
 */
export function startSpeechCapture({
  lang,
  onStart,
  onInterim,
  onFinal,
  onError,
  onEnd,
}: {
  lang: LanguageCode;
  onStart?: () => void;
  onInterim: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): (() => void) | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onError('Browser speech recognition is unavailable here (use Chrome or Edge, or type your reply below).');
    return null;
  }

  clearActiveRecognition();
  stopSpeaking();

  currentSessionId += 1;
  const sessionId = currentSessionId;

  const rec = new Ctor();
  activeInstance = rec;
  rec.lang = DIALECT_INFO[lang].bcp47;
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.continuous = false;

  let stoppedByUser = false;
  let latestTranscript = '';
  let deliveredFinal = false;

  const isCurrent = () => sessionId === currentSessionId;

  const finalize = () => {
    if (!isCurrent() || deliveredFinal) return;
    deliveredFinal = true;
    const text = latestTranscript.trim();
    if (activeInstance === rec) {
      activeInstance = null;
      lastTeardownAt = Date.now();
    }
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;

    if (text) {
      onFinal(text);
    } else {
      onEnd();
    }
  };

  rec.onstart = () => {
    if (!isCurrent()) return;
    onStart?.();
  };

  rec.onresult = (event) => {
    if (!isCurrent()) return;
    const pieces: string[] = [];
    for (let i = 0; i < event.results.length; i += 1) {
      const t = event.results[i]?.[0]?.transcript ?? '';
      if (t.trim()) pieces.push(t.trim());
    }
    latestTranscript = pieces.join(' ').trim();
    if (latestTranscript) {
      onInterim(latestTranscript);
    }
  };

  rec.onerror = (event) => {
    if (!isCurrent()) return;

    if (event.error === 'aborted') {
      if (stoppedByUser || latestTranscript.trim()) {
        finalize();
      } else {
        clearActiveRecognition();
        onError(
          'Browser aborted mic capture (common in Brave or when another app holds the mic). Try Chrome/Edge, check the mic icon, or type your reply right below to still get graded.',
        );
        onEnd();
      }
      return;
    }

    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      clearActiveRecognition();
      onError('Microphone permission is blocked. Allow mic access in the address bar, or type your reply below.');
      onEnd();
      return;
    }

    if (event.error === 'no-speech') {
      if (latestTranscript.trim()) {
        finalize();
      } else {
        clearActiveRecognition();
        onError('No speech heard. Speak right after "Mic LIVE", or type your reply below.');
        onEnd();
      }
      return;
    }

    if (event.error === 'network') {
      clearActiveRecognition();
      onError('Speech service could not connect (Brave/offline blocks browser speech). Type your reply below to check it.');
      onEnd();
      return;
    }

    if (event.error === 'audio-capture') {
      clearActiveRecognition();
      onError('No active microphone found. Check Windows Sound Input settings, or type your reply below.');
      onEnd();
      return;
    }

    clearActiveRecognition();
    onError(`Mic unavailable (${event.error}). You can type what you said below to check it.`);
    onEnd();
  };

  rec.onend = () => {
    if (!isCurrent()) return;
    finalize();
  };

  // Ensure Chrome/Edge audio hardware has fully released the previous TTS/recognition session.
  const msSinceTeardown = Date.now() - lastTeardownAt;
  const startDelayMs = Math.max(220, 320 - msSinceTeardown);

  window.setTimeout(() => {
    if (!isCurrent() || activeInstance !== rec) return;
    try {
      rec.start();
    } catch {
      clearActiveRecognition();
      onError('Could not start mic right now. Wait one second and tap Speak again.');
      onEnd();
    }
  }, startDelayMs);

  return () => {
    if (!isCurrent()) return;
    stoppedByUser = true;
    try {
      rec.stop();
    } catch {
      finalize();
    }
  };
}
