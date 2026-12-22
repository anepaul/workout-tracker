/* Sounds and haptics. Everything is synthesised with Web Audio (no audio files).
   iOS only plays sound from an audio context unlocked during a tap, so call
   Sound.unlock() at the start of any tap that may lead to a sound. */

const NOTE = name => {
  const [, letter, accidental, octave] = name.match(/^([A-G])(#|b)?(\d)$/);
  const semis = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (semis + (Number(octave) - 4) * 12) / 12);
};

// Each sound is a list of [start seconds, note, length seconds, waveform].
const SOUNDS = {
  // Rest over: a two-tone call that rises, twice.
  getaway: [[0, 'E5', 0.18, 'triangle'], [0.18, 'B5', 0.22, 'triangle'], [0.5, 'E5', 0.18, 'triangle'], [0.68, 'B5', 0.22, 'triangle'], [0.95, 'E6', 0.35, 'sine']],
  mission: [
    [0, 'A3', 0.12, 'sawtooth'], [0.1, 'C4', 0.12, 'sawtooth'], [0.2, 'E4', 0.12, 'sawtooth'], [0.3, 'A4', 0.12, 'sawtooth'],
    [0.42, 'A2', 0.9, 'square'], [0.42, 'E4', 0.9, 'sawtooth'], [0.42, 'C5', 0.9, 'sawtooth'], [0.42, 'A5', 0.9, 'triangle']
  ],
  record: [
    [0, 'E5', 0.08, 'square'], [0.08, 'G#5', 0.08, 'square'], [0.16, 'B5', 0.08, 'square'], [0.24, 'E6', 0.5, 'triangle']
  ],
  // Shop timer sounds
  siren: [[0, 'A4', 0.3, 'sawtooth'], [0.3, 'E5', 0.3, 'sawtooth'], [0.6, 'A4', 0.3, 'sawtooth'], [0.9, 'E5', 0.4, 'sawtooth']],
  arcade: [[0, 'B5', 0.07, 'square'], [0.07, 'E6', 0.35, 'square'], [0.5, 'B5', 0.07, 'square'], [0.57, 'E6', 0.35, 'square']],
  synthbell: [[0, 'A2', 1.2, 'triangle'], [0, 'E5', 0.6, 'sine'], [0.25, 'A5', 0.6, 'sine'], [0.5, 'C#6', 0.9, 'sine']],
  promotion: [
    [0, 'C4', 0.14, 'sawtooth'], [0.14, 'E4', 0.14, 'sawtooth'], [0.28, 'G4', 0.14, 'sawtooth'], [0.42, 'C5', 0.14, 'sawtooth'],
    [0.56, 'E5', 0.14, 'sawtooth'], [0.7, 'G5', 0.14, 'sawtooth'], [0.84, 'C3', 1.1, 'square'], [0.84, 'G4', 1.1, 'sawtooth'], [0.84, 'C6', 1.1, 'triangle']
  ]
};

/** A haptic pattern, where the phone supports it (Android browsers; iPhone Safari has no vibration API). */
function buzz(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
}

const HAPTICS = { getaway: [80, 60, 80, 60, 160], siren: [200, 100, 200, 100, 200], arcade: [40, 60, 120], synthbell: [60, 200, 60], mission: [40, 60, 120], record: [30, 30, 30, 30, 90], promotion: [60, 40, 60, 40, 200] };

const Sound = {
  ctx: null,
  played: [], // names played this session, newest last (read by tests)

  unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const src = this.ctx.createBufferSource();
      src.buffer = this.ctx.createBuffer(1, 1, 22050);
      src.connect(this.ctx.destination);
      src.start(0);
    } catch (e) {}
  },

  /** Play a named sound and buzz, if sound is on. */
  play(name) {
    if (!settings.sound || !SOUNDS[name]) return;
    this.played.push(name);
    buzz(HAPTICS[name] || 50);
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (ctx.state !== 'running') ctx.resume();
      const t0 = ctx.currentTime + 0.05;
      const out = ctx.createGain();
      out.gain.value = 0.18;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      out.connect(filter);
      filter.connect(ctx.destination);
      SOUNDS[name].forEach(([start, note, length, wave]) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(NOTE(note), t0 + start);
        env.gain.setValueAtTime(0.0001, t0 + start);
        env.gain.exponentialRampToValueAtTime(1, t0 + start + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + start + length);
        osc.connect(env);
        env.connect(out);
        osc.start(t0 + start);
        osc.stop(t0 + start + length + 0.05);
      });
    } catch (e) {}
  }
};
