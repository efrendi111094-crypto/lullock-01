// audio.js — Lullock's sound, all synthesized in the browser: a low two-note
// drone that slowly quiets as the room dims, a soft chime when a lull
// completes, and a faint tick when a ring settles into place. No audio files,
// no network. The context only starts after the player's first gesture.

import { DIM_STEPS, LULL_CHIME } from './config.js';

export class LullabyAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.droneGain = null;
    this.muted = false;
    this.started = false;
  }

  // Begin the drone. Safe to call from a click or key press only.
  start() {
    if (this.started) {
      if (this.context && this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.context.destination);

    // Two low sines, slightly detuned, breathing slowly through a tremolo.
    this.droneGain = this.context.createGain();
    this.droneGain.gain.value = DIM_STEPS[0].drone;
    const lowpass = this.context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 420;
    this.droneGain.connect(lowpass);
    lowpass.connect(this.master);
    for (const freq of [110, 164.81]) {
      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(this.droneGain);
      osc.start();
    }
    const lfo = this.context.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.context.createGain();
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(this.droneGain.gain);
    lfo.start();
    this.started = true;
  }

  // Follow the dimming: quieter with every lull. level is a lull index 0..3.
  setQuiet(level) {
    if (!this.context || !this.droneGain) return;
    const target = DIM_STEPS[Math.min(level, DIM_STEPS.length - 1)].drone;
    this.droneGain.gain.linearRampToValueAtTime(target, this.context.currentTime + 2.5);
  }

  // A soft rising chime when a lull completes.
  chime(lullIndex) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const notes = LULL_CHIME.slice(0, 2 + lullIndex);
    notes.forEach((freq, i) => {
      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.context.createGain();
      const start = now + i * 0.35;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.8);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 3);
    });
  }

  // A faint wooden tick when a ring snaps into its gap.
  tick() {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 392;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.context) {
      this.master.gain.linearRampToValueAtTime(
        this.muted ? 0 : 1,
        this.context.currentTime + 0.4,
      );
    }
    return this.muted;
  }
}
