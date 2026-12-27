import {
  EPSILON,
  WORLD_MARGIN,
  angleToDir,
  getMirrorEndpoints,
  intersectRayBounds,
  intersectRayCircle,
  intersectRayOrientedRect,
  intersectRaySegment,
  normalizeAngle,
  radToDeg,
  reflectDirection
} from './raycast.js';

export const MAX_SEGMENTS = 72;
export const MAX_DEPTH = 18;
export const MAX_PASSES = 10;
export const MIN_INTENSITY = 0.1;

function hitShadowPillar(origin, dir, pillar) {
  if (pillar.shape === 'rect') {
    return intersectRayOrientedRect(
      origin,
      dir,
      pillar.x,
      pillar.y,
      pillar.width ?? 48,
      pillar.height ?? 120,
      pillar.angle ?? 0
    );
  }
  return intersectRayCircle(origin, dir, pillar.x, pillar.y, pillar.radius ?? 42);
}

/**
 * Deterministically simulate all sunlight beams, mirror reflections, prism splits,
 * shadow/obsidian collisions, focus convergence, and objective activation.
 */
export function simulateLight(levelState) {
  const emitters = levelState.emitters ?? [];
  const mirrors = levelState.mirrors ?? [];
  const prisms = levelState.prisms ?? [];
  const braziers = levelState.braziers ?? [];
  const focusReceivers = levelState.focusReceivers ?? [];
  const shadowPillars = levelState.shadowPillars ?? [];
  const obsidianBarriers = levelState.obsidianBarriers ?? [];
  const sunDial = levelState.sunDial ?? null;

  const segments = [];
  const obsidianBlockedEvents = [];
  const obsidianPiercedEvents = [];
  const mirrorHitEvents = [];
  const prismHitEvents = [];

  const brazierInputs = new Map(braziers.map((b) => [b.id, []]));
  const receiverInputs = new Map(focusReceivers.map((f) => [f.id, []]));
  const sunDialInputs = [];
  const emittedReceivers = new Set();

  let cycleDetected = false;
  let limitReached = false;

  const queue = [];

  for (const emitter of emitters) {
    const dir = angleToDir(emitter.angle);
    const offset = emitter.radius ?? 26;
    queue.push({
      origin: {
        x: emitter.x + dir.x * (offset + EPSILON * 2),
        y: emitter.y + dir.y * (offset + EPSILON * 2)
      },
      dir,
      intensity: emitter.intensity ?? 1.0,
      isFocused: Boolean(emitter.isFocused),
      depth: 0,
      branchType: emitter.isFocused ? 'focused' : 'primary',
      ancestors: new Set([`E:${emitter.id}`])
    });
  }

  let pass = 0;
  while (queue.length > 0 && pass < MAX_PASSES) {
    pass += 1;

    while (queue.length > 0) {
      if (segments.length >= MAX_SEGMENTS) {
        limitReached = true;
        queue.length = 0;
        break;
      }

      const ray = queue.shift();
      if (ray.depth >= MAX_DEPTH || ray.intensity < MIN_INTENSITY) {
        continue;
      }

      let nearest = null;
      const considerHit = (hit, hitType, obj) => {
        if (!hit) return;
        if (!nearest || hit.t < nearest.t) {
          nearest = { ...hit, hitType, obj };
        }
      };

      // 1. Temple bounds
      considerHit(intersectRayBounds(ray.origin, ray.dir, WORLD_MARGIN), 'bounds', null);

      // 2. Mirrors
      for (const mirror of mirrors) {
        const { a, b } = getMirrorEndpoints(mirror);
        considerHit(intersectRaySegment(ray.origin, ray.dir, a, b), 'mirror', mirror);
      }

      // 3. Prisms
      for (const prism of prisms) {
        considerHit(
          intersectRayCircle(ray.origin, ray.dir, prism.x, prism.y, prism.radius ?? 28),
          'prism',
          prism
        );
      }

      // 4. Braziers
      for (const brazier of braziers) {
        considerHit(
          intersectRayCircle(ray.origin, ray.dir, brazier.x, brazier.y, brazier.radius ?? 28),
          'brazier',
          brazier
        );
      }

      // 5. Focus Receivers
      for (const receiver of focusReceivers) {
        considerHit(
          intersectRayCircle(ray.origin, ray.dir, receiver.x, receiver.y, receiver.radius ?? 30),
          'focus_receiver',
          receiver
        );
      }

      // 6. Sun Dial (if physical target on this level)
      if (sunDial && sunDial.asTarget) {
        considerHit(
          intersectRayCircle(ray.origin, ray.dir, sunDial.x, sunDial.y, sunDial.radius ?? 38),
          'sundial',
          sunDial
        );
      }

      // 7. Shadow Pillars (always solid)
      for (const pillar of shadowPillars) {
        considerHit(hitShadowPillar(ray.origin, ray.dir, pillar), 'shadow_pillar', pillar);
      }

      // 8. Obsidian Barriers (block unfocused rays; pierced by focused rays)
      for (const barrier of obsidianBarriers) {
        const hit = intersectRayOrientedRect(
          ray.origin,
          ray.dir,
          barrier.x,
          barrier.y,
          barrier.width ?? 24,
          barrier.height ?? 140,
          barrier.angle ?? 0
        );
        if (hit && !ray.isFocused) {
          considerHit(hit, 'obsidian_barrier', barrier);
        }
      }

      if (!nearest) {
        continue;
      }

      // Record obsidian pierce FX if a focused ray passed through any obsidian barrier before hitting nearest solid
      if (ray.isFocused) {
        for (const barrier of obsidianBarriers) {
          const hit = intersectRayOrientedRect(
            ray.origin,
            ray.dir,
            barrier.x,
            barrier.y,
            barrier.width ?? 24,
            barrier.height ?? 140,
            barrier.angle ?? 0
          );
          if (hit && hit.t < nearest.t - EPSILON) {
            obsidianPiercedEvents.push({
              barrierId: barrier.id,
              point: hit.point
            });
          }
        }
      }

      const rayDirDeg = normalizeAngle(radToDeg(Math.atan2(ray.dir.y, ray.dir.x)));

      segments.push({
        id: `seg-${segments.length}`,
        from: { ...ray.origin },
        to: { ...nearest.point },
        intensity: ray.intensity,
        isFocused: ray.isFocused,
        depth: ray.depth,
        branchType: ray.branchType,
        hitType: nearest.hitType,
        hitId: nearest.obj?.id ?? null
      });

      if (nearest.hitType === 'mirror') {
        const mirror = nearest.obj;
        const incidenceDot = Math.abs(ray.dir.x * nearest.normal.x + ray.dir.y * nearest.normal.y);
        if (incidenceDot < 1e-4) {
          continue; // Grazing ray does not reflect backwards
        }

        const visitKey = `M:${mirror.id}:${Math.round(rayDirDeg)}:${ray.isFocused ? 1 : 0}`;
        if (ray.ancestors.has(visitKey)) {
          cycleDetected = true;
          continue;
        }

        mirrorHitEvents.push({
          mirrorId: mirror.id,
          point: nearest.point,
          intensity: ray.intensity
        });

        const reflDir = reflectDirection(ray.dir, nearest.normal);
        const nextAncestors = new Set(ray.ancestors);
        nextAncestors.add(visitKey);

        queue.push({
          origin: {
            x: nearest.point.x + reflDir.x * (EPSILON * 6),
            y: nearest.point.y + reflDir.y * (EPSILON * 6)
          },
          dir: reflDir,
          intensity: ray.intensity,
          isFocused: ray.isFocused,
          depth: ray.depth + 1,
          branchType: ray.branchType,
          ancestors: nextAncestors
        });
      } else if (nearest.hitType === 'prism') {
        const prism = nearest.obj;
        const visitKey = `P:${prism.id}:${Math.round(rayDirDeg)}:${ray.isFocused ? 1 : 0}`;
        if (ray.ancestors.has(visitKey)) {
          cycleDetected = true;
          continue;
        }

        prismHitEvents.push({
          prismId: prism.id,
          point: nearest.point,
          intensity: ray.intensity
        });

        const offsets = prism.splitOffsets ?? [-30, 30];
        const ratios = prism.splitRatios ?? [0.5, 0.5];
        const radius = prism.radius ?? 28;
        const nextAncestors = new Set(ray.ancestors);
        nextAncestors.add(visitKey);

        offsets.forEach((offsetDeg, idx) => {
          const outAngle = normalizeAngle((prism.angle ?? 0) + offsetDeg);
          const outDir = angleToDir(outAngle);
          const outIntensity = ray.intensity * (ratios[idx] ?? 0.5);
          if (outIntensity >= MIN_INTENSITY) {
            queue.push({
              origin: {
                x: prism.x + outDir.x * (radius + EPSILON * 6),
                y: prism.y + outDir.y * (radius + EPSILON * 6)
              },
              dir: outDir,
              intensity: outIntensity,
              isFocused: ray.isFocused,
              depth: ray.depth + 1,
              branchType: ray.isFocused
                ? 'focused'
                : idx === 0
                  ? 'branchA'
                  : 'branchB',
              ancestors: new Set(nextAncestors)
            });
          }
        });
      } else if (nearest.hitType === 'brazier') {
        const list = brazierInputs.get(nearest.obj.id);
        if (list) {
          list.push({
            intensity: ray.intensity,
            isFocused: ray.isFocused,
            fromAngle: rayDirDeg
          });
        }
      } else if (nearest.hitType === 'focus_receiver') {
        const receiver = nearest.obj;
        if (ray.ancestors.has(`F:${receiver.id}`)) {
          cycleDetected = true;
          continue;
        }
        const list = receiverInputs.get(receiver.id);
        if (list) {
          list.push({
            intensity: ray.intensity,
            isFocused: ray.isFocused,
            fromAngle: rayDirDeg,
            ancestors: ray.ancestors
          });
        }
      } else if (nearest.hitType === 'sundial') {
        sunDialInputs.push({
          intensity: ray.intensity,
          isFocused: ray.isFocused,
          fromAngle: rayDirDeg
        });
      } else if (nearest.hitType === 'obsidian_barrier') {
        obsidianBlockedEvents.push({
          barrierId: nearest.obj.id,
          point: nearest.point,
          normal: nearest.normal
        });
      }
    }

    // Evaluate Focus Receivers after current wave settles
    for (const receiver of focusReceivers) {
      const inputs = receiverInputs.get(receiver.id) ?? [];
      const combinedIntensity = inputs.reduce((acc, item) => acc + item.intensity, 0);
      const minSources = receiver.minSources ?? 2;
      const req = receiver.requiredIntensity ?? 1.0;

      if (
        combinedIntensity >= req - 1e-5 &&
        inputs.length >= minSources &&
        receiver.emitsBeam !== false &&
        !emittedReceivers.has(receiver.id)
      ) {
        emittedReceivers.add(receiver.id);
        const outAngle = receiver.outputAngle ?? receiver.angle ?? 0;
        const outDir = angleToDir(outAngle);
        const radius = receiver.radius ?? 30;
        const mergedAncestors = new Set([`F:${receiver.id}`]);
        for (const inp of inputs) {
          for (const key of inp.ancestors) {
            mergedAncestors.add(key);
          }
        }

        queue.push({
          origin: {
            x: receiver.x + outDir.x * (radius + EPSILON * 6),
            y: receiver.y + outDir.y * (radius + EPSILON * 6)
          },
          dir: outDir,
          intensity: Math.min(combinedIntensity, 2.0),
          isFocused: true,
          depth: 0,
          branchType: 'focused',
          ancestors: mergedAncestors
        });
      }
    }
  }

  // Build deterministic status maps
  const brazierStates = new Map();
  for (const b of braziers) {
    const inputs = brazierInputs.get(b.id) ?? [];
    const maxIntensity = inputs.reduce((m, item) => Math.max(m, item.intensity), 0);
    const active = inputs.some(
      (item) => item.intensity >= b.requiredIntensity - 1e-5 && (!b.requiresFocused || item.isFocused)
    );
    let status = 'unlit';
    if (active) {
      status = 'lit';
    } else if (inputs.length > 0) {
      const hasEnoughPower = inputs.some((item) => item.intensity >= b.requiredIntensity - 1e-5);
      status = b.requiresFocused && hasEnoughPower ? 'needs_focused' : 'insufficient';
    }
    brazierStates.set(b.id, {
      active,
      status,
      receivedIntensity: maxIntensity,
      requiredIntensity: b.requiredIntensity,
      requiresFocused: Boolean(b.requiresFocused),
      hitCount: inputs.length
    });
  }

  const receiverStates = new Map();
  for (const f of focusReceivers) {
    const inputs = receiverInputs.get(f.id) ?? [];
    const combinedIntensity = inputs.reduce((acc, item) => acc + item.intensity, 0);
    const minSources = f.minSources ?? 2;
    const req = f.requiredIntensity ?? 1.0;
    const active = combinedIntensity >= req - 1e-5 && inputs.length >= minSources;
    receiverStates.set(f.id, {
      active,
      combinedIntensity,
      requiredIntensity: req,
      sourceCount: inputs.length,
      minSources
    });
  }

  const allBraziersActive = braziers.every((b) => brazierStates.get(b.id)?.active);
  const allReceiversActive = focusReceivers.every((f) => receiverStates.get(f.id)?.active);
  const allSubObjectivesActive = allBraziersActive && allReceiversActive;

  let sunDialActive = false;
  let sunDialReceived = 0;
  if (sunDial && sunDial.asTarget) {
    sunDialReceived = sunDialInputs.reduce((m, item) => Math.max(m, item.intensity), 0);
    const hitOk = sunDialInputs.some(
      (item) =>
        item.intensity >= (sunDial.requiredIntensity ?? 0.35) - 1e-5 &&
        (!sunDial.requiresFocused || item.isFocused)
    );
    sunDialActive = allSubObjectivesActive && hitOk;
  } else {
    sunDialActive = allSubObjectivesActive;
  }

  const levelComplete = allSubObjectivesActive && sunDialActive;

  return {
    segments,
    obsidianBlockedEvents,
    obsidianPiercedEvents,
    mirrorHitEvents,
    prismHitEvents,
    brazierStates,
    receiverStates,
    sunDialState: {
      active: sunDialActive,
      asTarget: Boolean(sunDial?.asTarget),
      receivedIntensity: sunDialReceived,
      requiredIntensity: sunDial?.requiredIntensity ?? 0
    },
    allSubObjectivesActive,
    levelComplete,
    cycleDetected,
    limitReached
  };
}
