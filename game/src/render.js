// render.js — draws Lullock's night scene on one canvas: the sky and its stars,
// the waking star, the three rings around the sleeping moon, the moonbeam that
// flows through their gaps when they line up, and the closing breathing cue.
// The scene dims as a soft veil over everything — never a sudden jump.

import { BREATH, PALETTE, VIEW, WHEEL } from './config.js';
import { dimLevels } from './puzzle.js';
import { mulberry32, range } from './random.js';

// Star field and drifting motes, built once per seed.
const skyCache = new Map();
function skyFor(seed) {
  if (skyCache.has(seed)) return skyCache.get(seed);
  const rng = mulberry32(seed * 31 + 5);
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: range(rng, 0, VIEW.width),
      y: range(rng, 0, VIEW.height),
      r: range(rng, 0.6, 2.1),
      twinkle: range(rng, 0, Math.PI * 2),
      speed: range(rng, 0.2, 0.7),
    });
  }
  const motes = [];
  for (let i = 0; i < 26; i += 1) {
    motes.push({
      x: range(rng, 0, VIEW.width),
      y: range(rng, 0, VIEW.height),
      r: range(rng, 1, 2.6),
      drift: range(rng, 2, 7),
      phase: range(rng, 0, Math.PI * 2),
    });
  }
  const sky = { stars, motes };
  skyCache.set(seed, sky);
  return sky;
}

