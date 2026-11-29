// main.js — Lullock's session loop: title, one slow rotating puzzle, three
// lulls that dim the room and quiet the drone, a short breathing cue, and
// good night. No score, no timer, no fail state, no fast action — the whole
// point is a calm wind down for an adult who plays to switch off.

import { BREATH, DIM_STEPS, LULLS_TO_SLEEP, VIEW } from './config.js';
import { LullabyAudio } from './audio.js';
import { attachInput } from './input.js';
import { allAligned, completeLull, createPuzzle, dimLevels, hintFor, tickPuzzle } from './puzzle.js';
import { drawScene } from './render.js';
import { SHOT_DELAY, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const state = createPuzzle(seed);
const audio = new LullabyAudio();
window.__lullock = { state, audio };

// ---- side panel (DOM, so the words stay crisp when the shot shrinks) ----
const panel = {
  lullMoons: document.getElementById('lull-moons'),
  hint: document.getElementById('hint'),
  dimLabel: document.getElementById('dim-label'),
  dimBar: document.getElementById('dim-bar'),
  status: document.getElementById('status'),
  begin: document.getElementById('begin'),
  sound: document.getElementById('sound'),
  again: document.getElementById('again'),
  title: document.getElementById('title-screen'),
  play: document.getElementById('play-screen'),
  breathe: document.getElementById('breathe-screen'),
  goodnight: document.getElementById('goodnight-screen'),
};

function renderPanel() {
  const moons = Array.from({ length: LULLS_TO_SLEEP }, (_, i) =>
    `<span class="moon ${i < state.lulls ? 'done' : ''}" aria-hidden="true">${i < state.lulls ? '●' : '○'}</span>`,
  ).join('');
  panel.lullMoons.innerHTML = `${moons}<span class="lull-count">${state.lulls} of ${LULLS_TO_SLEEP} lulls</span>`;
  panel.hint.textContent = hintFor(state);
  const levels = dimLevels(state);
  panel.dimLabel.textContent = levels.label;
  panel.dimBar.style.width = `${Math.round((1 - levels.brightness) * 100)}%`;
  panel.status.textContent = hintFor(state);
  const show = (el, on) => { el.hidden = !on; };
  show(panel.title, state.screen === 'title');
  show(panel.play, state.screen === 'play');
  show(panel.breathe, state.screen === 'breathe');
  show(panel.goodnight, state.screen === 'goodnight');
  document.body.style.filter = `brightness(${0.55 + 0.45 * levels.brightness})`;
  panel.sound.textContent = audio.muted ? 'Sound: off (M)' : 'Sound: on (M)';
}

function beginSession() {
  audio.start();
  state.screen = 'play';
  state.startedAt = performance.now();
  renderPanel();
}

panel.begin.addEventListener('click', beginSession);
panel.again.addEventListener('click', () => {
  const fresh = createPuzzle(seed);
  Object.assign(state, fresh);
  state.screen = 'play';
  audio.setQuiet(0);
  renderPanel();
});
panel.sound.addEventListener('click', () => {
  audio.start();
  audio.toggleMute();
  renderPanel();
});

attachInput(canvas, state, {
  onSelect: () => renderPanel(),
  onTurned: () => {
    if (state.screen !== 'play') return;
    if (allAligned(state)) {
      const lull = state.lulls;
      completeLull(state);
      audio.chime(lull);
      audio.setQuiet(state.lulls);
      renderPanel();
    }
  },
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && state.screen === 'title') beginSession();
  if (event.key === 'm' || event.key === 'M') {
    audio.start();
    audio.toggleMute();
    renderPanel();
  }
  if ((event.key === 'r' || event.key === 'R') && state.screen === 'goodnight') {
    panel.again.click();
  }
});

// ---- the frame loop ----
let last = performance.now();
let firstFrame = true;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tickPuzzle(state, dt);
  if (state.screen === 'play' && !state.staged && allAligned(state)) {
    const lull = state.lulls;
    completeLull(state);
    audio.chime(lull);
    audio.setQuiet(state.lulls);
    renderPanel();
  }
  drawScene(ctx, state, now / 1000);
  if (firstFrame) {
    firstFrame = false;
    renderPanel();
    // Staged screenshots drive the session from the URL, then hold it still.
    if (shotName) {
      stageShot(shotName, state);
      window.__lullock.shotReadyAt = performance.now() + (SHOT_DELAY[shotName] ?? 1.4) * 1000;
      window.__lullock.shot = shotName;
      renderPanel();
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
