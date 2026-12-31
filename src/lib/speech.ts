import { DIALECT_INFO, type LanguageCode } from './types.ts';

const LANG_TAGS: Record<LanguageCode, string[]> = {
  es: ['es-MX', 'es-US', 'es-ES', 'es'],
  fr: ['fr-FR', 'fr-CA', 'fr-BE', 'fr'],
  zh: ['zh-CN', 'zh-TW', 'zh-HK', 'zh'],
  ko: ['ko-KR', 'ko'],
};

const NATURAL_VOICE_HINTS = [
  'natural',
  'neural',
  'online',
  'enhanced',
  'premium',
  'google',
  'aria',
  'jenny',
  'ava',
  'andrew',
  'samantha',
  'dalia',
  'paulina',
  'denise',
  'xiaoxiao',
  'sunhi',
];

let cachedVoices: SpeechSynthesisVoice[] = [];
let listenerAttached = false;
let queueToken = 0;

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

export function initSpeechVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  refreshVoices();
  if (!listenerAttached && 'onvoiceschanged' in window.speechSynthesis) {
    listenerAttached = true;
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      refreshVoices();
    });
  }
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  queueToken += 1;
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors.
    }
  }
}

function scoreVoice(voice: SpeechSynthesisVoice, preferredTags: string[]): number {
  const langLower = voice.lang.toLowerCase();
  const nameLower = voice.name.toLowerCase();

  let score = 0;
  for (let i = 0; i < preferredTags.length; i += 1) {
    const tag = preferredTags[i].toLowerCase();
    if (langLower === tag) {
      score += 100 - i * 10;
      break;
    }
    if (langLower.startsWith(tag)) {
      score += 60 - i * 10;
      break;
    }
  }
  if (score === 0) return 0;

  if (NATURAL_VOICE_HINTS.some((hint) => nameLower.includes(hint))) {
    score += 35;
  }
  if (!voice.localService) {
    // Cloud/online voices in Edge & Chrome generally sound far more human.
    score += 15;
  }
  return score;
}

function pickBestVoice(lang: LanguageCode | 'en'): SpeechSynthesisVoice | undefined {
  const voices = refreshVoices();
  if (voices.length === 0) return undefined;

  const preferredTags = lang === 'en' ? ['en-US', 'en-GB', 'en'] : LANG_TAGS[lang];
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = 0;

  for (const voice of voices) {
    const s = scoreVoice(voice, preferredTags);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best;
}

function cleanForSpeech(text: string): string {
  return text
    .replace(/[“”"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SpeechSegment {
  text: string;
  lang: LanguageCode | 'en';
  rate?: number;
}

/**
 * Speaks a single phrase aloud through the device speaker using the most natural matching voice.
 */
export function speakText(
  text: string,
  lang: LanguageCode | 'en',
  rate = 0.92,
  onEnd?: () => void,
): void {
  speakSegments([{ text, lang, rate }], onEnd);
}

/**
 * Speaks an ordered sequence of segments, seamlessly switching between natural English
 * explanations and native target-language voices so phrases never sound robotic.
 */
export function speakSegments(segments: SpeechSegment[], onAllEnd?: () => void): void {
  const valid = segments
    .map((s) => ({ ...s, text: cleanForSpeech(s.text) }))
    .filter((s) => s.text.length > 0);

  if (!isSpeechSupported() || valid.length === 0) {
    onAllEnd?.();
    return;
  }

  initSpeechVoices();
  const currentToken = queueToken + 1;
  queueToken = currentToken;

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
  } catch {
    // Ignore browser quirks.
  }

  let index = 0;

  const playNext = () => {
    if (queueToken !== currentToken) return;
    if (index >= valid.length) {
      onAllEnd?.();
      return;
    }

    const seg = valid[index];
    index += 1;

    const utterance = new SpeechSynthesisUtterance(seg.text);
    utterance.lang = seg.lang === 'en' ? 'en-US' : DIALECT_INFO[seg.lang].bcp47;
    utterance.volume = 1.0;
    utterance.rate = Math.max(0.7, Math.min(1.15, seg.rate ?? (seg.lang === 'en' ? 0.96 : 0.9)));
    utterance.pitch = 1.0;

    const voice = pickBestVoice(seg.lang);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onend = () => {
      if (queueToken !== currentToken) return;
      window.setTimeout(playNext, 140);
    };
    utterance.onerror = () => {
      if (queueToken !== currentToken) return;
      window.setTimeout(playNext, 80);
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      playNext();
    }
  };

  window.setTimeout(playNext, 50);
}
