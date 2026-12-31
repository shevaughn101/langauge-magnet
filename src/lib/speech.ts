import type { LanguageCode } from './types.ts';

const LANG_TAGS: Record<LanguageCode, string[]> = {
  es: ['es-MX', 'es-US', 'es-ES', 'es'],
  fr: ['fr-FR', 'fr-CA', 'fr-BE', 'fr'],
  zh: ['zh-CN', 'zh-TW', 'zh-HK', 'zh'],
  ko: ['ko-KR', 'ko'],
};

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text: string, lang: LanguageCode, rate = 0.92): void {
  if (!isSpeechSupported() || !text.trim()) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const preferredTags = LANG_TAGS[lang];
  utterance.lang = preferredTags[0];
  utterance.rate = Math.max(0.65, Math.min(1.25, rate));

  const voices = window.speechSynthesis.getVoices();
  const match = preferredTags
    .map((tag) => voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase())))
    .find(Boolean);

  if (match) {
    utterance.voice = match;
  }

  window.speechSynthesis.speak(utterance);
}
