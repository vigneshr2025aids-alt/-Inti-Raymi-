import { LEVELS } from '../game/levels.js';
import { formatTime } from '../game/scoring.js';
import { computeCampaignSummary } from '../game/state.js';

export function showOverlayModal(host, html, onBind) {
  let backdrop = host.querySelector('.overlay-backdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.className = 'overlay-backdrop anim-fade-in';
    host.appendChild(backdrop);
  }
  backdrop.innerHTML = `<div class="overlay-modal" role="dialog" aria-modal="true">${html}</div>`;
  onBind(backdrop);
  return backdrop;
}

export function clearOverlayModal(host) {
  host.querySelector('.overlay-backdrop')?.remove();
}

export function showPauseOverlay(host, {
  level,
  settings,
  onResume,
  onRestart,
  onToggleZen,
  onToggleSound,
  onLevelSelect,
  onMainMenu
}) {
  return showOverlayModal(
    host,
    `
      <span class="level-badge" style="margin:0 auto;">Chamber ${level.roman} Paused</span>
      <h2>Rest Beneath the Sun</h2>
      <p>Adjust your rhythm or return to the sanctuary board when ready.</p>
      <div class="overlay-actions">
        <button type="button" class="btn btn-primary" data-modal="resume">Resume (Esc)</button>
        <button type="button" class="btn" data-modal="restart">Restart Chamber (R)</button>
        <button type="button" class="btn" data-modal="sound">Sound: ${settings.soundEnabled ? 'On' : 'Off'}</button>
        <button type="button" class="btn" data-modal="zen">Zen Mode: ${settings.zenMode ? 'On' : 'Off'}</button>
        <button type="button" class="btn btn-ghost" data-modal="levels">Level Selection</button>
        <button type="button" class="btn btn-ghost" data-modal="menu">Main Menu</button>
      </div>
    `,
    (el) => {
      el.querySelector('[data-modal="resume"]')?.addEventListener('click', onResume);
      el.querySelector('[data-modal="restart"]')?.addEventListener('click', onRestart);
      el.querySelector('[data-modal="sound"]')?.addEventListener('click', onToggleSound);
      el.querySelector('[data-modal="zen"]')?.addEventListener('click', onToggleZen);
      el.querySelector('[data-modal="levels"]')?.addEventListener('click', onLevelSelect);
      el.querySelector('[data-modal="menu"]')?.addEventListener('click', onMainMenu);
    }
  );
}

export function showRetryOverlay(host, {
  level,
  onRetry,
  onRetryZen,
  onLevelSelect,
  onMainMenu
}) {
  return showOverlayModal(
    host,
    `
      <span class="level-badge" style="margin:0 auto;border-color:rgba(255,107,122,0.5);color:#FFD7DC;">Solstice Dusk</span>
      <h2>Dusk Has Fallen</h2>
      <p>The final ray faded before Chamber ${level.roman} (${level.title}) could ignite. Realign the sanctuary or switch to Relaxed Zen Mode.</p>
      <div class="overlay-actions">
        <button type="button" class="btn btn-primary" data-modal="retry">Retry Chamber</button>
        <button type="button" class="btn" data-modal="zen-retry">Enable Zen Mode &amp; Retry</button>
        <button type="button" class="btn btn-ghost" data-modal="levels">Level Selection</button>
        <button type="button" class="btn btn-ghost" data-modal="menu">Main Menu</button>
      </div>
    `,
    (el) => {
      el.querySelector('[data-modal="retry"]')?.addEventListener('click', onRetry);
      el.querySelector('[data-modal="zen-retry"]')?.addEventListener('click', onRetryZen);
      el.querySelector('[data-modal="levels"]')?.addEventListener('click', onLevelSelect);
      el.querySelector('[data-modal="menu"]')?.addEventListener('click', onMainMenu);
    }
  );
}

export function showCompletionOverlay(host, {
  level,
  result,
  hasNextLevel,
  onNext,
  onReplay,
  onLevelSelect
}) {
  const starsHtml = [1, 2, 3]
    .map(
      (i) =>
        `<span class="anim-star-pop" style="animation-delay:${i * 110}ms;font-size:2rem;color:${
          i <= result.stars ? 'var(--gold-accent)' : 'rgba(220,212,245,0.2)'
        }">★</span>`
    )
    .join('');

  return showOverlayModal(
    host,
    `
      <span class="level-badge" style="margin:0 auto;">Chamber ${level.roman} Restored</span>
      <h2>${level.title} Awakened!</h2>
      <div style="display:flex;justify-content:center;gap:10px;" aria-label="${result.stars} out of 3 stars">
        ${starsHtml}
      </div>
      <div class="summary-stats-grid tabular-nums">
        <div class="summary-stat-box">
          <span class="label">Score</span>
          <span class="value">${result.totalScore.toLocaleString()}</span>
        </div>
        <div class="summary-stat-box">
          <span class="label">Moves (Par ${level.parMoves})</span>
          <span class="value">${result.moves}</span>
        </div>
        <div class="summary-stat-box">
          <span class="label">${result.zenMode ? 'Time Spent' : 'Time Left'}</span>
          <span class="value">${result.zenMode ? formatTime(result.timeElapsed) : formatTime(result.timeRemaining)}</span>
        </div>
      </div>
      <p style="font-size:0.86rem;color:var(--text-muted);">
        Base ${result.basePoints} + Move Bonus ${result.moveBonus} + Solstice Bonus ${result.timeBonus}
      </p>
      <div class="overlay-actions">
        <button type="button" class="btn btn-primary" data-modal="next">
          ${hasNextLevel ? 'Next Chamber (Space)' : 'Awaken the Sun (Space)'}
        </button>
        <button type="button" class="btn" data-modal="replay">Replay</button>
        <button type="button" class="btn btn-ghost" data-modal="levels">Level Select</button>
      </div>
    `,
    (el) => {
      el.querySelector('[data-modal="next"]')?.addEventListener('click', onNext);
      el.querySelector('[data-modal="replay"]')?.addEventListener('click', onReplay);
      el.querySelector('[data-modal="levels"]')?.addEventListener('click', onLevelSelect);
    }
  );
}

