import { DIALECT_INFO, type LanguageCode } from './types.ts';

const LANG_TAGS: Record<LanguageCode, string[]> = {
  es: ['es-MX', 'es-US', 'es-ES', 'es'],
  fr: ['fr-FR', 'fr-CA', 'fr-BE', 'fr'],
  zh: ['zh-CN', 'zh-TW', 'zh-HK', 'zh'],
  ko: ['ko-KR', 'ko'],
};

let cachedVoices: SpeechSynthesisVoice[] = [];
let listenerAttached = false;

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
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors.
    }
  }
}

function pickBestVoice(lang: LanguageCode | 'en'): SpeechSynthesisVoice | undefined {
  const voices = refreshVoices();
  if (voices.length === 0) return undefined;

  const preferredTags =
    lang === 'en'
      ? ['en-US', 'en-GB', 'en']
      : LANG_TAGS[lang];

  for (const tag of preferredTags) {
    const exact = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase()));
    if (prefix) return prefix;
  }
  return undefined;
}

/**
 * Speaks text aloud through the device speaker with async voice loading and callbacks.
 */
export function speakText(
  text: string,
  lang: LanguageCode | 'en',
  rate = 0.92,
  onEnd?: () => void,
): void {
  if (!isSpeechSupported() || !text.trim()) {
    onEnd?.();
    return;
  }

  initSpeechVoices();

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
  } catch {
    // Ignore browser quirks.
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang === 'en' ? 'en-US' : DIALECT_INFO[lang].bcp47;
  utterance.volume = 1.0;
  utterance.rate = Math.max(0.65, Math.min(1.25, rate));

  const voice = pickBestVoice(lang);
  if (voice) {
    utterance.voice = voice;
  }

  if (onEnd) {
    utterance.onend = () => onEnd();
    utterance.onerror = () => onEnd();
  }

  // Slight timeout prevents Chrome from silently dropping speech right after cancel().
  window.setTimeout(() => {
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      onEnd?.();
    }
  }, 40);
}
