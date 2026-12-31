export type LanguageCode = 'es' | 'fr' | 'zh' | 'ko';

export type DrillMode = 'recognise' | 'build' | 'flip' | 'transfer';

export interface DialectMeta {
  code: LanguageCode;
  label: string;
  shortLabel: string;
  dialect: string;
  bcp47: string;
  rationale: string;
}

export const DIALECT_INFO: Record<LanguageCode, DialectMeta> = {
  es: {
    code: 'es',
    label: 'Spanish',
    shortLabel: 'ES-MX',
    dialect: 'Mexican Spanish (es-MX)',
    bcp47: 'es-MX',
    rationale: 'Largest single-country native speaker base (~125M+), neutral vowel clarity, uses ustedes for all plural "you".',
  },
  fr: {
    code: 'fr',
    label: 'French',
    shortLabel: 'FR-FR',
    dialect: 'Standard Metropolitan French (fr-FR)',
    bcp47: 'fr-FR',
    rationale: 'Most widely taught and mutually understood everyday French standard across Europe and Africa.',
  },
  zh: {
    code: 'zh',
    label: 'Mandarin',
    shortLabel: 'ZH-CN',
    dialect: 'Standard Mainland Mandarin / Putonghua (zh-CN)',
    bcp47: 'zh-CN',
    rationale: 'Official standard spoken by over 1 billion speakers; Simplified characters with tone-marked Pinyin.',
  },
  ko: {
    code: 'ko',
    label: 'Korean',
    shortLabel: 'KO-KR',
    dialect: 'Seoul Standard Korean (ko-KR)',
    bcp47: 'ko-KR',
    rationale: 'Default broadcast and everyday polite (-요) register understood across South Korea.',
  },
};

export interface FrameSlot {
  label: string;
  example: string;
}

export interface SentenceFrame {
  pattern: string;
  meaning: string;
  slots: FrameSlot[];
  exampleEs: string;
  exampleEn: string;
}

export interface SpanishPrompt {
  id: string;
  mode: DrillMode;
  promptEn: string;
  hint: string;
  targetEs: string;
  flipLabel?: string;
  flipTargetEs?: string;
}

export interface SpanishDayUnit {
  day: number;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  objective: string;
  deductionRule: string;
  cognateFocus?: string;
  frames: SentenceFrame[];
  prompts: SpanishPrompt[];
  recyclingTags: string[];
}

export interface SpanishPhaseMeta {
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  dayStart: number;
  dayEnd: number;
  summary: string;
}

export interface LanguageRealizationBase {
  text: string;
  slotMap: string[];
  grammarNote: string;
}

export interface SpanishRealization extends LanguageRealizationBase {
  flippedText: string;
  flipInstruction: string;
}

export interface FrenchRealization extends LanguageRealizationBase {
  pronunciationHint: string;
  flippedText: string;
  flipInstruction: string;
  interferenceNote: string;
}

export interface MandarinRealization extends LanguageRealizationBase {
  hanzi: string;
  pinyin: string;
  tonePattern: string;
  flippedHanzi: string;
  flippedPinyin: string;
  flipInstruction: string;
}

export interface KoreanRealization extends LanguageRealizationBase {
  hangul: string;
  romanization: string;
  politeness: string;
  flippedHangul: string;
  flippedRomanization: string;
  flipInstruction: string;
}

export interface TrilingualDrillPrompt {
  mode: DrillMode;
  sourceLang?: LanguageCode;
  targetLang: LanguageCode;
  instruction: string;
  answer: string;
  subline?: string;
}

export interface InterferenceWarning {
  pair: string;
  title: string;
  detail: string;
}

export interface TrilingualSet {
  id: string;
  pack: 1 | 2 | 3;
  category: string;
  coreMeaning: string;
  wordOrderNote: string;
  es: SpanishRealization;
  zh: MandarinRealization;
  ko: KoreanRealization;
  drills: TrilingualDrillPrompt[];
  interferenceWarnings: InterferenceWarning[];
}

export interface EverydayTurn {
  speaker: 'A' | 'B';
  meaningEn: string;
  es: string;
  fr: string;
  zh: string;
  zhPinyin: string;
  ko: string;
  koRom: string;
}

export interface EverydayScenario {
  id: string;
  level: 'Zero Beginner' | 'Everyday Core' | 'Confident Chat';
  title: string;
  goal: string;
  turns: EverydayTurn[];
}

export interface TrilingualPackMeta {
  pack: 1 | 2 | 3;
  title: string;
  summary: string;
  count: number;
}

export interface LearnerProgress {
  completedDays: number[];
  practicedPrompts: Record<string, number>;
  completedTrilingualSets: string[];
  drillCounts: Record<DrillMode, number>;
  preferences: {
    showPinyin: boolean;
    showRomanization: boolean;
    speechRate: number;
    activeLanguages: LanguageCode[];
    lastOpenedDay: number;
  };
}
