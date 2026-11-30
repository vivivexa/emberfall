// Emberfall — daynight.js
// One job: the day/night cycle — how bright it is, what phase it is,
// and what the clock in the HUD reads.

import { CFG } from './config.js';

// 0.0 = pitch dark, 1.0 = full day.
export function daylightAt(t) {
  const { dayEnd, duskEnd, nightEnd, cycleSeconds } = CFG;
  const s = ((t % cycleSeconds) + cycleSeconds) % cycleSeconds;
  if (s < dayEnd) return 1;
  if (s < duskEnd) return 1 - (0.88 * (s - dayEnd)) / (duskEnd - dayEnd);
  if (s < nightEnd) return 0.12;
  return 0.12 + (0.88 * (s - nightEnd)) / (cycleSeconds - nightEnd);
}

export function isNight(t) {
  const s = ((t % CFG.cycleSeconds) + CFG.cycleSeconds) % CFG.cycleSeconds;
  return s >= CFG.duskEnd && s < CFG.nightEnd;
}

export function phaseName(t) {
  const s = ((t % CFG.cycleSeconds) + CFG.cycleSeconds) % CFG.cycleSeconds;
  if (s < CFG.dayEnd) return 'Day';
  if (s < CFG.duskEnd) return 'Dusk';
  if (s < CFG.nightEnd) return 'Night';
  return 'Dawn';
}

// The clock starts at 06:00 and runs 24h per cycle.
export function clockString(t) {
  const s = ((t % CFG.cycleSeconds) + CFG.cycleSeconds) % CFG.cycleSeconds;
  const minutes = Math.floor((s / CFG.cycleSeconds) * 24 * 60 + 6 * 60) % (24 * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

// Warm dusk tint strength 0..1 (peaks mid-dusk).
export function duskGlow(t) {
  const s = ((t % CFG.cycleSeconds) + CFG.cycleSeconds) % CFG.cycleSeconds;
  if (s < CFG.dayEnd - 20 || s > CFG.duskEnd + 10) return 0;
  const mid = (CFG.dayEnd + CFG.duskEnd) / 2;
  return Math.max(0, 1 - Math.abs(s - mid) / 30);
}
