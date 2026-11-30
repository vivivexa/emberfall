// Emberfall — audio.js
// One job: all sound, synthesised live with WebAudio. No audio files,
// no network — every effect is a few oscillators and filtered noise.

let ctx = null;
let master = null;
let fireGain = null;
let started = false;

function ensure() {
  if (started) return !!ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // Looping campfire crackle: brown-ish noise through a lowpass.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    src.connect(lp);
    lp.connect(fireGain);
    fireGain.connect(master);
    src.start();
    started = true;
    return true;
  } catch {
    return false;
  }
}

function blip(freq, dur, type, vol, slideTo) {
  if (!ensure() || !ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(master);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch { /* sound is decoration; never break the game */ }
}

function noiseBurst(dur, vol, freq) {
  if (!ensure() || !ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq || 900;
    const g = ctx.createGain();
    g.gain.value = vol || 0.25;
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start();
  } catch { /* sound is decoration */ }
}

export const Sfx = {
  // Call from the first user gesture; browsers block audio before it.
  unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
  chop() { noiseBurst(0.09, 0.3, 700); blip(140, 0.08, 'triangle', 0.18, 70); },
  swing() { noiseBurst(0.12, 0.12, 2400); },
  pickup() { blip(660, 0.09, 'sine', 0.2, 990); },
  craft() { blip(330, 0.12, 'triangle', 0.2, 495); blip(495, 0.16, 'triangle', 0.16, 660); },
  eat() { blip(520, 0.1, 'sine', 0.2, 780); },
  hurt() { blip(180, 0.25, 'sawtooth', 0.22, 60); },
  howl() { blip(420, 1.1, 'sine', 0.07, 640); blip(640, 0.9, 'sine', 0.05, 380); },
  wolfDie() { blip(300, 0.3, 'sawtooth', 0.14, 90); },
  gameOver() { blip(220, 0.8, 'triangle', 0.2, 110); blip(165, 1.2, 'triangle', 0.16, 82); },
  // 0..1: how close the player is to a lit campfire.
  setFireLevel(v) {
    if (!ctx || !fireGain) return;
    try { fireGain.gain.setTargetAtTime(v * 0.14, ctx.currentTime, 0.4); } catch { /* ignore */ }
  },
};
