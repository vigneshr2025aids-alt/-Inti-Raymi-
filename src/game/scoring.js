/**
 * Deterministic scoring and star rating calculation.
 */
export function calculateLevelScore({
  levelNumber,
  moves,
  parMoves,
  timeRemaining,
  timeLimit,
  zenMode
}) {
  const basePoints = 1000 + (levelNumber - 1) * 250;
  const extraMoves = Math.max(0, moves - parMoves);
  const moveBonus = Math.max(100, 750 - extraMoves * 75);

  const timeBonus = zenMode
    ? 300
    : Math.max(0, Math.round((Math.max(0, timeRemaining) / Math.max(1, timeLimit)) * 650));

  const totalScore = basePoints + moveBonus + timeBonus;

  let stars = 1;
  if (zenMode) {
    if (extraMoves <= 2) stars = 3;
    else if (extraMoves <= 6) stars = 2;
  } else {
    const timeRatio = timeRemaining / Math.max(1, timeLimit);
    if (extraMoves <= 2 && timeRatio >= 0.3) {
      stars = 3;
    } else if (extraMoves <= 6 && timeRatio >= 0.12) {
      stars = 2;
    }
  }

  return {
    basePoints,
    moveBonus,
    timeBonus,
    totalScore,
    stars
  };
}

export function formatTime(totalSeconds) {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
