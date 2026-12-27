import { LEVELS } from '../game/levels.js';
import { computeCampaignSummary, getNextPlayableLevelId } from '../game/state.js';
import { formatTime } from '../game/scoring.js';

function renderAnimatedSunDialSvg(awakened = false) {
  return `
    <div class="menu-sundial-frame ${awakened ? 'anim-sun-pulse' : ''}" aria-hidden="true">
      <svg viewBox="0 0 220 220" width="100%" height="100%" fill="none">
        <defs>
          <radialGradient id="dialGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFFED6" stop-opacity="${awakened ? '0.95' : '0.75'}" />
            <stop offset="55%" stop-color="#FFFD96" stop-opacity="0.45" />
            <stop offset="100%" stop-color="#2E1A6B" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="110" cy="110" r="104" fill="url(#dialGlow)" />
        <g class="anim-spin-slow" style="transform-origin: 110px 110px;">
          <circle cx="110" cy="110" r="92" stroke="#FFD166" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="8 6" />
          ${Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            const x1 = (110 + Math.cos(a) * 76).toFixed(1);
            const y1 = (110 + Math.sin(a) * 76).toFixed(1);
            const x2 = (110 + Math.cos(a) * 90).toFixed(1);
            const y2 = (110 + Math.sin(a) * 90).toFixed(1);
            return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#FFFD96" stroke-width="${i % 3 === 0 ? 3 : 1.5}" stroke-linecap="round" />`;
          }).join('')}
        </g>
        <g class="anim-spin-reverse" style="transform-origin: 110px 110px;">
          <rect x="64" y="64" width="92" height="92" rx="6" stroke="#D4AF37" stroke-opacity="0.7" stroke-width="2" transform="rotate(45 110 110)" />
          <rect x="74" y="74" width="72" height="72" rx="4" stroke="#FFFD96" stroke-opacity="0.45" stroke-width="1.5" />
        </g>
        <circle cx="110" cy="110" r="32" fill="#2E1A6B" stroke="#FFD166" stroke-width="3" />
        <circle cx="110" cy="110" r="19" fill="#FFFD96" />
        <circle cx="110" cy="110" r="9" fill="#FFFED6" />
      </svg>
    </div>
  `;
}

function renderStars(stars, total = 3) {
  let html = '<span class="stars-row" aria-label="' + stars + ' out of ' + total + ' stars">';
  for (let i = 1; i <= total; i += 1) {
    html += `<span class="${i <= stars ? '' : 'star-empty'}">★</span>`;
  }
  html += '</span>';
  return html;
}

export function renderMainMenu(root, { progress, onAction }) {
  const summary = computeCampaignSummary(progress, LEVELS.length);
  const nextLevelId = getNextPlayableLevelId(progress, LEVELS.length);
  const soundOn = progress.settings.soundEnabled;
  const zenOn = progress.settings.zenMode;

  root.innerHTML = `
    <section class="page-screen anim-fade-in">
      <div class="panel-card menu-hero">
        <div class="menu-sundial-wrap">
          ${renderAnimatedSunDialSvg(summary.allCompleted)}
          <span class="level-badge">
            ${summary.completedCount}/${LEVELS.length} Chambers Restored
          </span>
        </div>

        <div class="menu-brand">
          <span class="menu-eyebrow">Festival of the Sun · Optical Puzzle</span>
          <h1 class="menu-title gold-gradient-text">INTI RAYMI<br />SUN-DIAL REFRACTION</h1>
          <p class="menu-subtitle">Restore the Light. Awaken the Sun.</p>
          <p class="menu-lore">
            Dusk descends upon the sacred Andean sanctuary. As Keeper of the Sun, align ancient
            mirrors and crystal prisms to guide Inti’s golden beam across five dormant chambers
            and rekindle the Sun Dial.
          </p>

          <div class="menu-actions" data-nav-group="menu">
            <button type="button" class="btn btn-primary btn-play-main" data-action="play" data-level="${nextLevelId}">
              ${summary.completedCount > 0 && !summary.allCompleted ? `Continue · Chamber ${nextLevelId}` : 'Play · Begin Journey'}
            </button>
            <button type="button" class="btn" data-action="levels">Level Selection</button>
            <button type="button" class="btn" data-action="howto">How to Play</button>
            <button type="button" class="btn" data-action="settings">Settings</button>
            <button type="button" class="btn" data-action="toggle-sound">
              Sound: ${soundOn ? 'On' : 'Off'}
            </button>
            <button type="button" class="btn btn-ghost" data-action="credits">Credits</button>
          </div>

          <div class="menu-footer-bar">
            <span>Mode: <strong>${zenOn ? 'Relaxed / Zen (No Timer)' : 'Solstice Clock (Timed)'}</strong></span>
            <span class="tabular-nums">Total Score: <strong>${summary.totalScore.toLocaleString()}</strong> · ★ ${summary.totalStars}/${LEVELS.length * 3}</span>
          </div>
        </div>
      </div>
    </section>
  `;

  root.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onAction(btn.dataset.action, btn.dataset.level ? Number(btn.dataset.level) : null);
    });
  });
}

export function renderLevelSelectScreen(root, { progress, onStartLevel, onBack, onOpenVictory }) {
  const summary = computeCampaignSummary(progress, LEVELS.length);

  const cardsHtml = LEVELS.map((lvl) => {
    const p = progress.levels[lvl.id] ?? { unlocked: lvl.id === 1, completed: false, bestScore: 0, bestStars: 0 };
    const statusLabel = p.completed ? 'Restored' : p.unlocked ? 'Unlocked' : 'Locked';

    return `
      <article class="level-card ${p.unlocked ? 'is-unlocked' : 'is-locked'}">
        <div class="level-card-top">
          <span class="level-badge">Chamber ${lvl.roman} · ${lvl.difficulty}</span>
          ${p.completed ? renderStars(p.bestStars) : `<span style="font-size:0.8rem;color:var(--text-muted)">${statusLabel}</span>`}
        </div>
        <h3 class="level-title">${lvl.id}. ${lvl.title}</h3>
        <p class="level-desc">${lvl.description}</p>
        <div class="level-meta tabular-nums">
          <span>Best: <strong>${p.bestScore > 0 ? p.bestScore.toLocaleString() : '—'}</strong></span>
          <span>${p.bestTimeElapsed !== null ? formatTime(p.bestTimeElapsed) : `Par ${lvl.parMoves}`}</span>
        </div>
        <button
          type="button"
          class="btn ${p.unlocked ? 'btn-primary' : 'btn-ghost'} btn-sm"
          ${p.unlocked ? `data-start-level="${lvl.id}"` : 'disabled'}
        >
          ${p.unlocked ? (p.completed ? 'Replay Chamber' : 'Enter Chamber') : 'Locked'}
        </button>
      </article>
    `;
  }).join('');

  root.innerHTML = `
    <section class="page-screen anim-fade-in">
      <div class="panel-card" style="display:flex;flex-direction:column;gap:20px;">
        <div class="screen-header">
          <div>
            <h2>Sanctuary Chambers</h2>
            <p style="margin:4px 0 0;color:var(--text-muted);font-size:0.9rem;">
              Restore each chamber to unlock the next and awaken the Solar Nexus.
            </p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            ${summary.allCompleted ? '<button type="button" class="btn btn-primary btn-sm" data-action="victory">Final Victory Summary</button>' : ''}
            <button type="button" class="btn btn-ghost" data-action="back">Back to Menu</button>
          </div>
        </div>

        <div class="levels-grid" data-nav-group="levels">
          ${cardsHtml}
        </div>
      </div>
    </section>
  `;

  root.querySelectorAll('[data-start-level]').forEach((btn) => {
    btn.addEventListener('click', () => onStartLevel(Number(btn.dataset.startLevel)));
  });
  root.querySelector('[data-action="back"]')?.addEventListener('click', onBack);
  root.querySelector('[data-action="victory"]')?.addEventListener('click', onOpenVictory);
}

export function renderHowToPlayScreen(root, { onBack }) {
  root.innerHTML = `
    <section class="page-screen anim-fade-in">
      <div class="panel-card" style="display:flex;flex-direction:column;gap:18px;">
        <div class="screen-header">
          <h2>How to Play · Keeper’s Codex</h2>
          <button type="button" class="btn btn-ghost" data-action="back">Back to Menu</button>
        </div>

        <div class="guide-grid">
          <div class="guide-item">
            <h3>Inti Emitter &amp; Sun Braziers</h3>
            <p>Inti emits a 100% golden sunlight beam. Route sufficient light into every Sun Brazier to ignite the chamber.</p>
          </div>
          <div class="guide-item">
            <h3>Mirror Gates (15° Snap)</h3>
            <p>Reflect beams strictly by the angle of incidence. Click/tap to select, then drag or use Q / E or the on-screen rotation dials.</p>
          </div>
          <div class="guide-item">
            <h3>Crystal Prisms</h3>
            <p>Split one incoming beam into two reduced-intensity branches (e.g. 100% → 50% + 50%). Rotate prisms just like mirrors.</p>
          </div>
          <div class="guide-item">
            <h3>Solar Condenser (Focus)</h3>
            <p>Unrelated beams do not combine in mid-air or on normal braziers. Physically converge multiple split beams at a Solar Condenser to unleash a blazing Focused Beam.</p>
          </div>
          <div class="guide-item">
            <h3>Shadow &amp; Obsidian</h3>
            <p>Basalt Shadow Pillars block all rays. Violet Obsidian Barriers block unfocused light and can only be pierced by a Focused Beam.</p>
          </div>
          <div class="guide-item">
            <h3>Controls &amp; Shortcuts</h3>
            <p><strong>Mouse / Touch:</strong> Tap to select, drag or tap rotation buttons.<br />
            <strong>Keyboard:</strong> Q / E rotate 15°, Tab switches object, R resets, Esc pauses, Space advances.</p>
          </div>
        </div>
      </div>
    </section>
  `;

  root.querySelector('[data-action="back"]')?.addEventListener('click', onBack);
}

export function renderCreditsScreen(root, { onBack }) {
  root.innerHTML = `
    <section class="page-screen anim-fade-in">
      <div class="panel-card" style="display:flex;flex-direction:column;gap:18px;">
        <div class="screen-header">
          <h2>Credits &amp; Cultural Inspiration</h2>
          <button type="button" class="btn btn-ghost" data-action="back">Back to Menu</button>
        </div>

        <div class="guide-grid">
          <div class="guide-item">
            <h3>Inti Raymi — Festival of the Sun</h3>
            <p>Inspired by the historic winter solstice celebration of Cusco honoring Inti, the Andean Sun God, and the sacred Inti Watana sundial stones.</p>
          </div>
          <div class="guide-item">
            <h3>Architecture &amp; Engine</h3>
            <p>Built with deterministic 2D ray-casting physics, 15° optical reflection/refraction, high-DPI Canvas rendering, and zero-dependency procedural Web Audio.</p>
          </div>
          <div class="guide-item">
            <h3>Visual System</h3>
            <p>Crafted in the Butter Yellow × Royal Iris palette with full keyboard navigation, touch accessibility, Zen Mode, and reduced-motion support.</p>
          </div>
        </div>
      </div>
    </section>
  `;

  root.querySelector('[data-action="back"]')?.addEventListener('click', onBack);
}
