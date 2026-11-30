// Emberfall — player.js
// One job: the survivor — movement, health, hunger, and the axe swing.

import { CFG } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y,
    r: CFG.playerRadius,
    hp: 100,
    hunger: 100,
    facing: -Math.PI / 2, // up
    moving: false,
    walkPhase: 0,
    swingT: 0, // seconds left of the axe swing, 0 = not swinging
    swingHitDone: false,
    wood: 0,
    stone: 0,
    berries: 0,
    torches: 0,
    torchLit: false,
    hurtFlash: 0,
    dead: false,
  };
}

export function updatePlayer(state, dt) {
  const p = state.player;
  if (p.dead || state.mode !== 'playing') return;

  // Movement: WASD or arrows. Normalised so diagonals are not faster.
  let mx = 0;
  let my = 0;
  const k = state.keys;
  if (k['arrowleft'] || k['a']) mx -= 1;
  if (k['arrowright'] || k['d']) mx += 1;
  if (k['arrowup'] || k['w']) my -= 1;
  if (k['arrowdown'] || k['s']) my += 1;
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
    p.walkPhase += dt * 11;
    const nx = p.x + mx * CFG.playerSpeed * dt;
    const ny = p.y + my * CFG.playerSpeed * dt;
    // Stay in the world and out of the lake (wade at the shore instead).
    p.x = Math.max(24, Math.min(state.world.w - 24, nx));
    p.y = Math.max(24, Math.min(state.world.h - 24, ny));
    if (state.world && inLakeShallow(state, p.x, p.y)) {
      p.x -= mx * CFG.playerSpeed * dt;
      p.y -= my * CFG.playerSpeed * dt;
    }
  }

  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // Hunger drains; starving drains health. A campfire heals the fed.
  p.hunger = Math.max(0, p.hunger - CFG.hungerDrainPerSecond * dt);
  if (p.hunger <= 0) {
    p.hp -= CFG.starveDamagePerSecond * dt;
  } else if (p.hunger > 40 && nearCampfire(state, 150)) {
    p.hp = Math.min(100, p.hp + CFG.campfireRegenPerSecond * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    state.mode = 'over';
  }
}

function inLakeShallow(state, x, y) {
  const lake = state.world.lake;
  const dx = (x - lake.x) / (lake.rx - 26);
  const dy = (y - lake.y) / (lake.ry - 26);
  return dx * dx + dy * dy < 1;
}

export function nearCampfire(state, radius) {
  for (const f of state.campfires) {
    if (Math.hypot(f.x - state.player.x, f.y - state.player.y) < radius) return true;
  }
  return false;
}

export function hurtPlayer(state, dmg, fromX, fromY) {
  const p = state.player;
  if (p.dead || p.hurtFlash > 0.4) return; // brief invulnerability after a hit
  p.hp -= dmg;
  p.hurtFlash = 0.6;
  // Knockback away from the attacker.
  const d = Math.max(1, Math.hypot(p.x - fromX, p.y - fromY));
  p.x += ((p.x - fromX) / d) * 22;
  p.y += ((p.y - fromY) / d) * 22;
  p.x = Math.max(24, Math.min(state.world.w - 24, p.x));
  p.y = Math.max(24, Math.min(state.world.h - 24, p.y));
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    state.mode = 'over';
  }
}

export function startSwing(state) {
  const p = state.player;
  if (p.swingT > 0 || p.dead || state.mode !== 'playing') return false;
  p.swingT = CFG.swingSeconds;
  p.swingHitDone = false;
  return true;
}
