// Emberfall — threat.js
// One job: the wolves — spawning at nightfall, stalking the player,
// biting, fleeing from fire and from a swung axe.

import { CFG } from './config.js';
import { fenceBlocks } from './craft.js';
import { hurtPlayer } from './player.js';

export function spawnWolves(state) {
  const p = state.player;
  const target = CFG.wolfSpawnPerNight + Math.min(2, state.day - 1);
  const alive = state.wolves.filter((w) => !w.dead).length;
  for (let i = alive; i < target; i++) {
    // Spawn at a random edge point far from the player.
    const edge = i % 4;
    let x;
    let y;
    if (edge === 0) { x = 60 + (i * 613) % (state.world.w - 120); y = 60; }
    else if (edge === 1) { x = 60 + (i * 613) % (state.world.w - 120); y = state.world.h - 60; }
    else if (edge === 2) { x = 60; y = 60 + (i * 457) % (state.world.h - 120); }
    else { x = state.world.w - 60; y = 60 + (i * 457) % (state.world.h - 120); }
    if (Math.hypot(x - p.x, y - p.y) < 500) continue;
    state.wolves.push({
      x, y, hp: CFG.wolfHealth, dead: false, fade: 1,
      biteCooldown: 0, fleeing: false, walkPhase: i * 1.7,
      howled: false,
    });
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.dead) {
      w.fade = Math.max(0, (w.fade || 1) - dt * 1.5);
      continue;
    }
    w.walkPhase += dt * 8;
    if (w.biteCooldown > 0) w.biteCooldown -= dt;

    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const toPlayer = Math.atan2(p.y - w.y, p.x - w.x);

    // A wolf will not step into campfire light, and flees when hurt bad.
    const nearFire = state.campfires.some(
      (f) => Math.hypot(f.x - w.x, f.y - w.y) < CFG.campfireRepelRadius,
    );
    const torchNear = p.torchLit && d < CFG.torchLightRadius * 0.8;

    let speed = 0;
    let dir = toPlayer;
    if (w.fleeing || (nearFire && d > 90) || (torchNear && d < 70)) {
      speed = CFG.wolfSpeed * 1.15;
      dir = toPlayer + Math.PI; // run away
      if (d > 520) { w.fleeing = false; w.hp = CFG.wolfHealth; }
    } else if (d > 34) {
      speed = d > 260 ? CFG.wolfStalkSpeed : CFG.wolfSpeed;
    }

    if (speed > 0) {
      let nx = w.x + Math.cos(dir) * speed * dt;
      let ny = w.y + Math.sin(dir) * speed * dt;
      // Fences block wolves: slide along them instead of crossing.
      if (fenceBlocks(state, nx, ny, 14)) {
        nx = w.x + Math.cos(dir + 0.9) * speed * dt;
        ny = w.y + Math.sin(dir + 0.9) * speed * dt;
        if (fenceBlocks(state, nx, ny, 14)) { nx = w.x; ny = w.y; }
      }
      w.x = Math.max(20, Math.min(state.world.w - 20, nx));
      w.y = Math.max(20, Math.min(state.world.h - 20, ny));
    }

    // Bite when close, on a cooldown.
    if (d < 36 && w.biteCooldown <= 0 && !p.dead) {
      hurtPlayer(state, CFG.wolfBite, w.x, w.y);
      w.biteCooldown = CFG.wolfBiteCooldown;
      state.stats.bites += 1;
    }
  }
  state.wolves = state.wolves.filter((w) => !w.dead || w.fade > 0);
}
