// shots.js — staged scenes for the screenshots (?shot=start|settle|dim|breathe).
// Each one sets up the real game — the real rings, the real dimming — at a
// moment a short session really reaches, so the frame is what playing looks
// like. The cover (start) shows the puzzle mid-turn, bright and readable.

import { WHEEL } from './config.js';
import { scrambleRings } from './puzzle.js';

// Seconds the capture script waits after staging before shooting.
export const SHOT_DELAY = { start: 1.4, settle: 1.6, dim: 1.6, breathe: 1.8 };

export function stageShot(name, state) {
  state.screen = 'play';
  state.beam = 0;
  state.staged = true;
  if (name === 'start') {
    // Opening: bright room, rings turned but not yet lined up — one gap close
    // to the star, so the cover shows the puzzle mid-turn, alive.
    scrambleRings(state);
    state.rings[0].gapAngle = WHEEL.targetAngle + 0.55;
    state.rings[1].gapAngle = WHEEL.targetAngle - 1.1;
    state.rings[2].gapAngle = WHEEL.targetAngle + 1.9;
    state.selected = 0;
    state.lulls = 0;
    state.dimTarget = 0;
    state.dim = 0;
    return;
  }
  if (name === 'settle') {
    // Just after the first lull: the beam is flowing, the room a little dimmer.
    state.rings.forEach((ring) => { ring.gapAngle = WHEEL.targetAngle; });
    state.lulls = 1;
    state.dimTarget = 1;
    state.dim = 1;
    state.beam = 0.9;
    state.selected = 1;
    return;
  }
  if (name === 'dim') {
    // Deep into the night: two lulls done, the room dark, the stars bright,
    // the rings drifting again for the last lull.
    scrambleRings(state);
    state.rings[0].gapAngle = WHEEL.targetAngle + 0.3;
    state.rings[1].gapAngle = WHEEL.targetAngle - 0.5;
    state.lulls = 2;
    state.dimTarget = 2;
    state.dim = 2;
    state.beam = 0.25;
    state.selected = 2;
    return;
  }
  // breathe: the closing cue, mid-inhale, the room at its dimmest.
  state.lulls = 3;
  state.dimTarget = 3;
  state.dim = 3;
  state.screen = 'breathe';
  state.breathIndex = 0;
  state.breathPhase = 0.2; // mid-inhale when the shutter falls
}
