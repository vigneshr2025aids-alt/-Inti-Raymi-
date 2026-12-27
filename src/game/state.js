const STORAGE_KEY = 'inti_raymi_save_v1';

export const DEFAULT_SETTINGS = {
  soundEnabled: true,
  musicEnabled: true,
  zenMode: false,
  reducedMotion: false
};

export function detectSystemReducedMotion() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export function createInitialProgress(totalLevels = 5) {
  const levels = {};
  for (let i = 1; i <= totalLevels; i += 1) {
    levels[i] = {
      unlocked: i === 1,
      completed: false,
      bestScore: 0,
      bestStars: 0,
      bestMoves: null,
      bestTimeElapsed: null
    };
  }
  return {
    levels,
    settings: {
      ...DEFAULT_SETTINGS,
      reducedMotion: detectSystemReducedMotion()
    }
  };
}

export function loadProgress(storage = typeof localStorage !== 'undefined' ? localStorage : null, totalLevels = 5) {
  const fallback = createInitialProgress(totalLevels);
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);

    const levels = { ...fallback.levels };
    if (parsed.levels && typeof parsed.levels === 'object') {
      for (let i = 1; i <= totalLevels; i += 1) {
        const entry = parsed.levels[i] ?? parsed.levels[String(i)];
        if (entry && typeof entry === 'object') {
          levels[i] = {
            unlocked: i === 1 ? true : Boolean(entry.unlocked),
            completed: Boolean(entry.completed),
            bestScore: Number.isFinite(entry.bestScore) ? entry.bestScore : 0,
            bestStars: Number.isFinite(entry.bestStars) ? entry.bestStars : 0,
            bestMoves: Number.isFinite(entry.bestMoves) ? entry.bestMoves : null,
            bestTimeElapsed: Number.isFinite(entry.bestTimeElapsed) ? entry.bestTimeElapsed : null
          };
        }
      }
    }

    const settings = {
      ...fallback.settings,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {})
    };

    return { levels, settings };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function recordLevelCompletion(progress, levelId, { score, stars, moves, timeElapsed }, totalLevels = 5) {
  const current = progress.levels[levelId] ?? {
    unlocked: true,
    completed: false,
    bestScore: 0,
    bestStars: 0,
    bestMoves: null,
    bestTimeElapsed: null
  };

  const updatedLevel = {
    unlocked: true,
    completed: true,
    bestScore: Math.max(current.bestScore, score),
    bestStars: Math.max(current.bestStars, stars),
    bestMoves: current.bestMoves === null ? moves : Math.min(current.bestMoves, moves),
    bestTimeElapsed:
      current.bestTimeElapsed === null ? timeElapsed : Math.min(current.bestTimeElapsed, timeElapsed)
  };

  const nextLevels = {
    ...progress.levels,
    [levelId]: updatedLevel
  };

  if (levelId < totalLevels) {
    const next = nextLevels[levelId + 1] ?? {
      unlocked: false,
      completed: false,
      bestScore: 0,
      bestStars: 0,
      bestMoves: null,
      bestTimeElapsed: null
    };
    nextLevels[levelId + 1] = {
      ...next,
      unlocked: true
    };
  }

  return {
    ...progress,
    levels: nextLevels
  };
}

export function computeCampaignSummary(progress, totalLevels = 5) {
  let totalScore = 0;
  let totalTimeElapsed = 0;
  let completedCount = 0;
  let totalStars = 0;

  for (let i = 1; i <= totalLevels; i += 1) {
    const entry = progress.levels[i];
    if (!entry) continue;
    totalScore += entry.bestScore ?? 0;
    totalStars += entry.bestStars ?? 0;
    if (entry.completed) {
      completedCount += 1;
      totalTimeElapsed += entry.bestTimeElapsed ?? 0;
    }
  }

  return {
    totalScore,
    totalTimeElapsed,
    completedCount,
    totalStars,
    allCompleted: completedCount === totalLevels
  };
}

export function getNextPlayableLevelId(progress, totalLevels = 5) {
  for (let i = 1; i <= totalLevels; i += 1) {
    const entry = progress.levels[i];
    if (entry?.unlocked && !entry?.completed) {
      return i;
    }
  }
  return 1;
}
