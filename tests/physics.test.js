import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateLight } from '../src/game/physics.js';
import { snapAngle, normalizeAngle } from '../src/game/raycast.js';
import { calculateLevelScore } from '../src/game/scoring.js';
import {
  createInitialProgress,
  loadProgress,
  saveProgress,
  recordLevelCompletion,
  computeCampaignSummary
} from '../src/game/state.js';

test('Angle snapping enforces 15-degree increments', () => {
  assert.equal(snapAngle(7), 0);
  assert.equal(snapAngle(8), 15);
  assert.equal(snapAngle(-15), 345);
  assert.equal(snapAngle(360), 0);
  assert.equal(normalizeAngle(-90), 270);
});

test('Mirror reflects ray strictly according to angle of incidence', () => {
  const state = {
    emitters: [{ id: 'e1', x: 100, y: 300, angle: 0, intensity: 1.0, radius: 20 }],
    mirrors: [{ id: 'm1', x: 400, y: 300, angle: 45, length: 90 }],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [],
    obsidianBarriers: [],
    braziers: [{ id: 'b1', x: 400, y: 500, radius: 25, requiredIntensity: 1.0 }]
  };

  const result = simulateLight(state);
  assert.equal(result.brazierStates.get('b1').active, true);
  assert.equal(result.segments.length, 2);
});

test('Prism splits incoming ray into two reduced-intensity branches', () => {
  const state = {
    emitters: [{ id: 'e1', x: 100, y: 360, angle: 0, intensity: 1.0, radius: 20 }],
    mirrors: [],
    prisms: [
      {
        id: 'pr1',
        x: 300,
        y: 360,
        angle: 0,
        radius: 26,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5]
      }
    ],
    focusReceivers: [],
    shadowPillars: [],
    obsidianBarriers: [],
    braziers: []
  };

  const result = simulateLight(state);
  assert.equal(result.segments.length, 3);
  const splitSegments = result.segments.slice(1);
  assert.equal(splitSegments[0].intensity, 0.5);
  assert.equal(splitSegments[1].intensity, 0.5);
});

test('Unrelated split rays do NOT magically combine on a normal Sun Brazier', () => {
  // Two 0.5 rays physically hit the same 1.0 brazier; it must NOT activate!
  const state = {
    emitters: [
      { id: 'e1', x: 200, y: 360, angle: 0, intensity: 0.5, radius: 20 },
      { id: 'e2', x: 600, y: 160, angle: 90, intensity: 0.5, radius: 20 }
    ],
    mirrors: [],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [],
    obsidianBarriers: [],
    braziers: [{ id: 'b1', x: 600, y: 360, radius: 28, requiredIntensity: 1.0 }]
  };

  const result = simulateLight(state);
  const bState = result.brazierStates.get('b1');
  assert.equal(bState.active, false);
  assert.equal(bState.status, 'insufficient');
  assert.equal(bState.hitCount, 2);
});

test('Focus receiver combines converging rays and pierces Obsidian Barrier', () => {
  const baseState = {
    emitters: [
      { id: 'e1', x: 200, y: 360, angle: 0, intensity: 0.5, radius: 20 },
      { id: 'e2', x: 500, y: 160, angle: 90, intensity: 0.5, radius: 20 }
    ],
    mirrors: [],
    prisms: [],
    focusReceivers: [
      {
        id: 'f1',
        x: 500,
        y: 360,
        radius: 28,
        requiredIntensity: 1.0,
        minSources: 2,
        outputAngle: 0,
        emitsBeam: true
      }
    ],
    shadowPillars: [],
    obsidianBarriers: [{ id: 'obs1', x: 680, y: 360, width: 24, height: 140, angle: 0 }],
    braziers: [
      { id: 'b1', x: 860, y: 360, radius: 28, requiredIntensity: 1.0, requiresFocused: true }
    ]
  };

  const result = simulateLight(baseState);
  assert.equal(result.receiverStates.get('f1').active, true);
  assert.equal(result.obsidianPiercedEvents.length, 1);
  assert.equal(result.brazierStates.get('b1').active, true);
});