export function renderFinalVictoryScreen(root, { progress, onReplayAll, onLevelSelect, onMainMenu }) {
  const summary = computeCampaignSummary(progress, LEVELS.length);

  const chips = LEVELS.map((lvl) => {
    const p = progress.levels[lvl.id];
    return `
      <div class="victory-level-chip tabular-nums">
        <div style="color:var(--sunlight);font-weight:700;">Chamber ${lvl.roman}</div>
        <div style="color:var(--gold-accent);">${'★'.repeat(p?.bestStars ?? 0)}</div>
        <div style="color:var(--text-secondary);">${(p?.bestScore ?? 0).toLocaleString()}</div>
      </div>
    `;
  }).join('');

  root.innerHTML = `
    <section class="page-screen anim-fade-in">
      <div class="panel-card" style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:18px;border-color:var(--border-strong);box-shadow:var(--shadow-card), var(--shadow-sunlight);">
        <span class="menu-eyebrow">Inti Raymi · Solar Awakening Complete</span>

        <div class="anim-sun-pulse" style="width:140px;height:140px;" aria-hidden="true">
          <svg viewBox="0 0 160 160" width="100%" height="100%" fill="none">
            <circle cx="80" cy="80" r="74" fill="rgba(255,253,150,0.16)" stroke="#FFD166" stroke-width="2" />
            <g class="anim-spin-slow" style="transform-origin:80px 80px;">
              ${Array.from({ length: 16 }, (_, i) => {
                const a = (i * 22.5 * Math.PI) / 180;
                return `<line x1="${(80 + Math.cos(a) * 46).toFixed(1)}" y1="${(80 + Math.sin(a) * 46).toFixed(1)}" x2="${(80 + Math.cos(a) * 68).toFixed(1)}" y2="${(80 + Math.sin(a) * 68).toFixed(1)}" stroke="#FFFD96" stroke-width="3" stroke-linecap="round" />`;
              }).join('')}
            </g>
            <circle cx="80" cy="80" r="36" fill="#FFFD96" stroke="#D4AF37" stroke-width="4" />
            <circle cx="80" cy="80" r="20" fill="#FFFED6" />
          </svg>
        </div>

        <h1 class="display-title gold-gradient-text" style="margin:0;font-size:clamp(1.8rem,3.6vw,2.75rem);">
          The Sun Returns to the Sanctuary
        </h1>
        <p style="max-width:58ch;margin:0;color:var(--text-secondary);">
          All five sacred chambers blaze once more with Inti’s golden light. The Sun Dial turns in harmony with the solstice sky, and the festival of Inti Raymi begins anew!
        </p>

        <div class="summary-stats-grid tabular-nums" style="width:min(640px,100%);">
          <div class="summary-stat-box">
            <span class="label">Total Campaign Score</span>
            <span class="value" style="color:var(--sunlight);">${summary.totalScore.toLocaleString()}</span>
          </div>
          <div class="summary-stat-box">
            <span class="label">Total Best Time</span>
            <span class="value">${formatTime(summary.totalTimeElapsed)}</span>
          </div>
          <div class="summary-stat-box">
            <span class="label">Solar Stars</span>
            <span class="value" style="color:var(--gold-accent);">${summary.totalStars} / ${LEVELS.length * 3}</span>
          </div>
        </div>

        <div class="victory-levels-strip" style="width:min(700px,100%);">
          ${chips}
        </div>

        <div class="overlay-actions">
          <button type="button" class="btn btn-primary" data-victory="replay">Replay From Chamber I</button>
          <button type="button" class="btn" data-victory="levels">Level Selection</button>
          <button type="button" class="btn btn-ghost" data-victory="menu">Main Menu</button>
        </div>
      </div>
    </section>
  `;

  root.querySelector('[data-victory="replay"]')?.addEventListener('click', onReplayAll);
  root.querySelector('[data-victory="levels"]')?.addEventListener('click', onLevelSelect);
  root.querySelector('[data-victory="menu"]')?.addEventListener('click', onMainMenu);
}
