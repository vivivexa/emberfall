// Emberfall — main.js
// One job: wire everything together — state, the game loop, input actions,
// day rollover, wolf spawning, and the staged screenshot scenes.

import { CFG } from './config.js';
import { generateWorld, nearestGatherable } from './world.js';
import { createPlayer, updatePlayer, startSwing } from './player.js';
import { resolveSwing, eatBerry, updateRegrow, addToast } from './gather.js';
import { craft } from './craft.js';
import { spawnWolves, updateWolves } from './threat.js';
import { render } from './render.js';
import { drawHUD, drawTitle, drawGameOver, drawPaused } from './hud.js';
import { bindInput } from './input.js';
import { Sfx } from './audio.js';
import { applyShot, updateCamera } from './shots.js';
import { daylightAt, isNight } from './daynight.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.viewW;
canvas.height = CFG.viewH;

const lightCanvas = document.createElement('canvas');
lightCanvas.width = CFG.viewW;
lightCanvas.height = CFG.viewH;

function freshState() {
  const world = generateWorld(seed);
  const state = {
    ctx,
    lightCanvas,
    world,
    seed,
    player: createPlayer(world.spawn.x, world.spawn.y + 60),
    wolves: [],
    fences: [],
    campfires: [{ x: world.spawn.x - 60, y: world.spawn.y - 40, lit: true, flick: 0 }],
    particles: [],
    floats: [],
    toasts: [],
    time: CFG.startTime,
    day: 1,
    weather: 'clear',
    weatherRolledForDusk: false,
    keys: {},
    mouse: { x: 0, y: 0, down: false },
    mode: 'title', // title | playing | over
    paused: false,
    craftOpen: false,
    selected: 0,
    camera: { x: 0, y: 0 },
    animTime: 0,
    shotMode: false,
    spawnedTonight: false,
    stats: { wood: 0, stone: 0, berries: 0, crafted: 0, wolvesDriven: 0, bites: 0 },
  };
  updateCamera(state);
  return state;
}

let state = freshState();

function startGame() {
  if (state.mode === 'title') {
    state.mode = 'playing';
    Sfx.unlock();
    addToast(state, 'Day 1 — gather wood and stone before dark');
  }
}

function restart() {
  state = freshState();
  state.mode = 'playing';
  addToast(state, 'Day 1 — gather wood and stone before dark');
}

function doSwing() {
  if (state.mode !== 'playing' || state.paused) return;
  if (state.craftOpen) return;
  if (startSwing(state)) Sfx.swing();
}

function doGatherAction() {
  if (state.mode !== 'playing' || state.paused || state.craftOpen) return;
  const found = nearestGatherable(state.world, state.player.x, state.player.y, CFG.gatherRange + 14);
  if (found) {
    state.player.facing = Math.atan2(found.item.y - state.player.y, found.item.x - state.player.x);
  }
  doSwing();
}

state.onKey = (key) => {
  if (state.mode === 'title') {
    if (key === 'enter' || key === ' ') startGame();
    return;
  }
  if (state.mode === 'over') {
    if (key === 'r') restart();
    return;
  }
  if (key === 'escape') {
    state.paused = !state.paused;
    return;
  }
  if (state.paused) return;
  if (key === 'c') {
    state.craftOpen = !state.craftOpen;
    return;
  }
  if (state.craftOpen && ['1', '2', '3'].includes(key)) {
    const recipe = CFG.recipes[Number(key) - 1];
    if (craft(state, recipe.id)) Sfx.craft();
    return;
  }
  if (key === 'q') {
    if (eatBerry(state)) Sfx.eat();
    return;
  }
  if (key === 'e') { doGatherAction(); return; }
  if (key === ' ') { doSwing(); return; }
  if (['1', '2', '3', '4', '5'].includes(key)) {
    state.selected = Number(key) - 1;
  }
};

state.onPointer = (clientX, clientY) => {
  Sfx.unlock();
  if (state.mode === 'title') { startGame(); return; }
  if (state.mode === 'over') return;
  if (state.paused) return;
  // Aim at the click point, then swing the axe.
  const rect = canvas.getBoundingClientRect();
  const sx = ((clientX - rect.left) / rect.width) * CFG.viewW;
  const sy = ((clientY - rect.top) / rect.height) * CFG.viewH;
  const wx = sx + state.camera.x;
  const wy = sy + state.camera.y;
  state.player.facing = Math.atan2(wy - state.player.y, wx - state.player.x);
  doGatherAction();
};

bindInput(state, canvas);

if (shotName) {
  state.mode = 'playing';
  applyShot(state, shotName);
}

// ---- main loop ----
let last = performance.now();
let wasNight = isNight(state.time);

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!state.shotMode) {
    state.animTime += dt;
    if (state.mode === 'playing' && !state.paused) {
      update(state, dt);
    }
  }
  render(state);
  if (state.mode === 'title') drawTitle(state);
  else if (state.mode === 'over') { drawHUD(state); drawGameOver(state); }
  else {
    drawHUD(state);
    if (state.paused) drawPaused(state);
  }
  requestAnimationFrame(frame);
}

function update(state, dt) {
  // Day rollover.
  state.time += dt;
  if (state.time >= CFG.cycleSeconds) {
    state.time -= CFG.cycleSeconds;
    state.day += 1;
    state.spawnedTonight = false;
    state.weatherRolledForDusk = false;
    addToast(state, `Day ${state.day} — the ashfall continues`);
  }

  // Dusk weather roll (gameplay only; shots set their own weather).
  const s = state.time;
  if (!state.weatherRolledForDusk && s >= CFG.dayEnd - 20 && s < CFG.duskEnd) {
    state.weatherRolledForDusk = true;
    state.weather = Math.random() < 0.4 ? 'rain' : 'clear';
    if (state.weather === 'rain') addToast(state, 'Rain moves in with the dusk');
  }
  if (s >= CFG.nightEnd) state.weather = 'clear';

  // Wolves arrive once each night.
  const night = isNight(state.time);
  if (night && !wasNight && !state.spawnedTonight) {
    state.spawnedTonight = true;
    spawnWolves(state);
    Sfx.howl();
    addToast(state, 'Night falls — wolves are hunting');
  }
  wasNight = night;

  updatePlayer(state, dt);
  updateWolves(state, dt);
  updateRegrow(state, dt);

  // Resolve the axe swing at its midpoint.
  const p = state.player;
  if (p.swingT > 0 && !p.swingHitDone && p.swingT <= CFG.swingSeconds / 2) {
    const before = state.stats.wolvesDriven;
    resolveSwing(state);
    if (state.stats.wolvesDriven > before) Sfx.wolfDie();
    else if (p.swingHitDone) Sfx.chop();
  }

  // Particles, floating texts, toasts.
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const f of state.floats) {
    f.t += dt;
    f.y -= 26 * dt;
  }
  state.floats = state.floats.filter((f) => f.t < 1.1);
  for (const toast of state.toasts) toast.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < 4);

  // Campfire crackle volume by proximity.
  let fireLevel = 0;
  for (const f of state.campfires) {
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    fireLevel = Math.max(fireLevel, Math.max(0, 1 - d / 420));
  }
  Sfx.setFireLevel(fireLevel * (daylightAt(state.time) < 0.6 ? 1 : 0.5));

  updateCamera(state);

  if (p.dead && state.mode === 'playing') {
    state.mode = 'over';
    Sfx.gameOver();
  }
}

requestAnimationFrame(frame);
