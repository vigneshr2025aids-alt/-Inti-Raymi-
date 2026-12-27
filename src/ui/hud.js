import { calculateLevelScore, formatTime } from '../game/scoring.js';

export function mountGameplayScreen(root, {
  level,
  soundEnabled,
  onRotateDelta,
  onCycleSelection,
  onReset,
  onPause,
  onToggleSound
}) {
  root.innerHTML = `
    <div class="gameplay-screen">
      <header class="hud-bar" aria-label="Level status">
        <div class="hud-group">
          <div class="hud-level-pill">
            <span>Chamber ${level.roman}</span>
            <span style="color:var(--text-secondary);font-weight:500;">· ${level.title}</span>
          </div>
        </div>

        <div class="hud-group">
          <div class="hud-stat">
            <span class="hud-stat-label">Solstice</span>
            <span id="hud-timer" class="hud-stat-value tabular-nums">--:--</span>
          </div>
          <div class="hud-stat">
            <span class="hud-stat-label">Score</span>
            <span id="hud-score" class="hud-stat-value tabular-nums">0</span>
          </div>
          <div class="hud-stat">
            <span class="hud-stat-label">Moves</span>
            <span id="hud-moves" class="hud-stat-value tabular-nums">0 / ${level.parMoves}</span>
          </div>
          <div class="hud-stat">
            <span class="hud-stat-label">Targets</span>
            <span id="hud-targets" class="hud-stat-value tabular-nums">0 / 1</span>
          </div>
        </div>

        <div class="hud-group">
          <button type="button" class="btn btn-icon btn-sm" id="btn-sound" aria-label="Toggle sound">
            ${soundEnabled ? '🔊 Sound' : '🔇 Muted'}
          </button>
          <button type="button" class="btn btn-icon btn-sm" id="btn-reset" title="Reset puzzle (R)">
            ↺ Reset
          </button>
          <button type="button" class="btn btn-icon btn-sm" id="btn-pause" title="Pause game (Esc)">
            ⏸ Pause
          </button>
        </div>
      </header>

      <div class="stage-wrap">
        <canvas id="game-canvas" class="game-canvas" aria-label="Optical puzzle board"></canvas>
        <div id="stage-banner" class="stage-banner">${level.hint}</div>
      </div>

      <footer class="controls-bar" aria-label="Rotation controls">
        <div class="selected-readout">
          <span id="selected-badge" class="selected-badge">None Selected</span>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-next-obj" title="Switch mirror or prism (Tab)">
            Next Piece (Tab)
          </button>
        </div>

        <div class="rotate-buttons">
          <button type="button" class="btn btn-sm" id="btn-rot-m45" aria-label="Rotate 45 degrees counter-clockwise">-45°</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-rot-m15" aria-label="Rotate 15 degrees counter-clockwise">⟲ -15° (Q)</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-rot-p15" aria-label="Rotate 15 degrees clockwise">+15° (E) ⟳</button>
          <button type="button" class="btn btn-sm" id="btn-rot-p45" aria-label="Rotate 45 degrees clockwise">+45°</button>
        </div>

        <div class="keyboard-hints">
          Click/Drag or Q/E: Rotate · R: Reset · Esc: Pause
        </div>
      </footer>
    </div>
  `;

  const refs = {
    canvas: root.querySelector('#game-canvas'),
    timer: root.querySelector('#hud-timer'),
    score: root.querySelector('#hud-score'),
    moves: root.querySelector('#hud-moves'),
    targets: root.querySelector('#hud-targets'),
    banner: root.querySelector('#stage-banner'),
    selectedBadge: root.querySelector('#selected-badge'),
    btnSound: root.querySelector('#btn-sound'),
    btnReset: root.querySelector('#btn-reset'),
    btnPause: root.querySelector('#btn-pause'),
    btnNext: root.querySelector('#btn-next-obj'),
    btnM45: root.querySelector('#btn-rot-m45'),
    btnM15: root.querySelector('#btn-rot-m15'),
    btnP15: root.querySelector('#btn-rot-p15'),
    btnP45: root.querySelector('#btn-rot-p45')
  };

  refs.btnM45.addEventListener('click', () => onRotateDelta(-45));
  refs.btnM15.addEventListener('click', () => onRotateDelta(-15));
  refs.btnP15.addEventListener('click', () => onRotateDelta(15));
  refs.btnP45.addEventListener('click', () => onRotateDelta(45));
  refs.btnNext.addEventListener('click', onCycleSelection);
  refs.btnReset.addEventListener('click', onReset);
  refs.btnPause.addEventListener('click', onPause);
  refs.btnSound.addEventListener('click', onToggleSound);

  return refs;
}

export function updateGameplayHud(refs, { engine, settings }) {
  if (!refs || !engine?.levelState) return;
  const lvl = engine.levelState;
  const sim = engine.simResult;

  if (settings.zenMode) {
    refs.timer.textContent = '∞ Zen';
    refs.timer.classList.remove('is-low-time');
  } else {
    refs.timer.textContent = formatTime(engine.timeRemaining);
    refs.timer.classList.toggle('is-low-time', engine.timeRemaining <= 15);
  }

  const projected = calculateLevelScore({
    levelNumber: lvl.id,
    moves: engine.moves,
    parMoves: lvl.parMoves,
    timeRemaining: engine.timeRemaining,
    timeLimit: lvl.timeLimit,
    zenMode: settings.zenMode
  });
  refs.score.textContent = projected.totalScore.toLocaleString();
  refs.moves.textContent = `${engine.moves} / Par ${lvl.parMoves}`;

  if (sim) {
    const totalTargets =
      sim.brazierStates.size +
      sim.receiverStates.size +
      (lvl.sunDial?.asTarget ? 1 : 0);
    const activeTargets =
      [...sim.brazierStates.values()].filter((b) => b.active).length +
      [...sim.receiverStates.values()].filter((r) => r.active).length +
      (lvl.sunDial?.asTarget && sim.sunDialState.active ? 1 : 0);
    refs.targets.textContent = `${activeTargets} / ${totalTargets}`;
  }

  const selected = engine.getSelectedObject();
  refs.selectedBadge.textContent = selected
    ? `${selected.name ?? selected.id} · ${Math.round(selected.angle)}°`
    : 'Select a Mirror or Prism';

  refs.btnSound.textContent = settings.soundEnabled ? '🔊 Sound' : '🔇 Muted';

  if (engine.alertBanner) {
    refs.banner.textContent = engine.alertBanner;
    refs.banner.classList.add('is-alert');
  } else {
    refs.banner.textContent = lvl.hint;
    refs.banner.classList.remove('is-alert');
  }
}
