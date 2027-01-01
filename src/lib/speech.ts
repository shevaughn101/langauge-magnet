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
  'henri',
  'eloise',
  'xiaoxiao',
  'yunxi',
  'sunhi',
  'injoon',
];

let cachedVoices: SpeechSynthesisVoice[] = [];
let listenerAttached = false;
let queueToken = 0;
let activeAudio: HTMLAudioElement | null = null;
const selectedVoiceURIByLang: Partial<Record<LanguageCode | 'en', string>> = {};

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

export function setPreferredVoiceURI(lang: LanguageCode | 'en', voiceURI: string): void {
  if (voiceURI) {
    selectedVoiceURIByLang[lang] = voiceURI;
  } else {
    delete selectedVoiceURIByLang[lang];
  }
}

export function getPreferredVoiceURI(lang: LanguageCode | 'en'): string {
  return selectedVoiceURIByLang[lang] ?? '';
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
    score += 45;
  }
  if (!voice.localService) {
    score += 25;
  }
  // Gently demote classic robotic Windows desktop voices if better ones exist.
  if (nameLower.includes('david') || nameLower.includes('zira') || nameLower.includes('mark')) {
    score -= 20;
  }
  return score;
}

export function getRankedVoices(lang: LanguageCode | 'en'): SpeechSynthesisVoice[] {
  const voices = refreshVoices();
  const preferredTags = lang === 'en' ? ['en-US', 'en-GB', 'en'] : LANG_TAGS[lang];
  return voices
    .map((voice) => ({ voice, score: scoreVoice(voice, preferredTags) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.voice);
}

function pickBestVoice(lang: LanguageCode | 'en'): SpeechSynthesisVoice | undefined {
  const voices = refreshVoices();
  const chosenURI = selectedVoiceURIByLang[lang];
  if (chosenURI) {
    const match = voices.find((v) => v.voiceURI === chosenURI);
    if (match) return match;
  }
  return getRankedVoices(lang)[0];
}

export function stopSpeaking(): void {
  queueToken += 1;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // Ignore audio cleanup errors.
    }
    activeAudio = null;
  }
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors.
    }
  }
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
 * Tries the optional server-side neural TTS endpoint (/api/tts) if configured with OPENAI_API_KEY.
 * Returns true if audio played, false to fall back seamlessly to the best device voice.
 */
async function tryNeuralTTS(seg: SpeechSegment, token: number): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: seg.text,
        lang: seg.lang,
        rate: seg.rate ?? (seg.lang === 'en' ? 0.96 : 0.9),
      }),
    });
    if (!res.ok || queueToken !== token) return false;
    const blob = await res.blob();
    if (!blob.size || queueToken !== token) return false;

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudio = audio;
    await new Promise<void>((resolve) => {
      audio.onended = () => {
        URL.revokeObjectURL(url);
        if (activeAudio === audio) activeAudio = null;
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (activeAudio === audio) activeAudio = null;
        resolve();
      };
      audio.play().catch(() => {
        URL.revokeObjectURL(url);
        if (activeAudio === audio) activeAudio = null;
        resolve();
      });
    });
    return true;
  } catch {
    return false;
  }
}

let neuralTtsChecked = false;
let neuralTtsAvailable = false;

async function canUseNeuralTTS(): Promise<boolean> {
  if (neuralTtsChecked) return neuralTtsAvailable;
  neuralTtsChecked = true;
  try {
    const res = await fetch('/api/tts', { method: 'GET' });
    if (!res.ok) return false;
    const data = (await res.json()) as { enabled?: boolean };
    neuralTtsAvailable = Boolean(data.enabled);
  } catch {
    neuralTtsAvailable = false;
  }
  return neuralTtsAvailable;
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
 * explanations and native target-language voices (or optional server neural TTS).
 */
export function speakSegments(segments: SpeechSegment[], onAllEnd?: () => void): void {
  const valid = segments
    .map((s) => ({ ...s, text: cleanForSpeech(s.text) }))
    .filter((s) => s.text.length > 0);

  if (valid.length === 0) {
    onAllEnd?.();
    return;
  }

  initSpeechVoices();
  const currentToken = queueToken + 1;
  queueToken = currentToken;

  if (activeAudio) {
    try {
      activeAudio.pause();
    } catch {
      // Ignore pause errors.
    }
    activeAudio = null;
  }
  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
    } catch {
      // Ignore browser quirks.
    }
  }

  const run = async () => {
    const useNeural = await canUseNeuralTTS();
    if (queueToken !== currentToken) return;

    for (const seg of valid) {
      if (queueToken !== currentToken) return;

      if (useNeural) {
        const played = await tryNeuralTTS(seg, currentToken);
        if (played) continue;
      }

      if (!isSpeechSupported()) continue;

      await new Promise<void>((resolve) => {
        if (queueToken !== currentToken) {
          resolve();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(seg.text);
        utterance.lang = seg.lang === 'en' ? 'en-US' : DIALECT_INFO[seg.lang].bcp47;
        utterance.volume = 1.0;
        utterance.rate = Math.max(0.7, Math.min(1.15, seg.rate ?? (seg.lang === 'en' ? 0.96 : 0.9)));
        utterance.pitch = 1.0;

        const voice = pickBestVoice(seg.lang);
        if (voice) utterance.voice = voice;

        let settled = false;
        let safetyTimer = 0;
        let keepAlive = 0;

        const finish = () => {
          if (settled) return;
          settled = true;
          if (safetyTimer) window.clearTimeout(safetyTimer);
          if (keepAlive) window.clearInterval(keepAlive);
          resolve();
        };

        utterance.onend = () => window.setTimeout(finish, 180);
        utterance.onerror = () => window.setTimeout(finish, 100);

        // Workaround for Chromium's ~14-second speechSynthesis auto-pause bug.
        keepAlive = window.setInterval(() => {
          if (settled || queueToken !== currentToken) {
            window.clearInterval(keepAlive);
            return;
          }
          try {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          } catch {
            // Ignore resume errors.
          }
        }, 4000);

        // Properly cleared safety fallback in case a browser never fires onend.
        const maxMs = Math.max(3500, seg.text.length * 115);
        safetyTimer = window.setTimeout(finish, maxMs);

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          finish();
        }
      });
    }

    if (queueToken === currentToken) {
      onAllEnd?.();
    }
  };

  window.setTimeout(() => {
    void run();
  }, 45);
}