function drawSky(ctx, state, t, levels) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars, brighter as the room dims.
  const sky = skyFor(state.seed);
  for (const s of sky.stars) {
    const tw = 0.55 + 0.45 * Math.sin(t * s.speed + s.twinkle);
    ctx.globalAlpha = levels.stars * tw;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // A low hill for the moon to rest over.
  ctx.fillStyle = '#0a0e20';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.quadraticCurveTo(VIEW.width * 0.3, VIEW.height - 46, VIEW.width * 0.62, VIEW.height - 18);
  ctx.quadraticCurveTo(VIEW.width * 0.85, VIEW.height - 4, VIEW.width, VIEW.height - 26);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

function drawWakingStar(ctx, state, t, levels) {
  const x = WHEEL.cx;
  const y = WHEEL.cy - WHEEL.radii[0] - 26;
  const pulse = 1 + 0.08 * Math.sin(t * 0.8);
  const r = 11 * pulse;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  glow.addColorStop(0, 'rgba(245, 233, 192, 0.85)');
  glow.addColorStop(1, 'rgba(245, 233, 192, 0)');
  ctx.globalAlpha = 0.35 + 0.45 * levels.stars;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.beam;
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 2;
    const outer = i % 2 === 0 ? r * 1.7 : r * 0.55;
    const px = x + Math.cos(a) * outer;
    const py = y + Math.sin(a) * outer;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// The moonbeam, drawn before the rings so only the lined-up gaps let it show.
function drawBeam(ctx, state) {
  if (state.beam <= 0.01) return;
  const x = WHEEL.cx;
  const top = WHEEL.cy - WHEEL.radii[0] - 26;
  const bottom = WHEEL.cy - 40;
  const grad = ctx.createLinearGradient(x, top, x, bottom);
  grad.addColorStop(0, `rgba(245, 233, 192, ${0.75 * state.beam})`);
  grad.addColorStop(1, `rgba(245, 233, 192, ${0.15 * state.beam})`);
  ctx.fillStyle = grad;
  ctx.fillRect(x - 7, top, 14, bottom - top);
  ctx.fillStyle = `rgba(255, 246, 214, ${0.5 * state.beam})`;
  ctx.fillRect(x - 2.5, top, 5, bottom - top);
}

function drawRing(ctx, ring, index, state, selected) {
  const colors = [PALETTE.ringOuter, PALETTE.ringMiddle, PALETTE.ringInner];
  const half = WHEEL.gapWidth / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = colors[index];
  ctx.globalAlpha = selected === index ? 0.95 : 0.62;
  ctx.lineWidth = WHEEL.band;
  ctx.beginPath();
  ctx.arc(WHEEL.cx, WHEEL.cy, ring.radius, ring.gapAngle + half, ring.gapAngle - half + Math.PI * 2);
  ctx.stroke();
  // Soft glow at the gap's edges, so the gap reads at a glance.
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = PALETTE.ringGlow;
  for (const side of [-half, half]) {
    const a = ring.gapAngle + side;
    const gx = WHEEL.cx + Math.cos(a) * ring.radius;
    const gy = WHEEL.cy + Math.sin(a) * ring.radius;
    ctx.beginPath();
    ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Small tick marks around the ring, so turning it is visible.
  ctx.globalAlpha = selected === index ? 0.75 : 0.35;
  ctx.strokeStyle = '#e8e4ff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i += 1) {
    const a = ring.gapAngle + (i * Math.PI * 2) / 12;
    const r1 = ring.radius - WHEEL.band / 2 + 4;
    const r2 = ring.radius + WHEEL.band / 2 - 4;
    ctx.beginPath();
    ctx.moveTo(WHEEL.cx + Math.cos(a) * r1, WHEEL.cy + Math.sin(a) * r1);
    ctx.lineTo(WHEEL.cx + Math.cos(a) * r2, WHEEL.cy + Math.sin(a) * r2);
    ctx.stroke();
  }
  // The selected ring gets a thin bright outline.
  if (selected === index) {
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = PALETTE.ringGlow;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(WHEEL.cx, WHEEL.cy, ring.radius + WHEEL.band / 2 + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawMoon(ctx, state, t) {
  const { cx, cy } = WHEEL;
  const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 120);
  glow.addColorStop(0, `rgba(242, 227, 179, ${0.28 + 0.25 * state.beam})`);
  glow.addColorStop(1, 'rgba(242, 227, 179, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();

  // Crescent: a full disc, then a bite taken out of it.
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141a38';
  ctx.beginPath();
  ctx.arc(cx + 20, cy - 12, 40, 0, Math.PI * 2);
  ctx.fill();

  // A closed eye, and a slow rise and fall as if breathing.
  const breathe = Math.sin(t * 0.5) * 1.5;
  ctx.strokeStyle = '#8a6f3f';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - 8, cy + 2 + breathe, 9, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // A small star tucked by the moon's cheek.
  ctx.fillStyle = PALETTE.beam;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(cx + 26, cy + 26, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawBreath(ctx, state) {
  const total = BREATH.inSeconds + BREATH.outSeconds;
  const elapsed = state.breathPhase * total;
  const inhaling = elapsed < BREATH.inSeconds;
  const f = inhaling ? elapsed / BREATH.inSeconds : 1 - (elapsed - BREATH.inSeconds) / BREATH.outSeconds;
  const radius = 46 + f * 108;
  const { cx, cy } = WHEEL;
  const grad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
  grad.addColorStop(0, 'rgba(232, 217, 168, 0.20)');
  grad.addColorStop(1, 'rgba(232, 217, 168, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 217, 168, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = PALETTE.text;
  ctx.font = 'italic 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(inhaling ? 'breathe in…' : '…and breathe out', cx, cy - radius - 26);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = PALETTE.textSoft;
  ctx.fillText(`breath ${Math.min(state.breathIndex + 1, BREATH.breaths)} of ${BREATH.breaths}`, cx, cy + radius + 34);
}

function drawGoodnight(ctx, state) {
  const { cx, cy } = WHEEL;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'italic 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Good night.', cx, cy + 150);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = PALETTE.textSoft;
  ctx.fillText('the puzzle is asleep too — press R to play again', cx, cy + 182);
}

// Draw one frame. t is seconds since the page opened.
export function drawScene(ctx, state, t) {
  const levels = dimLevels(state);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, state, t, levels);

  // Drifting motes, faint and slow.
  const sky = skyFor(state.seed);
  ctx.fillStyle = '#e8e4ff';
  for (const m of sky.motes) {
    const x = m.x + Math.sin(t * 0.08 + m.phase) * m.drift;
    const y = m.y + Math.cos(t * 0.06 + m.phase) * m.drift * 0.6;
    ctx.globalAlpha = 0.25 * levels.stars;
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawWakingStar(ctx, state, t, levels);
  if (state.screen !== 'breathe' && state.screen !== 'goodnight') {
    drawBeam(ctx, state);
    state.rings.forEach((ring, i) => drawRing(ctx, ring, i, state, state.screen === 'play' ? state.selected : -1));
  }
  drawMoon(ctx, state, t);

  // The night veil: the whole scene dims, smoothly, never in a jump.
  const veil = (1 - levels.brightness) * 0.88;
  if (veil > 0.005) {
    ctx.fillStyle = `rgba(5, 7, 15, ${veil})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // The closing cue is drawn over the veil, so it stays readable at the
  // dimmest point of the night.
  if (state.screen === 'breathe') drawBreath(ctx, state);
  if (state.screen === 'goodnight') drawGoodnight(ctx, state);
}
