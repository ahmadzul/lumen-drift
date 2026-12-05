// audio.js — every sound in Lumen Drift is synthesised with WebAudio: no
// audio files, nothing to load. A low thruster wash while the drive burns,
// a rising ping while the scanner works, a small arpeggio when a discovery
// lands, and soft clicks and coins at the Anchor. The context is created
// lazily on the first user gesture, as browsers require.

export function makeSfx() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqA, freqB, seconds, type = 'sine', gain = 0.16, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t0 + seconds);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function setThrust(on, boost) {
    if (!on) {
      if (thrustNodes) {
        const { src, g } = thrustNodes;
        g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
        try { src.stop(ctx.currentTime + 0.15); } catch { /* already stopped */ }
        thrustNodes = null;
      }
      return;
    }
    if (!ensure() || thrustNodes) return;
    const len = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = boost ? 520 : 300;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(boost ? 0.11 : 0.07, ctx.currentTime + 0.1);
    src.connect(filter).connect(g).connect(master);
    src.start();
    thrustNodes = { src, g };
  }

  return {
    unlock: () => ensure(),
    setThrust,
    blip: () => tone(660, 660, 0.07, 'triangle', 0.1),
    coin: () => { tone(880, 880, 0.07, 'square', 0.06); tone(1320, 1320, 0.1, 'square', 0.05, 0.06); },
    scanStart: () => tone(320, 940, 0.5, 'sine', 0.07),
    scanTick: () => tone(1180, 1180, 0.05, 'sine', 0.05),
    discovery: () => { tone(523, 523, 0.14, 'triangle', 0.12); tone(659, 659, 0.14, 'triangle', 0.12, 0.1); tone(784, 784, 0.22, 'triangle', 0.12, 0.2); tone(1046, 1046, 0.3, 'sine', 0.1, 0.3); },
    harvest: () => { tone(196, 130, 0.12, 'square', 0.07); tone(262, 196, 0.12, 'square', 0.06, 0.09); },
    dock: () => { tone(146, 98, 0.18, 'triangle', 0.14); tone(392, 392, 0.12, 'sine', 0.07, 0.12); },
    alarm: () => tone(220, 180, 0.25, 'sawtooth', 0.06),
  };
}
