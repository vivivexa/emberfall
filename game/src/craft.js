// Emberfall — craft.js
// One job: recipes — what they cost, whether the player can afford them,
// and placing the result in the world.

import { CFG } from './config.js';
import { addToast, addFloat } from './gather.js';

export function canCraft(state, recipe) {
  const p = state.player;
  for (const [res, n] of Object.entries(recipe.cost)) {
    if (p[res] < n) return false;
  }
  return true;
}

export function craft(state, recipeId) {
  const p = state.player;
  const recipe = CFG.recipes.find((r) => r.id === recipeId);
  if (!recipe || !canCraft(state, recipe)) return false;
  for (const [res, n] of Object.entries(recipe.cost)) p[res] -= n;

  if (recipeId === 'campfire') {
    const a = p.facing;
    state.campfires.push({ x: p.x + Math.cos(a) * 52, y: p.y + Math.sin(a) * 52, lit: true, flick: 0 });
    addToast(state, 'Campfire built — warmth and light');
  } else if (recipeId === 'fence') {
    const a = p.facing;
    const fx = p.x + Math.cos(a) * 56;
    const fy = p.y + Math.sin(a) * 56;
    state.fences.push({ x: fx, y: fy, angle: a + Math.PI / 2 });
    addToast(state, 'Wooden fence raised — wolves cannot cross');
  } else if (recipeId === 'torch') {
    p.torches += 1;
    p.torchLit = true;
    addToast(state, 'Torch lit — carry the light with you');
  }
  addFloat(state, p.x, p.y - 34, recipe.name, '#ffd166');
  state.stats.crafted += 1;
  return true;
}

// Fences are short palisade segments; wolves treat each as a circle.
export function fenceBlocks(state, x, y, r) {
  for (const f of state.fences) {
    if (Math.hypot(f.x - x, f.y - y) < 26 + r) return true;
  }
  return false;
}
