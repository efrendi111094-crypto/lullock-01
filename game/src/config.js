// config.js — Lullock's constants: palette, geometry, dimming and breath pacing.
// One slow rotating puzzle: three rings turn around a sleeping moon; lining up
// their gaps lets the moonbeam through. Each lull dims the room and quiets the
// drone a step, until the session closes on a short breathing cue.

export const VIEW = { width: 1280, height: 480 };

export const WHEEL = {
  cx: 370,
  cy: 246,
  // Ring radii (outer, middle, inner) and band thickness.
  radii: [186, 141, 96],
  band: 26,
  // The moonbeam channel points straight up, to the waking star.
  targetAngle: -Math.PI / 2,
  // A gap counts as lined up within this many radians of the target.
  alignWindow: 0.1,
  // Inside this window the ring eases itself into place with a soft click.
  snapWindow: 0.07,
  // Gap width on each ring, in radians.
  gapWidth: 0.55,
};

// How the room dims and the drone quiets as lulls complete (lull 0..3).
export const DIM_STEPS = [
  { brightness: 1.0, drone: 0.5, stars: 0.35, label: 'the room is still awake' },
  { brightness: 0.74, drone: 0.34, stars: 0.6, label: 'the room dims a little' },
  { brightness: 0.52, drone: 0.2, stars: 0.85, label: 'the room grows dark' },
  { brightness: 0.34, drone: 0.1, stars: 1.0, label: 'almost asleep now' },
];

export const LULLS_TO_SLEEP = 3;

// Breathing cue: one slow breath in and out, three breaths, then good night.
export const BREATH = {
  inSeconds: 4,
  outSeconds: 4,
  breaths: 3,
};

export const PALETTE = {
  skyTop: '#232c52',
  skyBottom: '#0b1024',
  nightVeil: '#05070f',
  ringOuter: '#8f86c2',
  ringMiddle: '#7fa3a8',
  ringInner: '#c2a878',
  ringGlow: '#e8d9a8',
  moon: '#f2e3b3',
  moonShade: '#d9c489',
  star: '#e6e2ff',
  beam: '#f5e9c0',
  text: '#d8d4ec',
  textSoft: '#9a94bd',
  panel: 'rgba(13, 17, 38, 0.55)',
  panelBorder: 'rgba(184, 178, 224, 0.25)',
};

// How fast a ring turns from the keyboard, and how quickly a drag's spin dies.
export const TURN = {
  keySpeed: 0.55, // radians per second — deliberately unhurried
  dragDamping: 0.86, // velocity kept each frame while coasting after a drag
  snapEase: 0.16, // easing toward the target while a ring snaps into place
};

// Soft pentatonic chime notes (Hz) played when a lull completes.
export const LULL_CHIME = [523.25, 659.25, 783.99, 880.0];
