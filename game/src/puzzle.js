// puzzle.js — the rotating puzzle itself: three rings around a sleeping moon.
// Each ring carries one gap. Turn the rings until all three gaps line up under
// the waking star and the moonbeam reaches the moon: one lull. The rings then
// drift to new places and the room dims a step. Three lulls, then sleep.

import { BREATH, DIM_STEPS, LULLS_TO_SLEEP, TURN, WHEEL } from './config.js';
import { mulberry32, range } from './random.js';

// Smallest signed angle between two angles, in (-PI, PI].
export function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

export function createPuzzle(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    screen: 'title', // title | play | breathe | goodnight
    rings: WHEEL.radii.map((radius, i) => ({
      radius,
      // Each ring turns as a whole; its gap sits at this angle.
      gapAngle: range(rng, 0, Math.PI * 2),
      spin: 0, // coasting velocity after a drag, radians per second
      snapping: false,
    })),
    selected: 0, // which ring the keyboard turns (0 outer, 1 middle, 2 inner)
    lulls: 0,
    beam: 0, // 0..1, how strongly the moonbeam is flowing
    dim: 0, // current dim amount, eases toward dimTarget
    dimTarget: 0,
    breathIndex: 0, // which slow breath the cue is on (0..2)
    breathPhase: 0, // 0..1 through one in-and-out breath
    startedAt: 0,
    message: '',
    messageAt: 0,
    // Set by shots.js: a staged screenshot holds its moment still instead of
    // letting the loop complete another lull from the lined-up gaps.
    staged: false,
  };
  scrambleRings(state, rng);
  return state;
}

// Move every ring's gap somewhere new, never already lined up.
export function scrambleRings(state, rng) {
  const draw = rng || mulberry32(state.seed + state.lulls * 101 + 7);
  for (const ring of state.rings) {
    let angle = range(draw, 0, Math.PI * 2);
    let guard = 0;
    while (Math.abs(angleDifference(angle, WHEEL.targetAngle)) < 0.9 && guard < 20) {
      angle = range(draw, 0, Math.PI * 2);
      guard += 1;
    }
    ring.gapAngle = angle;
    ring.spin = 0;
    ring.snapping = false;
  }
}

// How far one ring's gap is from the moonbeam channel, in radians.
export function gapError(state, index) {
  return angleDifference(state.rings[index].gapAngle, WHEEL.targetAngle);
}

export function ringAligned(state, index) {
  return Math.abs(gapError(state, index)) < WHEEL.alignWindow;
}

export function allAligned(state) {
  return state.rings.every((_, i) => ringAligned(state, i));
}

// Turn one ring by delta radians (drag or keys). Returns true if it snapped.
export function turnRing(state, index, delta) {
  const ring = state.rings[index];
  ring.gapAngle += delta;
  ring.snapping = false;
  if (Math.abs(gapError(state, index)) < WHEEL.snapWindow) {
    ring.snapping = true;
    return true;
  }
  return false;
}

// Ease rings that are close to the channel into exact place.
export function settleSnaps(state) {
  let snapped = false;
  state.rings.forEach((ring, i) => {
    if (ring.snapping || Math.abs(gapError(state, i)) < WHEEL.snapWindow) {
      ring.gapAngle += angleDifference(WHEEL.targetAngle, ring.gapAngle) * TURN.snapEase;
      if (Math.abs(gapError(state, i)) < 0.004) {
        ring.gapAngle = WHEEL.targetAngle;
        ring.snapping = false;
        snapped = true;
      } else {
        ring.snapping = true;
      }
    }
  });
  return snapped;
}

// One lull completes: count it, dim the room a step, scramble for the next.
export function completeLull(state) {
  state.lulls += 1;
  state.beam = 1;
  state.dimTarget = Math.min(state.lulls, DIM_STEPS.length - 1);
  if (state.lulls >= LULLS_TO_SLEEP) {
    state.screen = 'breathe';
    state.breathIndex = 0;
    state.breathPhase = 0;
  } else {
    scrambleRings(state);
  }
}

// Advance timers: coasting spins, the beam fading, the dim easing, the breath.
export function tickPuzzle(state, dt) {
  // Coasting after a drag, dying away gently.
  for (const ring of state.rings) {
    if (Math.abs(ring.spin) > 0.001) {
      ring.gapAngle += ring.spin * dt;
      ring.spin *= Math.pow(TURN.dragDamping, dt * 60);
    }
  }
  settleSnaps(state);
  // The beam lingers a while after a lull, then fades.
  if (state.screen === 'play' && state.beam > 0) {
    state.beam = Math.max(0, state.beam - dt * 0.25);
  }
  // The dim eases toward its target over a couple of seconds — never a jump.
  state.dim += (state.dimTarget - state.dim) * Math.min(1, dt * 0.8);
  if (Math.abs(state.dimTarget - state.dim) < 0.002) state.dim = state.dimTarget;
  // The breathing cue: one slow breath lasts inSeconds + outSeconds.
  if (state.screen === 'breathe') {
    const breathSeconds = BREATH.inSeconds + BREATH.outSeconds;
    state.breathPhase += dt / breathSeconds;
    if (state.breathPhase >= 1) {
      state.breathPhase = 0;
      state.breathIndex += 1;
      if (state.breathIndex >= BREATH.breaths) {
        state.screen = 'goodnight';
      }
    }
  }
}

// Brightness / drone / star levels for the current dim amount.
export function dimLevels(state) {
  const a = DIM_STEPS[Math.floor(state.dim)] || DIM_STEPS[0];
  const b = DIM_STEPS[Math.min(Math.ceil(state.dim), DIM_STEPS.length - 1)];
  const f = state.dim - Math.floor(state.dim);
  const mix = (x, y) => x + (y - x) * f;
  return {
    brightness: mix(a.brightness, b.brightness),
    drone: mix(a.drone, b.drone),
    stars: mix(a.stars, b.stars),
    label: DIM_STEPS[Math.round(state.dim)].label,
  };
}

// The hint line for the side panel, for the screen the player is on.
export function hintFor(state) {
  if (state.screen === 'title') return 'Drag a ring to turn it — slowly. Line up the three gaps under the star, and the moonbeam will find the moon.';
  if (state.screen === 'breathe') {
    const phase = state.breathPhase * (BREATH.inSeconds + BREATH.outSeconds);
    return phase < BREATH.inSeconds
      ? `Breathe in… (${state.breathIndex + 1} of ${BREATH.breaths})`
      : `…and breathe out (${state.breathIndex + 1} of ${BREATH.breaths})`;
  }
  if (state.screen === 'goodnight') return 'Good night. The puzzle is asleep too.';
  if (state.lulls === 0) return 'Turn the rings until the three gaps meet under the star. There is no hurry — nothing here can be failed.';
  if (state.lulls === 1) return 'One lull done. The room dims a little. The rings have drifted — turn them again, gently.';
  return 'Two lulls done. One more, and the night will be ready for sleep.';
}
