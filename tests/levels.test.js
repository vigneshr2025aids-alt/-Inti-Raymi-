import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, createLevelRuntimeState, applySolutionToState } from '../src/game/levels.js';
import { simulateLight } from '../src/game/physics.js';
import { snapAngle, WORLD_WIDTH, WORLD_HEIGHT } from '../src/game/raycast.js';
import { computeViewport } from '../src/game/renderer.js';

test('Exactly 5 levels are defined with valid 15-degree angles', () => {
  assert.equal(LEVELS.length, 5);
  for (const lvl of LEVELS) {
    for (const m of lvl.mirrors) {
      assert.equal(m.angle, snapAngle(m.angle), `Level ${lvl.id} mirror ${m.id} initial angle must snap to 15°`);
    }
    for (const p of lvl.prisms) {
      assert.equal(p.angle, snapAngle(p.angle), `Level ${lvl.id} prism ${p.id} initial angle must snap to 15°`);
    }
  }
});

for (const level of LEVELS) {
  test(`Level ${level.id} (${level.title}): starts unsolved, solves cleanly, and resets accurately`, () => {
    const state = createLevelRuntimeState(level.id);

    // 1. Initial state must not be solved already
    const initialSim = simulateLight(state);
    assert.equal(
      initialSim.levelComplete,
      false,
      `Level ${level.id} should not start in a solved state`
    );

    // 2. Apply intended solution and verify completion
    applySolutionToState(state, level.intendedSolution);
    const solvedSim = simulateLight(state);

    assert.equal(solvedSim.cycleDetected, false, `Level ${level.id} solution triggered an unexpected cycle`);
    assert.equal(solvedSim.limitReached, false, `Level ${level.id} solution exceeded segment limit`);
    assert.equal(solvedSim.levelComplete, true, `Level ${level.id} intended solution failed to complete`);
    assert.equal(solvedSim.sunDialState.active, true, `Level ${level.id} Sun Dial did not activate`);

    for (const brazier of state.braziers) {
      assert.equal(
        solvedSim.brazierStates.get(brazier.id)?.active,
        true,
        `Level ${level.id} brazier ${brazier.id} was not activated`
      );
    }

    for (const receiver of state.focusReceivers) {
      assert.equal(
        solvedSim.receiverStates.get(receiver.id)?.active,
        true,
        `Level ${level.id} focus receiver ${receiver.id} was not activated`
      );
    }

    // 3. Reset restores exact original puzzle state
    const resetState = createLevelRuntimeState(level.id);
    assert.deepEqual(
      resetState.mirrors.map((m) => m.angle),
      level.mirrors.map((m) => m.angle)
    );
    assert.deepEqual(
      resetState.prisms.map((p) => p.angle),
      level.prisms.map((p) => p.angle)
    );
  });
}

test('Viewport transform maps world coordinates accurately on desktop and mobile sizes', () => {
  const desktopVp = computeViewport(1280, 720);
  assert.equal(desktopVp.scale, 1);
  assert.equal(desktopVp.offsetX, 0);
  assert.equal(desktopVp.offsetY, 0);

  const mobileVp = computeViewport(390, 220);
  const centerScreenX = mobileVp.offsetX + (WORLD_WIDTH / 2) * mobileVp.scale;
  const centerScreenY = mobileVp.offsetY + (WORLD_HEIGHT / 2) * mobileVp.scale;
  assert.ok(Math.abs(centerScreenX - 195) < 1e-6);
  assert.ok(Math.abs(centerScreenY - 110) < 1e-6);
});
