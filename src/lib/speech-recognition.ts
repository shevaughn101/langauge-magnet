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
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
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

export interface SpeechCaptureOptions {
  lang: LanguageCode;
  fromUserGesture?: boolean;
  audioStartTimeoutMs?: number;
  speechStartTimeoutMs?: number;
  onStart?: () => void;
  onAudioStart?: () => void;
  onSpeechStart?: () => void;
  onInterim: (transcript: string) => void;
  onFinal: (transcript: string, reason: string) => void;
  onError: (message: string, endReason: string) => void;
  onEnd: (endReason: string) => void;
}

let activeInstance: SpeechRecognitionInstance | null = null;
let currentSessionId = 0;
let activeAudioTimer: number | null = null;
let activeSpeechTimer: number | null = null;
let activeStartTimer: number | null = null;

function clearTimers() {
  if (activeAudioTimer !== null) {
    window.clearTimeout(activeAudioTimer);
    activeAudioTimer = null;
  }
  if (activeSpeechTimer !== null) {
    window.clearTimeout(activeSpeechTimer);
    activeSpeechTimer = null;
  }
  if (activeStartTimer !== null) {
    window.clearTimeout(activeStartTimer);
    activeStartTimer = null;
  }
}

function detachHandlers(rec: SpeechRecognitionInstance) {
  rec.onstart = null;
  rec.onaudiostart = null;
  rec.onspeechstart = null;
  rec.onresult = null;
  rec.onerror = null;
  rec.onend = null;
}

/**
 * Deterministically tears down any active or pending SpeechRecognition instance
 * and cancels all watchdogs. Safe to call on turn transitions, text submit, and unmount.
 */
export function teardownSpeechCapture(): void {
  currentSessionId += 1;
  clearTimers();
  if (activeInstance) {
    const prev = activeInstance;
    activeInstance = null;
    detachHandlers(prev);
    try {
      prev.abort?.();
    } catch {
      try {
        prev.stop();
      } catch {
        // Ignore teardown errors on already-stopped instances.
      }
    }
  }
}

/**
 * Captures a single utterance cleanly with:
 * - Fresh SpeechRecognition instance per turn (never reuses a wedged WebKit object)
 * - Unique sessionId gating to discard stale callbacks from prior turns
 * - Immediate start inside user gesture when fromUserGesture=true (required by iOS Safari)
 * - onaudiostart (2.5s) and onspeechstart (7s) watchdogs to recover from silent stalls
 * - Single InvalidStateError retry with a fresh instance
 */
