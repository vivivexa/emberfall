// Emberfall — gather.js
// One job: turning the world into resources — chop trees, mine rocks,
// pick berries — and what the axe swing hits.

import { CFG } from './config.js';
import { nearestGatherable } from './world.js';

export function addToast(state, text) {
  state.toasts.push({ text, t: 0 });
  if (state.toasts.length > 5) state.toasts.shift();
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#fff', t: 0 });
}

export function addParticles(state, x, y, n, colors, speed) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.7;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * (speed || 90) * (0.5 + (i % 3) * 0.3),
      vy: Math.sin(a) * (speed || 90) * (0.5 + (i % 3) * 0.3) - 40,
      t: 0, life: 0.5 + (i % 4) * 0.12,
      color: colors[i % colors.length],
      size: 3 + (i % 3),
    });
  }
}

// The axe swing, resolved at the middle of the swing: hits the nearest
// resource in range and arc first, else the nearest wolf in range and arc.
export function resolveSwing(state) {
  const p = state.player;
  if (p.swingHitDone) return;
  p.swingHitDone = true;
  const found = nearestGatherable(state.world, p.x, p.y, CFG.gatherRange + 14);
  if (found) {
    const ang = Math.atan2(found.item.y - p.y, found.item.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CFG.axeArc) {
      hitResource(state, found);
      return;
    }
  }
  for (const w of state.wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > CFG.axeRange + 10) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CFG.axeArc) {
      w.hp -= CFG.axeDamage;
      addParticles(state, w.x, w.y, 6, ['#ff5a4e', '#ffd166'], 110);
      addFloat(state, w.x, w.y - 20, `-${CFG.axeDamage}`, '#ff8a7a');
      if (w.hp <= 0) {
        w.dead = true;
        w.fade = 0;
        addToast(state, 'Wolf driven off! +2 berries scavenged');
        p.berries += 2;
        state.stats.wolvesDriven += 1;
      } else if (w.hp <= CFG.wolfFleeHealth) {
        w.fleeing = true;
      }
      return;
    }
  }
}

function hitResource(state, found) {
  const p = state.player;
  const { kind, item } = found;
  if (kind === 'tree') {
    item.hp -= 1;
    addParticles(state, item.x, item.y - 20, 7, ['#8a6b45', '#c9a86a', '#5d8a3c'], 100);
    if (item.hp <= 0) {
      item.alive = false;
      p.wood += CFG.treeWood;
      state.stats.wood += CFG.treeWood;
      addFloat(state, item.x, item.y - 46, `+${CFG.treeWood} wood`, '#ffd166');
      addToast(state, `Chopped a tree (+${CFG.treeWood} wood)`);
    }
  } else if (kind === 'rock') {
    item.hp -= 1;
    addParticles(state, item.x, item.y - 8, 7, ['#9aa0a8', '#cfd3d8'], 90);
    if (item.hp <= 0) {
      item.alive = false;
      p.stone += CFG.rockStone;
      state.stats.stone += CFG.rockStone;
      addFloat(state, item.x, item.y - 30, `+${CFG.rockStone} stone`, '#cfd3d8');
      addToast(state, `Mined a rock (+${CFG.rockStone} stone)`);
    }
  } else if (kind === 'bush') {
    item.berries = 0;
    item.regrow = CFG.bushRegrowSeconds;
    p.berries += CFG.bushBerries;
    state.stats.berries += CFG.bushBerries;
    addParticles(state, item.x, item.y - 10, 8, ['#e84a5f', '#7bc96f'], 80);
    addFloat(state, item.x, item.y - 26, `+${CFG.bushBerries} berries`, '#ff8fa3');
    addToast(state, `Picked berries (+${CFG.bushBerries})`);
  }
}

export function eatBerry(state) {
  const p = state.player;
  if (p.berries <= 0 || p.hunger >= 100 || p.dead) return false;
  p.berries -= 1;
  p.hunger = Math.min(100, p.hunger + CFG.berryHunger);
  addFloat(state, p.x, p.y - 30, `+${CFG.berryHunger} hunger`, '#ff8fa3');
  return true;
}

// Bushes regrow their berries after a while.
export function updateRegrow(state, dt) {
  for (const b of state.world.bushes) {
    if (b.berries <= 0 && b.regrow > 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = CFG.bushBerries;
    }
  }
}
