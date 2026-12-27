import { createLevelRuntimeState } from './levels.js';
import { simulateLight } from './physics.js';
import { ANGLE_STEP, snapAngle } from './raycast.js';
import { calculateLevelScore } from './scoring.js';

export class GameEngine {
  constructor({ renderer, audio, getSettings, onStateChange, onLevelSolved }) {
    this.renderer = renderer;
    this.audio = audio;
    this.getSettings = getSettings;
    this.onStateChange = onStateChange;
    this.onLevelSolved = onLevelSolved;

    this.levelState = null;
    this.simResult = null;
    this.selectedId = null;
    this.hoverId = null;

    this.moves = 0;
    this.timeRemaining = 0;
    this.timeElapsed = 0;
    this.paused = false;
    this.status = 'idle'; // 'idle' | 'playing' | 'celebrating' | 'complete' | 'timeout'

    this.sparks = [];
    this.victoryGlow = 0;
    this.celebrationTimer = 0;
    this.alertBanner = null;
    this.alertTimer = 0;

    this._rafId = null;
    this._lastTimestamp = 0;
    this._elapsedAnimSec = 0;
    this._prevLitBraziers = new Set();
    this._prevActiveReceivers = new Set();
    this._prevBlockedCount = 0;
  }

  startLevel(levelId) {
    this.levelState = createLevelRuntimeState(levelId);
    this.moves = 0;
    this.timeLimit = this.levelState.timeLimit;
    this.timeRemaining = this.levelState.timeLimit;
    this.timeElapsed = 0;
    this.paused = false;
    this.status = 'playing';
    this.victoryGlow = 0;
    this.celebrationTimer = 0;
    this.sparks = [];
    this.alertBanner = null;
    this.alertTimer = 0;

    const interactives = this.getInteractiveObjects();
    this.selectedId = interactives[0]?.id ?? null;
    this.hoverId = null;

    this._prevLitBraziers = new Set();
    this._prevActiveReceivers = new Set();
    this._prevBlockedCount = 0;

    this._recomputeSimulation(true);
    this._startLoop();
    this.onStateChange();
  }

  resetLevel() {
    if (!this.levelState) return;
    this.audio.playUiClick();
    this.startLevel(this.levelState.id);
  }

  setPaused(paused) {
    if (this.status !== 'playing') return;
    this.paused = Boolean(paused);
    this.onStateChange();
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this.status = 'idle';
  }

  getInteractiveObjects() {
    if (!this.levelState) return [];
    return [...this.levelState.mirrors, ...this.levelState.prisms].filter((o) => !o.fixed);
  }

  getSelectedObject() {
    return this.getInteractiveObjects().find((o) => o.id === this.selectedId) ?? null;
  }

  selectObject(id) {
    if (this.status !== 'playing' || this.paused) return;
    if (this.selectedId === id) return;
    const obj = this.getInteractiveObjects().find((o) => o.id === id);
    if (!obj) return;
    this.selectedId = id;
    this.audio.playSelect();
    this.onStateChange();
  }

  cycleSelection(step = 1) {
    const objs = this.getInteractiveObjects();
    if (objs.length === 0) return;
    const idx = objs.findIndex((o) => o.id === this.selectedId);
    const nextIdx = ((idx < 0 ? 0 : idx) + step + objs.length) % objs.length;
    this.selectObject(objs[nextIdx].id);
  }

  rotateDelta(id, deltaDeg) {
    const targetId = id ?? this.selectedId;
    const obj = this.getInteractiveObjects().find((o) => o.id === targetId);
    if (!obj || this.status !== 'playing' || this.paused) return;
    this.rotateTo(obj.id, snapAngle(obj.angle + deltaDeg, ANGLE_STEP));
  }

  rotateTo(id, nextAngleDeg) {
    if (this.status !== 'playing' || this.paused) return;
    const obj = this.getInteractiveObjects().find((o) => o.id === id);
    if (!obj) return;

    const snapped = snapAngle(nextAngleDeg, ANGLE_STEP);
    if (Math.abs(snapped - obj.angle) < 1e-4) return;

    obj.angle = snapped;
    this.moves += 1;
    this.audio.playRotate();
    this._emitSparks(obj.x, obj.y, 7, 'rgba(255, 253, 150, ALPHA)');
    this._recomputeSimulation(false);
    this.onStateChange();
  }

