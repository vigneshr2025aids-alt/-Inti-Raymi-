import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  WORLD_MARGIN,
  angleToDir,
  degToRad,
  getMirrorEndpoints
} from './raycast.js';

const COLORS = {
  bgDeep: '#120D24',
  irisRoyal: '#2E1A6B',
  irisSecondary: '#4B2E83',
  sunlight: '#FFFD96',
  goldAccent: '#FFD166',
  creamSurface: '#FFFED6',
  victoryGold: '#D4AF37',
  obsidianCore: '#180B2E',
  obsidianEdge: '#9E7BFF',
  pillarCore: '#151029',
  pillarEdge: '#59429B'
};

export function computeViewport(cssWidth, cssHeight) {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const scale = Math.min(safeW / WORLD_WIDTH, safeH / WORLD_HEIGHT);
  const offsetX = (safeW - WORLD_WIDTH * scale) / 2;
  const offsetY = (safeH - WORLD_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY, cssWidth: safeW, cssHeight: safeH };
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function createDustMotes(count = 42) {
  const motes = [];
  for (let i = 0; i < count; i += 1) {
    motes.push({
      x: ((i * 197 + 53) % (WORLD_WIDTH - 120)) + 60,
      y: ((i * 131 + 89) % (WORLD_HEIGHT - 120)) + 60,
      r: 1.2 + (i % 4) * 0.65,
      speedY: -5 - (i % 5) * 2.4,
      speedX: ((i % 3) - 1) * 3.2,
      phase: i * 0.7
    });
  }
  return motes;
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dustMotes = createDustMotes(44);
    this.viewport = computeViewport(WORLD_WIDTH, WORLD_HEIGHT);
    this.dpr = 1;
  }

  resize() {
    if (!this.canvas) return this.viewport;
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(1, rect.width || this.canvas.clientWidth || WORLD_WIDTH);
    const cssHeight = Math.max(1, rect.height || this.canvas.clientHeight || WORLD_HEIGHT);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const targetW = Math.round(cssWidth * dpr);
    const targetH = Math.round(cssHeight * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    this.dpr = dpr;
    this.viewport = computeViewport(cssWidth, cssHeight);
    return this.viewport;
  }

  render({
    levelState,
    simResult,
    selectedId,
    hoverId,
    sparks = [],
    timeSec = 0,
    victoryGlow = 0,
    reducedMotion = false
  }) {
    if (!this.ctx || !levelState || !simResult) return;

    this.resize();
    const ctx = this.ctx;
    const { scale, offsetX, offsetY } = this.viewport;
    const dpr = this.dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COLORS.bgDeep;
    ctx.fillRect(0, 0, this.viewport.cssWidth, this.viewport.cssHeight);

    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, offsetX * dpr, offsetY * dpr);

    // 1. Atmospheric sanctuary sky, mountains & temple architecture
    this._drawSanctuaryBackdrop(ctx, simResult, victoryGlow);

    // 2. Ambient dust motes
    this._drawDustMotes(ctx, timeSec, reducedMotion, victoryGlow);

    // 3. Sun Dial (centerpiece or active target)
    if (levelState.sunDial) {
      this._drawSunDial(ctx, levelState.sunDial, simResult.sunDialState, timeSec, victoryGlow, reducedMotion);
    }

    // 4. Shadow Pillars & Obsidian Barriers
    for (const pillar of levelState.shadowPillars) {
      this._drawShadowPillar(ctx, pillar);
    }
    for (const barrier of levelState.obsidianBarriers) {
      this._drawObsidianBarrier(ctx, barrier, simResult, timeSec, reducedMotion);
    }

    // 5. Light beams (rendered beneath lens/mirror core accents so components sit cleanly on top)
    this._drawBeams(ctx, simResult, timeSec, reducedMotion);

    // 6. Focus Receivers
    for (const receiver of levelState.focusReceivers) {
      this._drawFocusReceiver(
        ctx,
        receiver,
        simResult.receiverStates.get(receiver.id),
        timeSec,
        reducedMotion
      );
    }

    // 7. Sun Braziers
    for (const brazier of levelState.braziers) {
      this._drawBrazier(ctx, brazier, simResult.brazierStates.get(brazier.id), timeSec, reducedMotion);
    }

    // 8. Prisms & Mirrors (interactive optical controls)
    for (const prism of levelState.prisms) {
      this._drawPrism(ctx, prism, {
        selected: prism.id === selectedId,
        hovered: prism.id === hoverId,
        hit: simResult.prismHitEvents.some((e) => e.prismId === prism.id),
        timeSec,
        reducedMotion
      });
    }

    for (const mirror of levelState.mirrors) {
      this._drawMirror(ctx, mirror, {
        selected: mirror.id === selectedId,
        hovered: mirror.id === hoverId,
        hit: simResult.mirrorHitEvents.some((e) => e.mirrorId === mirror.id),
        timeSec
      });
    }

    // 9. Inti Emitter
    for (const emitter of levelState.emitters) {
      this._drawEmitter(ctx, emitter, timeSec, reducedMotion);
    }

    // 10. Beam intensity badges & obsidian impact events
    this._drawBeamBadges(ctx, simResult);
    this._drawImpactEvents(ctx, simResult, timeSec, reducedMotion);

    // 11. Particle sparks
    this._drawSparks(ctx, sparks);

    // 12. Victory sunlight cascade overlay
    if (victoryGlow > 0.01) {
      this._drawVictoryCascade(ctx, levelState.sunDial, victoryGlow);
    }

    ctx.restore();
  }

  _drawSanctuaryBackdrop(ctx, simResult, victoryGlow) {
    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    sky.addColorStop(0, '#120D24');
    sky.addColorStop(0.55, '#21144C');
    sky.addColorStop(1, '#331D70');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle dawn glow based on completion / lit targets
    const totalTargets = simResult.brazierStates.size + simResult.receiverStates.size;
    const litCount =
      [...simResult.brazierStates.values()].filter((b) => b.active).length +
      [...simResult.receiverStates.values()].filter((r) => r.active).length;
    const dawnFactor = Math.min(1, (totalTargets > 0 ? litCount / totalTargets : 0) * 0.4 + victoryGlow * 0.8);

    if (dawnFactor > 0.01) {
      const aura = ctx.createRadialGradient(
        WORLD_WIDTH * 0.5,
        WORLD_HEIGHT * 0.35,
        40,
        WORLD_WIDTH * 0.5,
        WORLD_HEIGHT * 0.45,
        WORLD_WIDTH * 0.65
      );
      aura.addColorStop(0, `rgba(255, 253, 150, ${0.14 * dawnFactor})`);
      aura.addColorStop(0.5, `rgba(255, 209, 102, ${0.08 * dawnFactor})`);
      aura.addColorStop(1, 'rgba(18, 13, 36, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    // Distant Andean mountain silhouettes
    ctx.fillStyle = 'rgba(20, 13, 46, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_HEIGHT);
    ctx.lineTo(0, 520);
    ctx.lineTo(130, 410);
    ctx.lineTo(260, 470);
    ctx.lineTo(420, 355);
    ctx.lineTo(590, 465);
    ctx.lineTo(750, 380);
    ctx.lineTo(930, 455);
    ctx.lineTo(1110, 365);
    ctx.lineTo(1280, 445);
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Closer temple terrace silhouette
    ctx.fillStyle = 'rgba(15, 10, 34, 0.78)';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_HEIGHT);
    ctx.lineTo(0, 610);
    ctx.lineTo(150, 610);
    ctx.lineTo(175, 575);
    ctx.lineTo(310, 575);
    ctx.lineTo(335, 625);
    ctx.lineTo(945, 625);
    ctx.lineTo(975, 570);
    ctx.lineTo(1120, 570);
    ctx.lineTo(1145, 610);
    ctx.lineTo(WORLD_WIDTH, 610);
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Subtle floor grid / stone inlay
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.055)';
    ctx.lineWidth = 1;
    for (let x = 80; x < WORLD_WIDTH - 40; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, WORLD_MARGIN);
      ctx.lineTo(x, WORLD_HEIGHT - WORLD_MARGIN);
      ctx.stroke();
    }
    for (let y = 80; y < WORLD_HEIGHT - 40; y += 80) {
      ctx.beginPath();
      ctx.moveTo(WORLD_MARGIN, y);
      ctx.lineTo(WORLD_WIDTH - WORLD_MARGIN, y);
      ctx.stroke();
    }

    // Sanctuary stone boundary frame with stepped Andean corners
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      WORLD_MARGIN,
      WORLD_MARGIN,
      WORLD_WIDTH - WORLD_MARGIN * 2,
      WORLD_HEIGHT - WORLD_MARGIN * 2
    );

    const corners = [
      [WORLD_MARGIN, WORLD_MARGIN, 1, 1],
      [WORLD_WIDTH - WORLD_MARGIN, WORLD_MARGIN, -1, 1],
      [WORLD_MARGIN, WORLD_HEIGHT - WORLD_MARGIN, 1, -1],
      [WORLD_WIDTH - WORLD_MARGIN, WORLD_HEIGHT - WORLD_MARGIN, -1, -1]
    ];
    ctx.strokeStyle = COLORS.goldAccent;
    ctx.lineWidth = 2.5;
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * 24);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * 24, cy);
      ctx.stroke();
    }
  }

  _drawDustMotes(ctx, timeSec, reducedMotion, victoryGlow) {
    const t = reducedMotion ? 0 : timeSec;
    for (const m of this.dustMotes) {
      const px = ((m.x + m.speedX * t) % (WORLD_WIDTH - 80) + (WORLD_WIDTH - 80)) % (WORLD_WIDTH - 80) + 40;
      const py = ((m.y + m.speedY * t) % (WORLD_HEIGHT - 80) + (WORLD_HEIGHT - 80)) % (WORLD_HEIGHT - 80) + 40;
      const alpha = (0.18 + 0.16 * Math.sin(t * 1.4 + m.phase)) + victoryGlow * 0.25;
      ctx.fillStyle = `rgba(255, 253, 150, ${Math.max(0.05, Math.min(0.8, alpha))})`;
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawSunDial(ctx, sunDial, dialState, timeSec, victoryGlow, reducedMotion) {
    const active = Boolean(dialState?.active);
    const r = sunDial.radius ?? 44;
    const rot = reducedMotion ? 0 : timeSec * (active ? 0.55 : 0.08);

    ctx.save();
    ctx.translate(sunDial.x, sunDial.y);

    // Glow halo
    if (active || victoryGlow > 0.05) {
      const halo = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.2);
      halo.addColorStop(0, `rgba(255, 253, 150, ${0.42 + victoryGlow * 0.35})`);
      halo.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer astronomical stone ring
    ctx.fillStyle = active ? '#3D2386' : '#1D143B';
    ctx.strokeStyle = active ? COLORS.sunlight : 'rgba(255, 209, 102, 0.36)';
    ctx.lineWidth = active ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating solar notches
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = active ? COLORS.goldAccent : 'rgba(255, 209, 102, 0.3)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 10), Math.sin(a) * (r - 10));
      ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.stroke();
    }
    ctx.restore();

    // Counter-rotating inner Chakana ring
    ctx.save();
    ctx.rotate(-rot * 1.4);
    ctx.strokeStyle = active ? COLORS.creamSurface : 'rgba(255, 209, 102, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-r * 0.44, -r * 0.44, r * 0.88, r * 0.88);
    ctx.restore();

    // Center sun disc
    ctx.fillStyle = active ? COLORS.sunlight : '#342466';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Target badge if required on Level 5
    if (sunDial.asTarget) {
      ctx.font = '700 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? COLORS.sunlight : COLORS.goldAccent;
      ctx.fillText(active ? 'SUN DIAL AWAKENED' : 'SUN DIAL · FOCUSED', 0, r + 18);
    } else {
      ctx.font = '600 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? COLORS.sunlight : 'rgba(255, 254, 214, 0.5)';
      ctx.fillText(active ? 'SOLAR NEXUS LIT' : 'SUN DIAL', 0, r + 16);
    }

    ctx.restore();
  }

  _drawShadowPillar(ctx, pillar) {
    ctx.save();
    ctx.translate(pillar.x, pillar.y);
    ctx.rotate(degToRad(pillar.angle ?? 0));

    if (pillar.shape === 'rect') {
      const w = pillar.width ?? 48;
      const h = pillar.height ?? 120;
      ctx.fillStyle = COLORS.pillarCore;
      ctx.strokeStyle = COLORS.pillarEdge;
      ctx.lineWidth = 2;
      traceRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.stroke();

      // Inner Inca carved lines
      ctx.strokeStyle = 'rgba(158, 123, 255, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-w / 2 + 6, -h / 2 + 8, w - 12, h - 16);
    } else {
      const r = pillar.radius ?? 42;
      const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 4, 0, 0, r);
      grad.addColorStop(0, '#2A1E52');
      grad.addColorStop(1, '#0F0A1E');
      ctx.fillStyle = grad;
      ctx.strokeStyle = COLORS.pillarEdge;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(158, 123, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawObsidianBarrier(ctx, barrier, simResult, timeSec, reducedMotion) {
    const w = barrier.width ?? 24;
    const h = barrier.height ?? 160;
    const isBlocked = simResult.obsidianBlockedEvents.some((e) => e.barrierId === barrier.id);
    const isPierced = simResult.obsidianPiercedEvents.some((e) => e.barrierId === barrier.id);

    ctx.save();
    ctx.translate(barrier.x, barrier.y);
    ctx.rotate(degToRad(barrier.angle ?? 0));

    // Ambient obsidian glow
    const glowColor = isPierced
      ? 'rgba(255, 253, 150, 0.35)'
      : isBlocked
        ? 'rgba(186, 120, 255, 0.45)'
        : 'rgba(158, 123, 255, 0.22)';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = isBlocked || isPierced ? 20 : 10;

    const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    grad.addColorStop(0, '#27134A');
    grad.addColorStop(0.5, '#130826');
    grad.addColorStop(1, '#3B1D6E');
    ctx.fillStyle = grad;
    ctx.strokeStyle = isPierced ? COLORS.sunlight : COLORS.obsidianEdge;
    ctx.lineWidth = 2.2;
    traceRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Crystalline fracture lines
    ctx.strokeStyle = isPierced ? 'rgba(255, 253, 150, 0.7)' : 'rgba(176, 145, 255, 0.45)';
    ctx.lineWidth = 1.2;
    const pulse = reducedMotion ? 0 : Math.sin(timeSec * 3) * 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.25, -h * 0.38);
    ctx.lineTo(w * 0.2, -h * 0.12 + pulse);
    ctx.lineTo(-w * 0.2, h * 0.15);
    ctx.lineTo(w * 0.25, h * 0.38);
    ctx.stroke();

    ctx.font = '700 10px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isPierced ? COLORS.sunlight : '#D4C2FF';
    ctx.fillText(isPierced ? 'PIERCED' : 'OBSIDIAN', 0, -h / 2 - 8);

    ctx.restore();
  }

  _drawEmitter(ctx, emitter, timeSec, reducedMotion) {
    const r = emitter.radius ?? 28;
    const dir = angleToDir(emitter.angle);
    const pulse = reducedMotion ? 1 : 1 + Math.sin(timeSec * 3.2) * 0.06;

    ctx.save();
    ctx.translate(emitter.x, emitter.y);

    // Solar corona aura
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 2.1 * pulse);
    aura.addColorStop(0, 'rgba(255, 253, 150, 0.72)');
    aura.addColorStop(0.5, 'rgba(255, 209, 102, 0.24)');
    aura.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.1 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 12 Inti sun rays
    ctx.save();
    ctx.rotate(reducedMotion ? 0 : timeSec * 0.25);
    ctx.fillStyle = COLORS.goldAccent;
    for (let i = 0; i < 12; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 6);
      ctx.beginPath();
      ctx.moveTo(-4, -r + 3);
      ctx.lineTo(0, -r - 9);
      ctx.lineTo(4, -r + 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Core sun medallion
    const coreGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, r * 0.78);
    coreGrad.addColorStop(0, '#FFFFFF');
    coreGrad.addColorStop(0.45, COLORS.sunlight);
    coreGrad.addColorStop(1, COLORS.victoryGold);
    ctx.fillStyle = coreGrad;
    ctx.strokeStyle = COLORS.creamSurface;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Directional emission nozzle
    ctx.fillStyle = COLORS.creamSurface;
    ctx.beginPath();
    ctx.arc(dir.x * (r - 2), dir.y * (r - 2), 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.sunlight;
    ctx.fillText('INTI', 0, r + 20);

    ctx.restore();
  }

  _drawMirror(ctx, mirror, { selected, hovered, hit, timeSec }) {
    const { a, b } = getMirrorEndpoints(mirror);
    const halfLen = (mirror.length ?? 92) / 2;

    ctx.save();
    ctx.translate(mirror.x, mirror.y);

    // Selection or hover halo & 15-degree dial
    if (selected || hovered) {
      const ringR = halfLen + 14;
      ctx.strokeStyle = selected ? 'rgba(255, 253, 150, 0.75)' : 'rgba(255, 209, 102, 0.42)';
      ctx.lineWidth = selected ? 2 : 1.5;
      ctx.setLineDash(selected ? [] : [5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (selected) {
        // 24 15-degree tick marks around ring
        for (let deg = 0; deg < 360; deg += 15) {
          const rad = degToRad(deg);
          const inner = deg % 45 === 0 ? ringR - 7 : ringR - 4;
          ctx.strokeStyle = deg % 45 === 0 ? COLORS.sunlight : 'rgba(255, 209, 102, 0.45)';
          ctx.lineWidth = deg % 45 === 0 ? 2 : 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
          ctx.lineTo(Math.cos(rad) * ringR, Math.sin(rad) * ringR);
          ctx.stroke();
        }

        // Draggable handle knob
        const handleRad = degToRad(mirror.angle);
        const hx = Math.cos(handleRad) * ringR;
        const hy = Math.sin(handleRad) * ringR;
        ctx.fillStyle = COLORS.sunlight;
        ctx.strokeStyle = COLORS.bgDeep;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Stone pivot mount
    ctx.fillStyle = '#251754';
    ctx.strokeStyle = hit ? COLORS.sunlight : 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Mirror blade in world coords
    ctx.save();
    ctx.lineCap = 'round';
    if (hit || selected) {
      ctx.shadowColor = hit ? COLORS.sunlight : COLORS.goldAccent;
      ctx.shadowBlur = hit ? 16 : 10;
    }

    // Backing frame
    ctx.strokeStyle = '#3B2378';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Polished golden reflective surface
    ctx.strokeStyle = hit ? '#FFFFFF' : COLORS.goldAccent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = COLORS.sunlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    // Subtle angle indicator badge when selected or hovered
    if (selected || hovered) {
      ctx.save();
      const label = `${Math.round(mirror.angle)}°`;
      ctx.font = '700 12px Segoe UI, sans-serif';
      const w = ctx.measureText(label).width + 14;
      const bx = mirror.x - w / 2;
      const by = mirror.y - halfLen - 34 + Math.sin(timeSec * 4) * 0;
      ctx.fillStyle = 'rgba(18, 13, 36, 0.9)';
      ctx.strokeStyle = COLORS.goldAccent;
      ctx.lineWidth = 1.4;
      traceRoundedRect(ctx, bx, by, w, 21, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.sunlight;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mirror.x, by + 10.5);
      ctx.restore();
    }
  }

  _drawPrism(ctx, prism, { selected, hovered, hit, timeSec, reducedMotion }) {
    const r = prism.radius ?? 28;
    const offsets = prism.splitOffsets ?? [-30, 30];

    ctx.save();
    ctx.translate(prism.x, prism.y);

    // Selection/Hover 15-degree ring
    if (selected || hovered) {
      const ringR = r + 18;
      ctx.strokeStyle = selected ? COLORS.sunlight : 'rgba(255, 209, 102, 0.45)';
      ctx.lineWidth = selected ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      if (selected) {
        const handleRad = degToRad(prism.angle);
        ctx.fillStyle = COLORS.sunlight;
        ctx.strokeStyle = COLORS.bgDeep;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.cos(handleRad) * ringR, Math.sin(handleRad) * ringR, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Crystal glow if splitting light
    if (hit) {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.8);
      g.addColorStop(0, 'rgba(255, 253, 150, 0.65)');
      g.addColorStop(1, 'rgba(196, 181, 253, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotating crystal polygon + exit arrows
    ctx.save();
    ctx.rotate(degToRad(prism.angle));

    // Exit direction chevrons
    for (const off of offsets) {
      const rad = degToRad(off);
      const ex = Math.cos(rad) * (r + 5);
      const ey = Math.sin(rad) * (r + 5);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(rad);
      ctx.fillStyle = hit ? COLORS.sunlight : COLORS.goldAccent;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-3, -4);
      ctx.lineTo(-3, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Crystal hexagon/triangle shape
    const cGrad = ctx.createLinearGradient(-r, -r, r, r);
    cGrad.addColorStop(0, hit ? '#FFFED6' : '#9B89E6');
    cGrad.addColorStop(0.5, hit ? '#FFFD96' : '#5F43B2');
    cGrad.addColorStop(1, '#2E1A6B');
    ctx.fillStyle = cGrad;
    ctx.strokeStyle = hit ? '#FFFFFF' : COLORS.goldAccent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * (r - 2);
      const py = Math.sin(a) * (r - 2);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner prism facet lines
    ctx.strokeStyle = 'rgba(255, 254, 214, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, 0);
    ctx.lineTo(r * 0.6, -r * 0.45);
    ctx.moveTo(-r * 0.55, 0);
    ctx.lineTo(r * 0.6, r * 0.45);
    ctx.stroke();

    ctx.restore();

    if (selected || hovered) {
      const label = `${Math.round(prism.angle)}°`;
      ctx.font = '700 12px Segoe UI, sans-serif';
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(18, 13, 36, 0.9)';
      ctx.strokeStyle = COLORS.goldAccent;
      ctx.lineWidth = 1.4;
      traceRoundedRect(ctx, -w / 2, -r - 36, w, 21, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.sunlight;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, -r - 25.5);
    }

    if (!reducedMotion && hit) {
      const shimmer = 0.35 + 0.25 * Math.sin(timeSec * 5);
      ctx.strokeStyle = `rgba(255, 254, 214, ${shimmer})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawBrazier(ctx, brazier, state, timeSec, reducedMotion) {
    const r = brazier.radius ?? 28;
    const active = Boolean(state?.active);
    const status = state?.status ?? 'unlit';
    const reqPct = Math.round((brazier.requiredIntensity ?? 1) * 100);
    const recvPct = Math.round((state?.receivedIntensity ?? 0) * 100);

    ctx.save();
    ctx.translate(brazier.x, brazier.y);

    if (active) {
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, r * 2.2);
      glow.addColorStop(0, 'rgba(255, 253, 150, 0.72)');
      glow.addColorStop(0.6, 'rgba(255, 209, 102, 0.22)');
      glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Altar base
    ctx.fillStyle = active ? '#4A2C91' : '#1E1442';
    ctx.strokeStyle = active
      ? COLORS.sunlight
      : status === 'insufficient' || status === 'needs_focused'
        ? '#FFB74D'
        : 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = active ? 3 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flame or ember core
    if (active) {
      const flicker = reducedMotion ? 1 : 0.92 + Math.sin(timeSec * 9 + brazier.x) * 0.1;
      ctx.fillStyle = COLORS.goldAccent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -1, r * 0.28 * flicker, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = status === 'insufficient' || status === 'needs_focused' ? '#8C5E2A' : '#2C2152';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Intensity label pill below brazier
    let badgeText = `${reqPct}%`;
    if (brazier.requiresFocused) {
      badgeText = active ? `FOCUSED ${reqPct}%` : `FOCUS ${reqPct}%`;
    }
    if (status === 'insufficient') {
      badgeText = `${recvPct}% / ${reqPct}%`;
    } else if (status === 'needs_focused') {
      badgeText = 'NEEDS FOCUS';
    } else if (active) {
      badgeText = 'LIT';
    }

    ctx.font = '700 10.5px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = active
      ? COLORS.sunlight
      : status === 'insufficient' || status === 'needs_focused'
        ? '#FFB74D'
        : COLORS.creamSurface;
    ctx.fillText(badgeText, 0, r + 16);

    ctx.restore();
  }

  _drawFocusReceiver(ctx, receiver, state, timeSec, reducedMotion) {
    const r = receiver.radius ?? 30;
    const active = Boolean(state?.active);
    const combined = state?.combinedIntensity ?? 0;
    const required = state?.requiredIntensity ?? 1;
    const progress = Math.min(1, combined / Math.max(0.01, required));
    const outDir = angleToDir(receiver.outputAngle ?? 0);

    ctx.save();
    ctx.translate(receiver.x, receiver.y);

    if (active) {
      const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, r * 2.1);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      aura.addColorStop(0.5, 'rgba(255, 209, 102, 0.35)');
      aura.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Condenser body
    ctx.fillStyle = active ? '#492C96' : '#1E1442';
    ctx.strokeStyle = active ? '#FFFFFF' : COLORS.goldAccent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Convergence progress arc
    if (progress > 0) {
      ctx.strokeStyle = active ? COLORS.sunlight : COLORS.goldAccent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
    }

    // Output emitter lens barrel
    ctx.fillStyle = active ? '#FFFFFF' : COLORS.goldAccent;
    ctx.beginPath();
    ctx.arc(outDir.x * (r - 1), outDir.y * (r - 1), 6, 0, Math.PI * 2);
    ctx.fill();

    // Center crystal lens
    const corePulse = reducedMotion ? 1 : 1 + Math.sin(timeSec * 4) * 0.06;
    ctx.fillStyle = active ? '#FFFFFF' : 'rgba(255, 253, 150, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36 * (active ? corePulse : 1), 0, Math.PI * 2);
    ctx.fill();

    const pct = Math.round(combined * 100);
    const reqPct = Math.round(required * 100);
    const sources = state?.sourceCount ?? 0;
    const minSources = state?.minSources ?? 2;
    const statusLabel = active ? 'FOCUSED!' : `${pct}%/${reqPct}% (${sources}/${minSources})`;

    ctx.font = '700 10.5px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? COLORS.sunlight : COLORS.creamSurface;
    ctx.fillText(statusLabel, 0, r + 18);

    ctx.restore();
  }

  _drawBeams(ctx, simResult, timeSec, reducedMotion) {
    for (const seg of simResult.segments) {
      const { from, to, intensity, isFocused, branchType } = seg;

      ctx.save();
      ctx.lineCap = 'round';

      if (isFocused) {
        // Super-bright focused sunlight beam
        ctx.shadowColor = '#FFFD96';
        ctx.shadowBlur = 22;
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();

        ctx.strokeStyle = '#FFFD96';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else {
        const clamped = Math.max(0.22, Math.min(1, intensity));
        const outerW = 4 + clamped * 7;
        const innerW = 1.6 + clamped * 2.8;

        const isBranchB = branchType === 'branchB';
        const glowColor = isBranchB ? 'rgba(220, 200, 255, 0.42)' : 'rgba(255, 209, 102, 0.46)';
        const midColor = isBranchB ? '#FFF0C2' : COLORS.goldAccent;
        const coreColor = isBranchB ? '#FFFED6' : COLORS.sunlight;

        ctx.shadowColor = isBranchB ? '#D8CCFF' : COLORS.goldAccent;
        ctx.shadowBlur = 8 + clamped * 8;

        ctx.strokeStyle = glowColor;
        ctx.lineWidth = outerW;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();

        ctx.strokeStyle = midColor;
        ctx.lineWidth = innerW + 1.5;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();

        ctx.strokeStyle = coreColor;
        ctx.lineWidth = innerW;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }

      // Animated propagating light pulses along segment
      if (!reducedMotion) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.hypot(dx, dy);
        if (len > 40) {
          const speed = isFocused ? 230 : 140;
          const spacing = 75;
          const offset = (timeSec * speed) % spacing;
          for (let dist = offset; dist < len; dist += spacing) {
            const t = dist / len;
            const px = from.x + dx * t;
            const py = from.y + dy * t;
            ctx.fillStyle = isFocused ? '#FFFFFF' : '#FFFED6';
            ctx.beginPath();
            ctx.arc(px, py, isFocused ? 3.2 : 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }
  }

  _drawBeamBadges(ctx, simResult) {
    // Show subtle intensity tags on split/focused beams so intensity reduction is self-evident
    for (const seg of simResult.segments) {
      const len = Math.hypot(seg.to.x - seg.from.x, seg.to.y - seg.from.y);
      if (len < 65) continue;
      if (!seg.isFocused && seg.intensity >= 0.99 && seg.depth > 0) continue;

      const mx = (seg.from.x + seg.to.x) / 2;
      const my = (seg.from.y + seg.to.y) / 2;
      const pct = Math.round(seg.intensity * 100);
      const label = seg.isFocused ? `⚡${pct}%` : `${pct}%`;

      ctx.save();
      ctx.font = '700 10px Segoe UI, sans-serif';
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(18, 13, 36, 0.78)';
      ctx.strokeStyle = seg.isFocused ? COLORS.sunlight : 'rgba(255, 209, 102, 0.36)';
      ctx.lineWidth = 1;
      traceRoundedRect(ctx, mx - w / 2, my - 9, w, 17, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = seg.isFocused ? COLORS.sunlight : COLORS.creamSurface;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mx, my - 0.5);
      ctx.restore();
    }
  }

  _drawImpactEvents(ctx, simResult, timeSec, reducedMotion) {
    const pulse = reducedMotion ? 1 : 0.85 + Math.sin(timeSec * 8) * 0.25;

    for (const blk of simResult.obsidianBlockedEvents) {
      ctx.save();
      ctx.translate(blk.point.x, blk.point.y);
      ctx.fillStyle = 'rgba(158, 123, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 10px Segoe UI, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#E6D6FF';
      ctx.fillText('BLOCKED · NEEDS FOCUS', -12, -10);
      ctx.restore();
    }

    for (const prc of simResult.obsidianPiercedEvents) {
      ctx.save();
      ctx.translate(prc.point.x, prc.point.y);
      ctx.fillStyle = 'rgba(255, 253, 150, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawSparks(ctx, sparks) {
    for (const s of sparks) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color.replace('ALPHA', alpha.toFixed(2));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * alpha + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawVictoryCascade(ctx, sunDial, victoryGlow) {
    const cx = sunDial?.x ?? WORLD_WIDTH / 2;
    const cy = sunDial?.y ?? WORLD_HEIGHT / 2;
    const maxR = Math.max(WORLD_WIDTH, WORLD_HEIGHT) * victoryGlow;

    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    grad.addColorStop(0, `rgba(255, 254, 214, ${0.42 * victoryGlow})`);
    grad.addColorStop(0.35, `rgba(255, 253, 150, ${0.22 * victoryGlow})`);
    grad.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }
}
