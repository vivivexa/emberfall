// Emberfall — shots.js
// One job: stage the four screenshot scenes. Each scene sets an exact,
// deterministic state — time of day, player, wolves, inventory, weather —
// and freezes time, so a headless screenshot always renders the same frame.

import { CFG } from './config.js';

function treeNear(state, x, y) {
  let best = null;
  let bestD = 1e9;
  for (const t of state.world.trees) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

function placeWolf(state, x, y, phase) {
  state.wolves.push({
    x, y, hp: CFG.wolfHealth, dead: false, fade: 1,
    biteCooldown: 0, fleeing: false, walkPhase: phase, howled: true,
  });
}

function resetScene(state, animTime) {
  state.wolves = [];
  state.fences = [];
  state.campfires = [{ x: 700, y: 860, lit: true, flick: 0 }];
  state.particles = [];
  state.floats = [];
  state.toasts = [];
  state.weather = 'clear';
  state.craftOpen = false;
  state.craftPanelPos = undefined;
  state.animTime = animTime;
  state.shotMode = true;
}

export function applyShot(state, name) {
  const p = state.player;
  if (name === 'day-gather') {
    // 1-day-gather.jpg (COVER): bright day, chopping a tree by the campfire.
    resetScene(state, 12.0);
    state.time = 60;
    state.day = 1;
    p.x = 830; p.y = 960;
    p.hp = 100; p.hunger = 82;
    p.wood = 6; p.stone = 4; p.berries = 3;
    p.facing = Math.atan2(900 - 960, 880 - 830);
    p.swingT = 0.14;
    const tree = treeNear(state, 880, 900);
    if (tree) { tree.hp = 1; tree.x = 880; tree.y = 900; }
    state.campfires.push({ x: 700, y: 860, lit: true, flick: 0 });
    state.particles.push(
      { x: 868, y: 884, vx: 40, vy: -30, t: 0.2, life: 0.6, color: '#c9a86a', size: 4 },
      { x: 876, y: 892, vx: -30, vy: -50, t: 0.15, life: 0.6, color: '#8a6b45', size: 4 },
      { x: 872, y: 880, vx: 10, vy: -60, t: 0.25, life: 0.6, color: '#5d8a3c', size: 3 },
    );
    state.floats.push({ x: 880, y: 850, text: '+3 wood', color: '#ffd166', t: 0.3 });
    state.toasts.push({ text: 'Chopped a tree (+3 wood)', t: 1 });
  } else if (name === 'night-wolves') {
    // 2-night-wolves.jpg: deep night, three wolves closing in on the torchlight.
    resetScene(state, 3.0);
    state.time = 210;
    state.day = 1;
    p.x = 760; p.y = 940;
    p.hp = 64; p.hunger = 22;
    p.wood = 8; p.stone = 5; p.berries = 1;
    p.torches = 1; p.torchLit = true;
    p.facing = Math.atan2(-120, 150);
    placeWolf(state, 610, 860, 0.4);
    placeWolf(state, 920, 800, 1.9);
    placeWolf(state, 850, 1120, 3.1);
    state.campfires.push({ x: 700, y: 860, lit: true, flick: 0 });
    state.toasts.push({ text: 'Wolves hunt at night — stay near the fire', t: 1 });
  } else if (name === 'crafting') {
    // 3-crafting.jpg: the craft panel open, fences already raised by the fire.
    resetScene(state, 8.0);
    state.time = 120;
    state.day = 1;
    p.x = 780; p.y = 950;
    p.hp = 100; p.hunger = 74;
    p.wood = 9; p.stone = 6; p.berries = 5;
    p.facing = -Math.PI / 2;
    state.fences.push(
      { x: 700, y: 800, angle: 0 },
      { x: 770, y: 800, angle: 0 },
      { x: 840, y: 830, angle: 0.6 },
    );
    state.campfires.push({ x: 700, y: 860, lit: true, flick: 0 });
    state.craftOpen = true;
    state.craftPanelPos = 'left';
    state.selected = 0;
  } else if (name === 'dusk-storm') {
    // 4-dusk-storm.jpg: rain at dusk, a wolf on the survivor's heels.
    resetScene(state, 5.0);
    state.time = 165;
    state.day = 1;
    state.weather = 'rain';
    p.x = 880; p.y = 1000;
    p.hp = 80; p.hunger = 45;
    p.wood = 11; p.stone = 3; p.berries = 2;
    p.torches = 1; p.torchLit = true;
    p.facing = Math.atan2(860 - 1000, 700 - 880);
    p.moving = true;
    p.walkPhase = 2.2;
    placeWolf(state, 1020, 1075, 1.2);
    state.campfires.push({ x: 700, y: 860, lit: true, flick: 0 });
    state.toasts.push({ text: 'Dusk rain — run for the fire!', t: 1 });
  }
  updateCamera(state);
}

export function updateCamera(state) {
  const p = state.player;
  const cam = state.camera;
  cam.x = Math.max(0, Math.min(state.world.w - CFG.viewW, p.x - CFG.viewW / 2));
  cam.y = Math.max(0, Math.min(state.world.h - CFG.viewH, p.y - CFG.viewH / 2));
}
