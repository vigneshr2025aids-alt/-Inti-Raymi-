export const LEVELS = [
  {
    id: 1,
    roman: 'I',
    title: 'First Sunrise',
    difficulty: 'Novice',
    timeLimit: 90,
    parMoves: 2,
    description: 'Rotate the Mirror Gate to guide Inti’s first beam into the Altar of Dawn.',
    hint: 'Select Mirror Gate I and rotate it (Q/E or drag) to 45° to reflect sunlight downward.',
    emitters: [
      { id: 'e1', x: 180, y: 360, angle: 0, intensity: 1.0, radius: 28 }
    ],
    mirrors: [
      { id: 'm1', name: 'Mirror Gate I', x: 640, y: 360, angle: 15, length: 96, fixed: false }
    ],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [],
    obsidianBarriers: [],
    braziers: [
      {
        id: 'b1',
        x: 640,
        y: 560,
        radius: 28,
        requiredIntensity: 1.0,
        requiresFocused: false,
        label: 'Altar of Dawn'
      }
    ],
    sunDial: {
      id: 'sd1',
      name: 'Sanctuary Sun Dial',
      x: 1030,
      y: 360,
      radius: 44,
      asTarget: false
    },
    intendedSolution: {
      mirrors: { m1: 45 }
    }
  },
  {
    id: 2,
    roman: 'II',
    title: 'Temple of Mirrors',
    difficulty: 'Apprentice',
    timeLimit: 120,
    parMoves: 7,
    description: 'Navigate around Shadow Pillars using multiple reflection angles.',
    hint: 'Route the beam up around the Shadow Pillars, across the terrace, and down at a 60° reflection.',
    emitters: [
      { id: 'e1', x: 160, y: 520, angle: 0, intensity: 1.0, radius: 28 }
    ],
    mirrors: [
      { id: 'm1', name: 'West Mirror', x: 420, y: 520, angle: 90, length: 94, fixed: false },
      { id: 'm2', name: 'Terrace Mirror', x: 420, y: 170, angle: 105, length: 94, fixed: false },
      { id: 'm3', name: 'East Mirror', x: 920, y: 170, angle: 30, length: 94, fixed: false }
    ],
    prisms: [],
    focusReceivers: [],
    shadowPillars: [
      { id: 'sp1', shape: 'rect', x: 590, y: 500, width: 48, height: 150, angle: 0 },
      { id: 'sp2', shape: 'circle', x: 660, y: 320, radius: 46 }
    ],
    obsidianBarriers: [],
    braziers: [
      {
        id: 'b1',
        x: 740,
        y: 482,
        radius: 28,
        requiredIntensity: 1.0,
        requiresFocused: false,
        label: 'Chakana Brazier'
      }
    ],
    sunDial: {
      id: 'sd1',
      name: 'Sanctuary Sun Dial',
      x: 1090,
      y: 360,
      radius: 44,
      asTarget: false
    },
    intendedSolution: {
      mirrors: { m1: 135, m2: 135, m3: 60 }
    }
  },
  {
    id: 3,
    roman: 'III',
    title: 'Crystal of Inti',
    difficulty: 'Adept',
    timeLimit: 150,
    parMoves: 11,
    description: 'Split sunlight with Crystal Prisms to awaken two Braziers of different intensities.',
    hint: 'Each prism divides intensity in half: 100% → 50% + 50%, and a second split yields 25% rays.',
    emitters: [
      { id: 'e1', x: 140, y: 360, angle: 0, intensity: 1.0, radius: 28 }
    ],
    mirrors: [
      { id: 'm1', name: 'Upper Mirror', x: 580, y: 210, angle: 15, length: 92, fixed: false },
      { id: 'm2', name: 'Lower Mirror', x: 820, y: 510, angle: 90, length: 92, fixed: false }
    ],
    prisms: [
      {
        id: 'pr1',
        name: 'Primary Crystal',
        x: 320,
        y: 360,
        angle: 45,
        radius: 28,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5],
        fixed: false
      },
      {
        id: 'pr2',
        name: 'Ember Crystal',
        x: 580,
        y: 510,
        angle: 15,
        radius: 28,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5],
        fixed: false
      }
    ],
    focusReceivers: [],
    shadowPillars: [
      { id: 'sp1', shape: 'circle', x: 675, y: 360, radius: 38 }
    ],
    obsidianBarriers: [],
    braziers: [
      {
        id: 'b1',
        x: 980,
        y: 210,
        radius: 28,
        requiredIntensity: 0.5,
        requiresFocused: false,
        label: '50% Sun Brazier'
      },
      {
        id: 'b2',
        x: 820,
        y: 350,
        radius: 28,
        requiredIntensity: 0.25,
        requiresFocused: false,
        label: '25% Ember Brazier'
      }
    ],
    sunDial: {
      id: 'sd1',
      name: 'Sanctuary Sun Dial',
      x: 1090,
      y: 390,
      radius: 44,
      asTarget: false
    },
    intendedSolution: {
      prisms: { pr1: 0, pr2: 330 },
      mirrors: { m1: 165, m2: 135 }
    }
  },
  {
    id: 4,
    roman: 'IV',
    title: 'Obsidian Shadow',
    difficulty: 'Guardian',
    timeLimit: 180,
    parMoves: 10,
    description: 'Converge two split beams into the Solar Condenser to pierce the Obsidian Barrier.',
    hint: 'Unfocused rays shatter on Obsidian. Aim both 50% branches into the Condenser to fire a Focused Beam!',
    emitters: [
      { id: 'e1', x: 140, y: 360, angle: 0, intensity: 1.0, radius: 28 }
    ],
    mirrors: [
      { id: 'm1', name: 'North Mirror', x: 580, y: 210, angle: 45, length: 92, fixed: false },
      { id: 'm2', name: 'Lower Mirror', x: 580, y: 510, angle: 45, length: 92, fixed: false },
      { id: 'm3', name: 'South Mirror', x: 840, y: 510, angle: 90, length: 92, fixed: false }
    ],
    prisms: [
      {
        id: 'pr1',
        name: 'Crystal Splitter',
        x: 320,
        y: 360,
        angle: 30,
        radius: 28,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5],
        fixed: false
      }
    ],
    focusReceivers: [
      {
        id: 'f1',
        name: 'Solar Condenser',
        x: 840,
        y: 360,
        radius: 30,
        requiredIntensity: 1.0,
        minSources: 2,
        outputAngle: 0,
        emitsBeam: true,
        fixed: true
      }
    ],
    shadowPillars: [
      { id: 'sp1', shape: 'rect', x: 580, y: 360, width: 54, height: 150, angle: 0 },
      { id: 'sp2', shape: 'rect', x: 980, y: 195, width: 38, height: 150, angle: 0 },
      { id: 'sp3', shape: 'rect', x: 980, y: 525, width: 38, height: 150, angle: 0 }
    ],
    obsidianBarriers: [
      { id: 'obs1', x: 980, y: 360, width: 24, height: 180, angle: 0 }
    ],
    braziers: [
      {
        id: 'b1',
        x: 1120,
        y: 360,
        radius: 28,
        requiredIntensity: 1.0,
        requiresFocused: true,
        label: 'Obsidian Sanctum Brazier'
      }
    ],
    sunDial: {
      id: 'sd1',
      name: 'Sanctuary Sun Dial',
      x: 1120,
      y: 160,
      radius: 44,
      asTarget: false
    },
    intendedSolution: {
      prisms: { pr1: 0 },
      mirrors: { m1: 0, m2: 15, m3: 135 }
    }
  },
  {
    id: 5,
    roman: 'V',
    title: 'Return of the Sun',
    difficulty: 'Master',
    timeLimit: 240,
    parMoves: 18,
    description: 'Master every optical discipline to light both Sanctum Braziers and awaken the Sacred Sun Dial.',
    hint: 'Feed 25% + 50% rays into the Inti Condenser, pierce the Obsidian wall, and split the focused beam to the Brazier and Sun Dial.',
    emitters: [
      { id: 'e1', x: 100, y: 360, angle: 0, intensity: 1.0, radius: 28 }
    ],
    mirrors: [
      { id: 'm1', name: 'Zenith Mirror', x: 730, y: 210, angle: 90, length: 88, fixed: false },
      { id: 'm2', name: 'Southern Mirror', x: 510, y: 510, angle: 45, length: 88, fixed: false },
      { id: 'm3', name: 'Conduit Mirror', x: 597, y: 510, angle: 90, length: 88, fixed: false },
      { id: 'm4', name: 'Solstice Mirror', x: 1085, y: 490, angle: 120, length: 88, fixed: false }
    ],
    prisms: [
      {
        id: 'pr1',
        name: 'Prism of Dawn',
        x: 250,
        y: 360,
        angle: 45,
        radius: 28,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5],
        fixed: false
      },
      {
        id: 'pr2',
        name: 'Prism of Zenith',
        x: 510,
        y: 210,
        angle: 0,
        radius: 28,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5],
        fixed: false
      },
      {
        id: 'pr3',
        name: 'Prism of Solstice',
        x: 860,
        y: 360,
        angle: 45,
        radius: 28,
        splitOffsets: [-30, 30],
        splitRatios: [0.5, 0.5],
        fixed: false
      }
    ],
    focusReceivers: [
      {
        id: 'f1',
        name: 'Inti Condenser',
        x: 597,
        y: 360,
        radius: 30,
        requiredIntensity: 0.75,
        minSources: 2,
        outputAngle: 0,
        emitsBeam: true,
        fixed: true
      }
    ],
    shadowPillars: [
      { id: 'sp1', shape: 'rect', x: 410, y: 360, width: 42, height: 150, angle: 0 },
      { id: 'sp2', shape: 'rect', x: 725, y: 540, width: 42, height: 180, angle: 0 },
      { id: 'sp3', shape: 'circle', x: 860, y: 175, radius: 34 },
      { id: 'sp4', shape: 'circle', x: 970, y: 360, radius: 34 }
    ],
    obsidianBarriers: [
      { id: 'obs1', x: 725, y: 360, width: 24, height: 170, angle: 0 }
    ],
    braziers: [
      {
        id: 'b1',
        x: 730,
        y: 105,
        radius: 26,
        requiredIntensity: 0.25,
        requiresFocused: false,
        label: '25% Zenith Brazier'
      },
      {
        id: 'b2',
        x: 1085,
        y: 230,
        radius: 26,
        requiredIntensity: 0.35,
        requiresFocused: true,
        label: 'Focused Brazier'
      }
    ],
    sunDial: {
      id: 'sd1',
      name: 'Sacred Sun Dial',
      x: 1085,
      y: 360,
      radius: 42,
      asTarget: true,
      requiredIntensity: 0.35,
      requiresFocused: true
    },
    intendedSolution: {
      prisms: { pr1: 0, pr2: 30, pr3: 0 },
      mirrors: { m1: 135, m2: 15, m3: 135, m4: 150 }
    }
  }
];