  _recomputeSimulation(isInitial) {
    this.simResult = simulateLight(this.levelState);

    if (!isInitial) {
      // Newly lit braziers
      for (const [id, bState] of this.simResult.brazierStates.entries()) {
        if (bState.active && !this._prevLitBraziers.has(id)) {
          const brazier = this.levelState.braziers.find((b) => b.id === id);
          if (brazier) {
            this._emitSparks(brazier.x, brazier.y, 18, 'rgba(255, 209, 102, ALPHA)');
          }
          this.audio.playBrazierIgnite();
        }
      }

      // Newly activated focus receivers
      for (const [id, rState] of this.simResult.receiverStates.entries()) {
        if (rState.active && !this._prevActiveReceivers.has(id)) {
          const rec = this.levelState.focusReceivers.find((f) => f.id === id);
          if (rec) {
            this._emitSparks(rec.x, rec.y, 22, 'rgba(255, 254, 214, ALPHA)');
          }
          this.audio.playFocusActivate();
        }
      }

      // Obsidian block feedback
      const blockedNow = this.simResult.obsidianBlockedEvents.length;
      if (blockedNow > this._prevBlockedCount) {
        const evt = this.simResult.obsidianBlockedEvents[0];
        if (evt) {
          this._emitSparks(evt.point.x, evt.point.y, 12, 'rgba(158, 123, 255, ALPHA)');
        }
        this.audio.playError();
        this.alertBanner = 'Unfocused light shatters on Obsidian! Converge rays in a Solar Condenser first.';
        this.alertTimer = 3.5;
      }

      // Insufficient or unfocused brazier alert
      for (const bState of this.simResult.brazierStates.values()) {
        if (!bState.active && bState.status === 'needs_focused') {
          this.alertBanner = 'This Sanctum Brazier requires a Focused Beam from a Solar Condenser.';
          this.alertTimer = 3.0;
          break;
        }
        if (!bState.active && bState.status === 'insufficient') {
          this.alertBanner = `Brazier receiving ${Math.round(bState.receivedIntensity * 100)}% light (requires ${Math.round(bState.requiredIntensity * 100)}%).`;
          this.alertTimer = 2.8;
          break;
        }
      }
    }

    this._prevLitBraziers = new Set(
      [...this.simResult.brazierStates.entries()].filter(([, s]) => s.active).map(([id]) => id)
    );
    this._prevActiveReceivers = new Set(
      [...this.simResult.receiverStates.entries()].filter(([, s]) => s.active).map(([id]) => id)
    );
    this._prevBlockedCount = this.simResult.obsidianBlockedEvents.length;

    if (this.simResult.levelComplete && this.status === 'playing') {
      this._triggerCelebration();
    }
  }

  _triggerCelebration() {
    const settings = this.getSettings();
    this.status = 'celebrating';
    this.celebrationTimer = settings.reducedMotion ? 0.25 : 1.35;
    this.audio.playVictory();
    if (this.levelState.sunDial) {
      this._emitSparks(this.levelState.sunDial.x, this.levelState.sunDial.y, 34, 'rgba(255, 253, 150, ALPHA)');
    }
    this.onStateChange();
  }

  _finalizeLevelVictory() {
    this.status = 'complete';
    const settings = this.getSettings();
    const scoreBreakdown = calculateLevelScore({
      levelNumber: this.levelState.id,
      moves: this.moves,
      parMoves: this.levelState.parMoves,
      timeRemaining: this.timeRemaining,
      timeLimit: this.levelState.timeLimit,
      zenMode: settings.zenMode
    });
    this.onLevelSolved({
      levelId: this.levelState.id,
      moves: this.moves,
      timeRemaining: this.timeRemaining,
      timeElapsed: Math.round(this.timeElapsed),
      zenMode: settings.zenMode,
      ...scoreBreakdown
    });
  }

  _emitSparks(x, y, count, color) {
    const settings = this.getSettings();
    if (settings.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 40 + Math.random() * 115;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        size: 2 + Math.random() * 2.5,
        color
      });
    }
  }

  _startLoop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
    }
    this._lastTimestamp = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTimestamp) / 1000));
      this._lastTimestamp = now;
      this._update(dt);
      this._render();
      if (this.status !== 'idle') {
        this._rafId = requestAnimationFrame(tick);
      }
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _update(dt) {
    const settings = this.getSettings();
    this._elapsedAnimSec += dt;

    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        this.alertBanner = null;
        this.onStateChange();
      }
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96;
      s.vy *= 0.96;
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }

    if (this.status === 'playing' && !this.paused) {
      this.timeElapsed += dt;
      if (!settings.zenMode) {
        const prevSec = Math.ceil(this.timeRemaining);
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        const curSec = Math.ceil(this.timeRemaining);
        if (curSec !== prevSec) {
          this.onStateChange();
        }
        if (this.timeRemaining <= 0) {
          this.status = 'timeout';
          this.audio.playError();
          this.onStateChange();
        }
      }
    } else if (this.status === 'celebrating') {
      this.victoryGlow = Math.min(1, this.victoryGlow + dt * 1.1);
      this.celebrationTimer -= dt;
      if (this.celebrationTimer <= 0) {
        this._finalizeLevelVictory();
      }
    }
  }

  _render() {
    if (!this.renderer || !this.levelState || !this.simResult) return;
    const settings = this.getSettings();
    this.renderer.render({
      levelState: this.levelState,
      simResult: this.simResult,
      selectedId: this.selectedId,
      hoverId: this.hoverId,
      sparks: this.sparks,
      timeSec: this._elapsedAnimSec,
      victoryGlow: this.victoryGlow,
      reducedMotion: settings.reducedMotion
    });
  }
}
