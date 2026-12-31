(function (global) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensure() {
    try {
      if (!ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
    return ctx;
  }

  function tone(freq, dur, type, vol, delay, endFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.12, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, vol, delay) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(900, t0);
    flt.frequency.exponentialRampToValueAtTime(140, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.16, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(c.destination);
    src.start(t0);
  }

  function play(name, extra) {
    if (muted) return;
    if (name === 'right') {
      const pitch = 1 + Math.min(8, Number(extra) || 0) * 0.06;
      tone(523 * pitch, 0.11, 'triangle', 0.13, 0);
      tone(659 * pitch, 0.16, 'triangle', 0.13, 0.07);
    } else if (name === 'wrong') {
      tone(220, 0.16, 'sawtooth', 0.09, 0, 140);
      tone(155, 0.22, 'sawtooth', 0.09, 0.11, 95);
    } else if (name === 'nitro') {
      tone(220, 0.35, 'sawtooth', 0.11, 0, 880);
      noise(0.32, 0.10, 0.02);
    } else if (name === 'banana') {
      tone(680, 0.12, 'sine', 0.12, 0, 260);
      tone(340, 0.18, 'sine', 0.12, 0.1, 120);
      tone(500, 0.12, 'sine', 0.08, 0.22, 160);
    } else if (name === 'rocket') {
      tone(520, 0.24, 'sawtooth', 0.09, 0, 140);
      noise(0.45, 0.22, 0.18);
      tone(95, 0.36, 'triangle', 0.18, 0.18, 35);
    } else if (name === 'iceBreak') {
      tone(1800, 0.08, 'square', 0.07, 0, 900);
      tone(2400, 0.07, 'triangle', 0.08, 0.03, 1200);
    } else if (name === 'shield' || name === 'shieldReflect') {
      tone(440, 0.12, 'sine', 0.12, 0, 880);
      tone(880, 0.18, 'triangle', 0.11, 0.08, 1320);
    } else if (name === 'swap' || name === 'troll') {
      tone(320, 0.14, 'square', 0.08, 0, 740);
      tone(740, 0.14, 'square', 0.08, 0.12, 260);
    } else if (name === 'countdown') {
      tone(extra === 'go' ? 880 : 440, extra === 'go' ? 0.32 : 0.16, 'triangle', 0.14, 0);
    } else if (name === 'item') {
      tone(587, 0.09, 'triangle', 0.11, 0);
      tone(784, 0.09, 'triangle', 0.11, 0.08);
      tone(1046, 0.18, 'triangle', 0.13, 0.16);
    } else if (name === 'win') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.1));
      tone(1046, 0.45, 'triangle', 0.16, 0.42);
    }
  }

  function setMuted(v) { muted = !!v; }
  function isMuted() { return muted; }

  global.TURBO_SFX = { ensure, play, setMuted, isMuted };
})(window);
