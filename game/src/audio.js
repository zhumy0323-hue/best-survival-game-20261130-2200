// Saltwind Haven — every sound is synthesized with Web Audio, no files.
// A short noise burst for a chop, a blip for a pickup, a low thud for a
// bite, a rising howl for the night. Nothing plays until the player first
// presses a key or clicks, so browsers allow it.

export function createSounds() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', slideTo = null, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.9, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, filterFreq, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.7, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    chop() { noise(0.09, 900); tone(140, 0.08, 'triangle', 70); },
    pickup() { tone(660, 0.09, 'sine', 990); },
    craft() { tone(523, 0.12, 'sine'); tone(784, 0.16, 'sine', null, 0.09); },
    eat() { noise(0.07, 500); noise(0.07, 500, 0.12); },
    hurt() { tone(110, 0.25, 'sawtooth', 55); noise(0.18, 300); },
    howl() { tone(420, 1.1, 'sine', 780); tone(420, 0.9, 'sine', 620, 0.15); },
    dawn() { tone(392, 0.2, 'sine'); tone(523, 0.2, 'sine', null, 0.14); tone(659, 0.3, 'sine', null, 0.28); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'sine', null, i * 0.13)); },
    fire() { noise(0.25, 2400); },
  };
}
