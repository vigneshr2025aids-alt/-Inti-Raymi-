import { computeViewport } from './renderer.js';
import { radToDeg, snapAngle } from './raycast.js';

export class InputController {
  constructor({
    canvas,
    getInteractiveObjects,
    getSelectedId,
    isGameplayActive,
    onSelect,
    onHover,
    onRotateTo,
    onRotateDelta,
    onCycleSelection,
    onReset,
    onTogglePause,
    onAdvanceCompletion
  }) {
    this.canvas = canvas;
    this.getInteractiveObjects = getInteractiveObjects;
    this.getSelectedId = getSelectedId;
    this.isGameplayActive = isGameplayActive;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.onRotateTo = onRotateTo;
    this.onRotateDelta = onRotateDelta;
    this.onCycleSelection = onCycleSelection;
    this.onReset = onReset;
    this.onTogglePause = onTogglePause;
    this.onAdvanceCompletion = onAdvanceCompletion;

    this.draggingId = null;
    this.dragStartedMoving = false;
    this.dragStartPointer = null;
    this.dragStartObjAngle = 0;
    this.dragStartPointerAngle = 0;
    this.activePointerId = null;

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);

    this.attach();
  }

  attach() {
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('keydown', this._onKeyDown);
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  pointerToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const vp = computeViewport(rect.width, rect.height);
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - vp.offsetX) / vp.scale,
      y: (localY - vp.offsetY) / vp.scale
    };
  }

  _findObjectAt(worldPt, isTouch = false) {
    const objects = this.getInteractiveObjects();
    const hitRadius = isTouch ? 64 : 54;
    let best = null;
    let bestDist = Infinity;

    for (const obj of objects) {
      if (obj.fixed) continue;
      const dist = Math.hypot(worldPt.x - obj.x, worldPt.y - obj.y);
      const effectiveR = Math.max(hitRadius, ((obj.length ?? 80) / 2) + (isTouch ? 20 : 12));
      if (dist <= effectiveR && dist < bestDist) {
        best = obj;
        bestDist = dist;
      }
    }
    return best;
  }

  _onPointerDown(e) {
    if (!this.isGameplayActive()) return;
    const isTouch = e.pointerType === 'touch';
    const worldPt = this.pointerToWorld(e.clientX, e.clientY);
    const hit = this._findObjectAt(worldPt, isTouch);

    if (hit) {
      this.onSelect(hit.id);
      this.draggingId = hit.id;
      this.activePointerId = e.pointerId;
      this.dragStartPointer = worldPt;
      this.dragStartObjAngle = hit.angle;
      this.dragStartPointerAngle = radToDeg(Math.atan2(worldPt.y - hit.y, worldPt.x - hit.x));
      this.dragStartedMoving = false;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures
      }
    }
  }

  _onPointerMove(e) {
    if (!this.isGameplayActive()) return;
    const worldPt = this.pointerToWorld(e.clientX, e.clientY);

    if (this.draggingId && e.pointerId === this.activePointerId) {
      const target = this.getInteractiveObjects().find((o) => o.id === this.draggingId);
      if (!target) return;

      const movedDist = Math.hypot(
        worldPt.x - this.dragStartPointer.x,
        worldPt.y - this.dragStartPointer.y
      );
      if (!this.dragStartedMoving && movedDist < 10) {
        return;
      }

      const distFromCenter = Math.hypot(worldPt.x - target.x, worldPt.y - target.y);
      if (distFromCenter > 14) {
        if (!this.dragStartedMoving) {
          this.dragStartedMoving = true;
          this.dragStartPointerAngle = radToDeg(Math.atan2(worldPt.y - target.y, worldPt.x - target.x));
          this.dragStartObjAngle = target.angle;
        }
        const curPointerAngle = radToDeg(Math.atan2(worldPt.y - target.y, worldPt.x - target.x));
        const delta = curPointerAngle - this.dragStartPointerAngle;
        const snapped = snapAngle(this.dragStartObjAngle + delta, 15);
        this.onRotateTo(target.id, snapped);
      }
      return;
    }

    const hovered = this._findObjectAt(worldPt, false);
    this.onHover(hovered ? hovered.id : null);
    this.canvas.style.cursor = hovered ? 'grab' : 'default';
  }

  _onPointerUp(e) {
    if (this.activePointerId !== null && e.pointerId === this.activePointerId) {
      this.draggingId = null;
      this.activePointerId = null;
      this.dragStartedMoving = false;
      try {
        this.canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  }

  _onWheel(e) {
    if (!this.isGameplayActive()) return;
    const worldPt = this.pointerToWorld(e.clientX, e.clientY);
    const hovered = this._findObjectAt(worldPt, false);
    const targetId = hovered?.id ?? this.getSelectedId();
    if (!targetId) return;

    e.preventDefault();
    const delta = e.deltaY > 0 ? 15 : -15;
    this.onRotateDelta(targetId, delta);
  }

  _onKeyDown(e) {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === 'Escape') {
      e.preventDefault();
      this.onTogglePause();
      return;
    }

    if (e.key === ' ' || e.code === 'Space') {
      if (this.onAdvanceCompletion()) {
        e.preventDefault();
        return;
      }
    }

    if (!this.isGameplayActive()) return;

    const key = e.key.toLowerCase();
    if (key === 'q') {
      e.preventDefault();
      this.onRotateDelta(this.getSelectedId(), -15);
    } else if (key === 'e') {
      e.preventDefault();
      this.onRotateDelta(this.getSelectedId(), 15);
    } else if (key === 'r') {
      e.preventDefault();
      this.onReset();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      this.onCycleSelection(e.shiftKey ? -1 : 1);
    }
  }
}