test('Unfocused ray is blocked by Obsidian Barrier with blocked event', () => {
  const state = {
    emitters: [{ id: 'e1', x: 200, y: 360, angle: 0, intensity: 1.0, radius: 20 }],
    mirrors: [],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [],
    obsidianBarriers: [{ id: 'obs1', x: 500, y: 360, width: 24, height: 140, angle: 0 }],
    braziers: [{ id: 'b1', x: 750, y: 360, radius: 28, requiredIntensity: 1.0 }]
  };

  const result = simulateLight(state);
  assert.equal(result.obsidianBlockedEvents.length, 1);
  assert.equal(result.brazierStates.get('b1').active, false);
});

test('Shadow Pillar blocks both normal and focused rays', () => {
  const state = {
    emitters: [{ id: 'e1', x: 200, y: 360, angle: 0, intensity: 1.0, isFocused: true, radius: 20 }],
    mirrors: [],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [{ id: 'sp1', shape: 'rect', x: 500, y: 360, width: 40, height: 140, angle: 0 }],
    obsidianBarriers: [],
    braziers: [{ id: 'b1', x: 750, y: 360, radius: 28, requiredIntensity: 1.0 }]
  };

  const result = simulateLight(state);
  assert.equal(result.brazierStates.get('b1').active, false);
  assert.equal(result.segments[0].hitType, 'shadow_pillar');
});

test('Cycle detection safely terminates infinite mirror reflection loops', () => {
  const state = {
    emitters: [{ id: 'e1', x: 200, y: 360, angle: 0, intensity: 1.0, radius: 20 }],
    mirrors: [
      { id: 'm1', x: 400, y: 360, angle: 90, length: 90 },
      { id: 'm2', x: 100, y: 360, angle: 90, length: 90 }
    ],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [],
    obsidianBarriers: [],
    braziers: []
  };

  const result = simulateLight(state);
  assert.equal(result.cycleDetected, true);
  assert.ok(result.segments.length < 10);
});

test('Scoring and campaign progression behave deterministically', () => {
  const s3 = calculateLevelScore({
    levelNumber: 1,
    moves: 2,
    parMoves: 2,
    timeRemaining: 70,
    timeLimit: 90,
    zenMode: false
  });
  assert.equal(s3.stars, 3);
  assert.ok(s3.totalScore > 2000);

  let progress = createInitialProgress(5);
  assert.equal(progress.levels[1].unlocked, true);
  assert.equal(progress.levels[2].unlocked, false);

  progress = recordLevelCompletion(progress, 1, {
    score: s3.totalScore,
    stars: s3.stars,
    moves: 2,
    timeElapsed: 20
  });
  assert.equal(progress.levels[1].completed, true);
  assert.equal(progress.levels[2].unlocked, true);

  const summary = computeCampaignSummary(progress, 5);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.allCompleted, false);
});

test('Zen mode scoring and localStorage progress persistence work reliably', () => {
  const zenScore = calculateLevelScore({
    levelNumber: 2,
    moves: 7,
    parMoves: 7,
    timeRemaining: 0,
    timeLimit: 120,
    zenMode: true
  });
  assert.equal(zenScore.stars, 3);
  assert.equal(zenScore.timeBonus, 300);

  const mem = new Map();
  const mockStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };

  let progress = loadProgress(mockStorage, 5);
  progress.settings.zenMode = true;
  progress = recordLevelCompletion(progress, 1, {
    score: 2100,
    stars: 3,
    moves: 2,
    timeElapsed: 12
  });
  assert.equal(saveProgress(progress, mockStorage), true);

  const reloaded = loadProgress(mockStorage, 5);
  assert.equal(reloaded.settings.zenMode, true);
  assert.equal(reloaded.levels[1].completed, true);
  assert.equal(reloaded.levels[1].bestScore, 2100);
  assert.equal(reloaded.levels[2].unlocked, true);
});
