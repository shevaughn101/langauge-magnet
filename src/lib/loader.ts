import type {
  EverydayScenario,
  FrenchRealization,
  SpanishDayUnit,
  SpanishPhaseMeta,
  TrilingualPackMeta,
  TrilingualSet,
} from './types.ts';

export const SPANISH_PHASES: SpanishPhaseMeta[] = [
  {
    phase: 1,
    title: 'Core Frames & Cognates',
    dayStart: 1,
    dayEnd: 10,
    summary: 'Suffix transfer (-ción/-dad/-oso/-mente), modal infinitives, negation, and near future.',
  },
  {
    phase: 2,
    title: 'Gender, Articles & Clitics',
    dayStart: 11,
    dayEnd: 20,
    summary: 'Noun agreement, ser vs estar, direct/indirect object pronouns, and reflexive frames.',
  },
  {
    phase: 3,
    title: 'Past Anchors',
    dayStart: 21,
    dayEnd: 30,
    summary: 'Present perfect, preterite timeline, imperfect backdrop, and past-tense contrasts.',
  },
  {
    phase: 4,
    title: 'Future, Hypotheticals & Subjunctive',
    dayStart: 31,
    dayEnd: 40,
    summary: 'Synthetic future, conditional, si-clauses, and high-frequency subjunctive triggers.',
  },
  {
    phase: 5,
    title: 'Connected Narratives & Hedging',
    dayStart: 41,
    dayEnd: 50,
    summary: 'Connectors, relative clauses, stance hedging, and reported speech.',
  },
  {
    phase: 6,
    title: 'Fast Spoken Repair & Fluency',
    dayStart: 51,
    dayEnd: 60,
    summary: 'Self-repair markers, fronting, rapid Q&A recycling, and unrehearsed monologues.',
  },
];

export const TRILINGUAL_PACKS: TrilingualPackMeta[] = [
  {
    pack: 1,
    title: 'Core Needs, Modality & Movement',
    summary: 'Wanting, needing, going, negation, and existence across SVO and SOV frames.',
    count: 10,
  },
  {
    pack: 2,
    title: 'Time, Aspect, Questions & Opinions',
    summary: 'Past completion, experience, progressive actions, polite requests, and comparisons.',
    count: 10,
  },
  {
    pack: 3,
    title: 'Conditionals, Hedging & Spoken Repair',
    summary: 'If-clauses, nuance, connectors, clarification, and fast switching under pressure.',
    count: 10,
  },
];

const spanishPhaseCache = new Map<number, SpanishDayUnit[]>();
const trilingualPackCache = new Map<number, TrilingualSet[]>();

export async function loadSpanishPhase(phase: 1 | 2 | 3 | 4 | 5 | 6): Promise<SpanishDayUnit[]> {
  const cached = spanishPhaseCache.get(phase);
  if (cached) return cached;

  let units: SpanishDayUnit[];
  switch (phase) {
    case 1:
      units = (await import('../data/courses/spanish/phase-1.ts')).phase1Days;
      break;
    case 2:
      units = (await import('../data/courses/spanish/phase-2.ts')).phase2Days;
      break;
    case 3:
      units = (await import('../data/courses/spanish/phase-3.ts')).phase3Days;
      break;
    case 4:
      units = (await import('../data/courses/spanish/phase-4.ts')).phase4Days;
      break;
    case 5:
      units = (await import('../data/courses/spanish/phase-5.ts')).phase5Days;
      break;
    case 6:
      units = (await import('../data/courses/spanish/phase-6.ts')).phase6Days;
      break;
  }

  spanishPhaseCache.set(phase, units);
  return units;
}

export async function loadAllSpanishPhases(): Promise<SpanishDayUnit[]> {
  const groups = await Promise.all(([1, 2, 3, 4, 5, 6] as const).map(loadSpanishPhase));
  return groups.flat().sort((a, b) => a.day - b.day);
}

export async function loadTrilingualPack(pack: 1 | 2 | 3): Promise<TrilingualSet[]> {
  const cached = trilingualPackCache.get(pack);
  if (cached) return cached;

  let sets: TrilingualSet[];
  switch (pack) {
    case 1:
      sets = (await import('../data/courses/trilingual/sets-1.ts')).trilingualSets1;
      break;
    case 2:
      sets = (await import('../data/courses/trilingual/sets-2.ts')).trilingualSets2;
      break;
    case 3:
      sets = (await import('../data/courses/trilingual/sets-3.ts')).trilingualSets3;
      break;
  }

  trilingualPackCache.set(pack, sets);
  return sets;
}

export async function loadAllTrilingualSets(): Promise<TrilingualSet[]> {
  const groups = await Promise.all(([1, 2, 3] as const).map(loadTrilingualPack));
  return groups.flat();
}

let frenchCache: Record<string, FrenchRealization> | null = null;
let scenarioCache: EverydayScenario[] | null = null;

export async function loadFrenchParallels(): Promise<Record<string, FrenchRealization>> {
  if (frenchCache) return frenchCache;
  frenchCache = (await import('../data/courses/french/everyday-fr.ts')).frenchBySetId;
  return frenchCache;
}

export async function loadEverydayScenarios(): Promise<EverydayScenario[]> {
  if (scenarioCache) return scenarioCache;
  scenarioCache = (await import('../data/courses/everyday-scenarios.ts')).everydayScenarios;
  return scenarioCache;
}
