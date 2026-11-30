// Emberfall — world.js
// One job: build the deterministic world for a seed — forest, lake, rocks,
// berry bushes, grass and flowers — and answer "what is at this point?".

import { CFG } from './config.js';
import { mulberry32, range } from './random.js';

export function inLake(world, x, y, margin) {
  const dx = (x - world.lake.x) / (world.lake.rx + (margin || 0));
  const dy = (y - world.lake.y) / (world.lake.ry + (margin || 0));
  return dx * dx + dy * dy < 1;
}

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    w: CFG.worldW,
    h: CFG.worldH,
    lake: { x: 1980, y: 1300, rx: 430, ry: 270 },
    spawn: { x: 760, y: 900 },
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    patches: [],
    fireflies: [],
  };

  const clearOfLake = (x, y, m) => !inLake(world, x, y, m);
  const clearOfSpawn = (x, y, r) => {
    const dx = x - world.spawn.x;
    const dy = y - world.spawn.y;
    return dx * dx + dy * dy > r * r;
  };

  // Trees on a jittered grid so the forest is even, never clumped.
  const cell = 150;
  for (let gx = 0; gx < world.w / cell; gx++) {
    for (let gy = 0; gy < world.h / cell; gy++) {
      if (rng() < 0.28) continue; // clearings
      const x = gx * cell + range(rng, 24, cell - 24);
      const y = gy * cell + range(rng, 24, cell - 24);
      if (x < 60 || y < 60 || x > world.w - 60 || y > world.h - 60) continue;
      if (!clearOfLake(x, y, 70) || !clearOfSpawn(x, y, 150)) continue;
      world.trees.push({
        x, y,
        kind: rng() < 0.45 ? 'pine' : 'oak',
        s: range(rng, 0.8, 1.3),
        hue: range(rng, -8, 8),
        hp: CFG.treeHits,
        alive: true,
      });
    }
  }

  const scatter = (count, minGap, avoidLake, avoidSpawn, make) => {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard++;
      const x = range(rng, 70, world.w - 70);
      const y = range(rng, 70, world.h - 70);
      if (!clearOfLake(x, y, avoidLake) || !clearOfSpawn(x, y, avoidSpawn)) continue;
      if (placed.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < minGap * minGap)) continue;
      const item = make(x, y);
      placed.push(item);
    }
    return placed;
  };

  world.rocks = scatter(24, 90, 60, 130, (x, y) => ({
    x, y, s: range(rng, 0.8, 1.4), hp: CFG.rockHits, alive: true,
  }));
  world.bushes = scatter(28, 110, 60, 130, (x, y) => ({
    x, y, s: range(rng, 0.85, 1.25), berries: CFG.bushBerries, regrow: 0,
  }));

  for (let i = 0; i < 340; i++) {
    const x = range(rng, 30, world.w - 30);
    const y = range(rng, 30, world.h - 30);
    if (clearOfLake(x, y, 10)) world.tufts.push({ x, y, s: range(rng, 0.7, 1.3) });
  }
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 40, world.w - 40);
    const y = range(rng, 40, world.h - 40);
    if (clearOfLake(x, y, 10)) {
      world.flowers.push({ x, y, c: ['#e86a8a', '#f2d06b', '#c9a7f5', '#f5f0e6'][i % 4] });
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = range(rng, 80, world.w - 80);
    const y = range(rng, 80, world.h - 80);
    if (clearOfLake(x, y, 40)) {
      world.patches.push({ x, y, rx: range(rng, 60, 170), ry: range(rng, 40, 110), dark: rng() < 0.5 });
    }
  }
  for (let i = 0; i < 42; i++) {
    world.fireflies.push({ x: range(rng, 60, world.w - 60), y: range(rng, 60, world.h - 60), ph: range(rng, 0, 6.28) });
  }
  return world;
}

// Nearest living tree / rock / full bush within range of a point.
export function nearestGatherable(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (item, kind) => {
    if (!item.alive && kind !== 'bush') return;
    if (kind === 'bush' && item.berries <= 0) return;
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) { bestD = d; best = { kind, item, d }; }
  };
  for (const t of world.trees) consider(t, 'tree');
  for (const r of world.rocks) consider(r, 'rock');
  for (const b of world.bushes) consider(b, 'bush');
  return best;
}