export function startSpeechCapture({
  lang,
  fromUserGesture = false,
  audioStartTimeoutMs = 2500,
  speechStartTimeoutMs = 7000,
  onStart,
  onAudioStart,
  onSpeechStart,
  onInterim,
  onFinal,
  onError,
  onEnd,
}: SpeechCaptureOptions): (() => void) | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onError(
      'Browser speech recognition is unavailable here (use Safari on iPad, Chrome, or Edge — or type your reply below).',
      'unsupported',
    );
    return null;
  }

  teardownSpeechCapture();
  stopSpeaking();

  const sessionId = currentSessionId;
  const isCurrent = () => sessionId === currentSessionId;

  let stoppedByUser = false;
  let latestTranscript = '';
  let deliveredFinal = false;
  let audioStarted = false;
  let speechStarted = false;
  let retriedInvalidState = false;

  const finalize = (reason: string) => {
    if (!isCurrent() || deliveredFinal) return;
    deliveredFinal = true;
    clearTimers();
    if (activeInstance) {
      const current = activeInstance;
      activeInstance = null;
      detachHandlers(current);
    }

    const text = latestTranscript.trim();
    if (text) {
      // Defer delivery out of WebKit's synchronous onend stack so TTS never collides with AVAudioSession teardown.
      window.setTimeout(() => {
        if (!isCurrent()) return;
        onFinal(text, reason);
      }, 0);
    } else {
      window.setTimeout(() => {
        if (!isCurrent()) return;
        onEnd(reason);
      }, 0);
    }
  };

  const fail = (message: string, endReason: string) => {
    if (!isCurrent() || deliveredFinal) return;
    deliveredFinal = true;
    clearTimers();
    if (activeInstance) {
      const current = activeInstance;
      activeInstance = null;
      detachHandlers(current);
      try {
        current.abort?.();
      } catch {
        // Ignore abort errors.
      }
    }
    window.setTimeout(() => {
      if (!isCurrent()) return;
      onError(message, endReason);
    }, 0);
  };

  const createAndStart = (attempt: number) => {
    if (!isCurrent() || deliveredFinal) return;

    const rec = new Ctor();
    activeInstance = rec;
    rec.lang = DIALECT_INFO[lang].bcp47;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;

    rec.onstart = () => {
      if (!isCurrent()) return;
      onStart?.();
      // Watchdog: if iOS Safari fires onstart but never delivers audio frames, abort cleanly and ask for retry.
      activeAudioTimer = window.setTimeout(() => {
        if (!isCurrent() || audioStarted || latestTranscript.trim()) return;
        fail(
          'Microphone started but received no audio frames (common on iOS Safari right after audio playback). Tap Speak again or type your reply.',
          'audio_start_timeout',
        );
      }, audioStartTimeoutMs);
    };

    rec.onaudiostart = () => {
      if (!isCurrent()) return;
      audioStarted = true;
      if (activeAudioTimer !== null) {
        window.clearTimeout(activeAudioTimer);
        activeAudioTimer = null;
      }
      onAudioStart?.();

      activeSpeechTimer = window.setTimeout(() => {
        if (!isCurrent() || speechStarted || latestTranscript.trim()) return;
        fail(
          'No speech detected after mic opened. Speak clearly right after tapping Speak, or type your reply below.',
          'speech_start_timeout',
        );
      }, speechStartTimeoutMs);
    };

    rec.onspeechstart = () => {
      if (!isCurrent()) return;
      audioStarted = true;
      speechStarted = true;
      if (activeAudioTimer !== null) {
        window.clearTimeout(activeAudioTimer);
        activeAudioTimer = null;
      }
      if (activeSpeechTimer !== null) {
        window.clearTimeout(activeSpeechTimer);
        activeSpeechTimer = null;
      }
      onSpeechStart?.();
    };

    rec.onresult = (event) => {
      if (!isCurrent()) return;
      audioStarted = true;
      speechStarted = true;
      if (activeAudioTimer !== null) {
        window.clearTimeout(activeAudioTimer);
        activeAudioTimer = null;
      }
      if (activeSpeechTimer !== null) {
        window.clearTimeout(activeSpeechTimer);
        activeSpeechTimer = null;
      }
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
      const err = event.error || 'unknown';

      if (err === 'aborted') {
        if (stoppedByUser || latestTranscript.trim()) {
          finalize('user_stopped');
        } else {
          fail(
            'Microphone session was interrupted. Tap Speak again or type your reply below.',
            'aborted',
          );
        }
        return;
      }

      if (err === 'not-allowed' || err === 'service-not-allowed') {
        fail(
          'Microphone permission is blocked. Allow microphone access in Safari/browser settings, or type your reply below.',
          err,
        );
        return;
      }

      if (err === 'no-speech') {
        if (latestTranscript.trim()) {
          finalize('no_speech_with_text');
        } else {
          fail(
            'No speech heard. Speak right after tapping Speak, or type your reply below.',
            'no-speech',
          );
        }
        return;
      }

      if (err === 'network') {
        fail(
          'Speech service could not connect (Brave/offline blocks browser speech). Type your reply below to check it.',
          'network',
        );
        return;
      }

      if (err === 'audio-capture') {
        fail(
          'No active microphone detected. Check device microphone settings, or type your reply below.',
          'audio-capture',
        );
        return;
      }

      fail(`Mic unavailable (${err}). Tap Speak again or type what you said below.`, err);
    };

    rec.onend = () => {
      if (!isCurrent()) return;
      finalize(stoppedByUser ? 'user_stopped' : latestTranscript.trim() ? 'recognition_end_text' : 'recognition_end_empty');
    };

    try {
      rec.start();
    } catch (e) {
      const errName = e instanceof Error ? e.name : '';
      if (errName === 'InvalidStateError' && !retriedInvalidState && attempt === 0) {
        retriedInvalidState = true;
        detachHandlers(rec);
        try {
          rec.abort?.();
        } catch {
          // Ignore abort errors.
        }
        activeInstance = null;
        activeStartTimer = window.setTimeout(() => createAndStart(1), 160);
        return;
      }
      fail('Could not start mic right now. Tap Speak again or type what you said below.', errName || 'start_failed');
    }
  };

  if (fromUserGesture) {
    // Keep rec.start() synchronously inside the tap handler for iOS Safari WebKit.
    createAndStart(0);
  } else {
    activeStartTimer = window.setTimeout(() => createAndStart(0), 260);
  }

  return () => {
    if (!isCurrent()) return;
    stoppedByUser = true;
    clearTimers();
    if (activeInstance) {
      try {
        activeInstance.stop();
      } catch {
        finalize('manual_stop_fallback');
      }
    } else {
      finalize('manual_stop_no_instance');
    }
  };
}
