import type { ThemeMode } from '../engine/types';

export interface LevelProgress {
  completed: boolean;
  stars: number; // 1..3
  bestShots: number;
}

export interface PersistedState {
  theme: ThemeMode;
  soundEnabled: boolean;
  previewEnabled: boolean;
  currentLevelId: number;
  progress: Record<number, LevelProgress>;
}

const STORAGE_KEY = 'math-trajectory-v1';

const DEFAULT_STATE: PersistedState = {
  theme: 'chalkboard',
  soundEnabled: true,
  previewEnabled: true,
  currentLevelId: 1,
  progress: {},
};

export function loadPersistedState(): PersistedState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      theme: parsed.theme === 'paper' ? 'paper' : 'chalkboard',
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      previewEnabled: typeof parsed.previewEnabled === 'boolean' ? parsed.previewEnabled : true,
      currentLevelId: typeof parsed.currentLevelId === 'number' ? parsed.currentLevelId : 1,
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function savePersistedState(state: PersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/storage errors
  }
}