export function getLevelById(levelId) {
  return LEVELS.find((lvl) => lvl.id === levelId) ?? null;
}

export function createLevelRuntimeState(levelId) {
  const blueprint = getLevelById(levelId);
  if (!blueprint) {
    throw new Error(`Unknown level id: ${levelId}`);
  }
  return {
    id: blueprint.id,
    roman: blueprint.roman,
    title: blueprint.title,
    difficulty: blueprint.difficulty,
    timeLimit: blueprint.timeLimit,
    parMoves: blueprint.parMoves,
    description: blueprint.description,
    hint: blueprint.hint,
    emitters: blueprint.emitters.map((e) => ({ ...e })),
    mirrors: blueprint.mirrors.map((m) => ({ ...m })),
    prisms: blueprint.prisms.map((p) => ({
      ...p,
      splitOffsets: [...p.splitOffsets],
      splitRatios: [...p.splitRatios]
    })),
    focusReceivers: blueprint.focusReceivers.map((f) => ({ ...f })),
    shadowPillars: blueprint.shadowPillars.map((s) => ({ ...s })),
    obsidianBarriers: blueprint.obsidianBarriers.map((o) => ({ ...o })),
    braziers: blueprint.braziers.map((b) => ({ ...b })),
    sunDial: blueprint.sunDial ? { ...blueprint.sunDial } : null
  };
}

export function applySolutionToState(state, solution) {
  if (solution.mirrors) {
    for (const mirror of state.mirrors) {
      if (Object.prototype.hasOwnProperty.call(solution.mirrors, mirror.id)) {
        mirror.angle = solution.mirrors[mirror.id];
      }
    }
  }
  if (solution.prisms) {
    for (const prism of state.prisms) {
      if (Object.prototype.hasOwnProperty.call(solution.prisms, prism.id)) {
        prism.angle = solution.prisms[prism.id];
      }
    }
  }
  return state;
}
