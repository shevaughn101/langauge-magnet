import type { DrillMode, LanguageCode, LearnerProgress } from './types.ts';

const STORAGE_KEY = 'transfer-studio-progress-v1';

export function createDefaultProgress(): LearnerProgress {
  return {
    completedDays: [],
    practicedPrompts: {},
    completedTrilingualSets: [],
    drillCounts: {
      recognise: 0,
      build: 0,
      flip: 0,
      transfer: 0,
    },
    preferences: {
      showPinyin: true,
      showRomanization: true,
      speechRate: 0.92,
      activeLanguages: ['es', 'fr', 'zh', 'ko'],
      lastOpenedDay: 1,
    },
  };
}

export function loadProgress(): LearnerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<LearnerProgress>;
    const defaults = createDefaultProgress();
    return {
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
      practicedPrompts: parsed.practicedPrompts && typeof parsed.practicedPrompts === 'object' ? parsed.practicedPrompts : {},
      completedTrilingualSets: Array.isArray(parsed.completedTrilingualSets) ? parsed.completedTrilingualSets : [],
      drillCounts: {
        ...defaults.drillCounts,
        ...(parsed.drillCounts ?? {}),
      },
      preferences: {
        ...defaults.preferences,
        ...(parsed.preferences ?? {}),
        activeLanguages:
          Array.isArray(parsed.preferences?.activeLanguages) && parsed.preferences.activeLanguages.length > 0
            ? (parsed.preferences.activeLanguages as LanguageCode[])
            : defaults.preferences.activeLanguages,
      },
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: LearnerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

export function toggleDayComplete(progress: LearnerProgress, day: number): LearnerProgress {
  const exists = progress.completedDays.includes(day);
  const completedDays = exists
    ? progress.completedDays.filter((d) => d !== day)
    : [...progress.completedDays, day].sort((a, b) => a - b);
  return { ...progress, completedDays };
}

export function recordPromptPractice(progress: LearnerProgress, promptId: string, mode: DrillMode): LearnerProgress {
  return {
    ...progress,
    practicedPrompts: {
      ...progress.practicedPrompts,
      [promptId]: (progress.practicedPrompts[promptId] ?? 0) + 1,
    },
    drillCounts: {
      ...progress.drillCounts,
      [mode]: (progress.drillCounts[mode] ?? 0) + 1,
    },
  };
}

export function toggleTrilingualSetComplete(progress: LearnerProgress, setId: string): LearnerProgress {
  const exists = progress.completedTrilingualSets.includes(setId);
  const completedTrilingualSets = exists
    ? progress.completedTrilingualSets.filter((id) => id !== setId)
    : [...progress.completedTrilingualSets, setId];
  return { ...progress, completedTrilingualSets };
}

export function resetProgress(): LearnerProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}
