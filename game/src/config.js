// Emberfall — config.js
// One job: every tunable number of the game in one place.

export const CFG = {
  viewW: 1280,
  viewH: 720,
  worldW: 2600,
  worldH: 1800,

  // Day / night: one full cycle in seconds. Day 0-150, dusk 150-180,
  // night 180-270, dawn 270-300. The game starts at 08:00 on day 1.
  cycleSeconds: 300,
  dayEnd: 150,
  duskEnd: 180,
  nightEnd: 270,
  startTime: 48, // seconds into the cycle == 08:00

  playerRadius: 16,
  playerSpeed: 175,
  gatherRange: 72,
  axeRange: 78,
  axeArc: 1.9, // radians of the swing arc
  axeDamage: 34,
  swingSeconds: 0.28,

  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 2,
  bushBerries: 3,
  bushRegrowSeconds: 90,

  hungerDrainPerSecond: 0.34,
  berryHunger: 24,
  starveDamagePerSecond: 2,
  campfireRegenPerSecond: 1.6,
  wolfBite: 12,
  wolfBiteCooldown: 1.2,
  wolfHealth: 68,
  wolfSpeed: 96,
  wolfStalkSpeed: 62,
  wolfSpawnPerNight: 3,
  wolfFleeHealth: 20,
  campfireRepelRadius: 140,
  torchLightRadius: 165,
  campfireLightRadius: 230,
  playerLightRadius: 95,

  // Crafting recipes: id, name, cost, what it does.
  recipes: [
    { id: 'campfire', name: 'Campfire', cost: { wood: 4, stone: 2 }, hint: 'Warmth, light, heals nearby' },
    { id: 'fence', name: 'Wooden fence', cost: { wood: 3 }, hint: 'Blocks wolves' },
    { id: 'torch', name: 'Torch', cost: { wood: 2 }, hint: 'Carry light into the dark' },
  ],
};
