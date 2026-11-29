// input.js — pointer and keyboard play. Drag a ring to turn it slowly; the
// ring under the pointer is the one that turns. Keys 1/2/3 pick a ring and the
// arrow keys turn it at a gentle pace. Nothing here is fast: a drag's spin
// coasts down, and a ring never jumps.

import { TURN, WHEEL } from './config.js';
import { angleDifference, turnRing } from './puzzle.js';

function ringAtPoint(state, x, y) {
  const dx = x - WHEEL.cx;
  const dy = y - WHEEL.cy;
  const r = Math.hypot(dx, dy);
  let best = -1;
  let bestD = Infinity;
  state.rings.forEach((ring, i) => {
    const d = Math.abs(r - ring.radius);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  // Only grab a ring when the pointer is close to one of its bands.
  return bestD < WHEEL.band ? best : -1;
}

function pointerAngle(x, y) {
  return Math.atan2(y - WHEEL.cy, x - WHEEL.cx);
}

export function attachInput(canvas, state, hooks) {
  let dragging = -1;
  let lastAngle = 0;
  let lastMoveAt = 0;
  let moved = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (state.screen !== 'play') return;
    const p = canvasPoint(event);
    const ring = ringAtPoint(state, p.x, p.y);
    if (ring === -1) return;
    dragging = ring;
    state.selected = ring;
    lastAngle = pointerAngle(p.x, p.y);
    lastMoveAt = performance.now();
    moved = false;
    state.rings[ring].spin = 0;
    canvas.setPointerCapture(event.pointerId);
    hooks.onSelect(ring);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (dragging === -1) return;
    const p = canvasPoint(event);
    const angle = pointerAngle(p.x, p.y);
    const now = performance.now();
    const delta = angleDifference(angle, lastAngle);
    // A slow drag: clamp each step so a wild flick never spins the wheel.
    const clamped = Math.max(-0.12, Math.min(0.12, delta));
    turnRing(state, dragging, clamped);
    const dt = Math.max(1, now - lastMoveAt) / 1000;
    state.rings[dragging].spin = clamped / dt;
    lastAngle = angle;
    lastMoveAt = now;
    moved = true;
  });

  function endDrag() {
    if (dragging === -1) return;
    // Keep a little of the drag's spin so the ring coasts to a stop.
    state.rings[dragging].spin *= 0.35;
    dragging = -1;
    if (moved) hooks.onTurned();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      state.selected = Number(event.key) - 1;
      hooks.onSelect(state.selected);
      return;
    }
    if (state.screen !== 'play') return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      turnRing(state, state.selected, dir * TURN.keySpeed * 0.12);
      hooks.onTurned();
    }
  });

  return {
    isDragging: () => dragging !== -1,
  };
}
