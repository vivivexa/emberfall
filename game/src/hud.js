// Emberfall — hud.js
// One job: everything drawn in screen space — health and hunger bars,
// the day clock, the hotbar, the craft panel, toasts, title and game over.

import { CFG } from './config.js';
import { clockString, phaseName, daylightAt } from './daynight.js';
import { nearestGatherable } from './world.js';

export function drawHUD(state) {
  const ctx = state.ctx;
  const p = state.player;
  drawBars(state);
  drawClock(state);
  drawObjective(state);
  drawHotbar(state);
  drawToasts(state);
  drawInteractHint(state);
  if (state.craftOpen) drawCraftPanel(state);
  if (p.hurtFlash > 0.35) {
    ctx.fillStyle = `rgba(255,40,30,${(p.hurtFlash - 0.35) * 0.5})`;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
  if (p.hunger <= 0) {
    ctx.fillStyle = 'rgba(120,20,10,0.12)';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(6, w * frac), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBars(state) {
  const ctx = state.ctx;
  const p = state.player;
  bar(ctx, 18, 16, 250, 22, p.hp / 100, p.hp > 30 ? '#e84a3f' : '#ff2e1e', '♥ HEALTH', `${Math.ceil(p.hp)}`);
  const hungerColor = p.hunger > 30 ? '#f08a1e' : '#ff3b1f';
  bar(ctx, 18, 44, 250, 22, p.hunger / 100, hungerColor, '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  if (p.hunger < 30) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('Hungry! Press Q to eat a berry.', 18, 84);
  }
}

function drawClock(state) {
  const ctx = state.ctx;
  const day = daylightAt(state.time);
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  roundRect(ctx, CFG.viewW / 2 - 105, 14, 210, 52, 10);
  ctx.fill();
  // Sun / moon arc.
  const cx = CFG.viewW / 2 - 78;
  const cy = 40;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 16, Math.PI, 0);
  ctx.stroke();
  const prog = (state.time % CFG.cycleSeconds) / CFG.cycleSeconds;
  const ax = cx + Math.cos(Math.PI * (1 - prog)) * 16;
  const ay = cy + 8 - Math.sin(Math.PI * prog) * 16;
  ctx.fillStyle = day > 0.5 ? '#ffd166' : '#e8ebf5';
  ctx.beginPath();
  ctx.arc(ax, ay, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${state.day}`, CFG.viewW / 2 - 52, 32);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${phaseName(state.time)}  •  ${clockString(state.time)}`, CFG.viewW / 2 - 52, 52);
  ctx.textAlign = 'left';
}

function drawObjective(state) {
  const ctx = state.ctx;
  const nightWolves = state.wolves.filter((w) => !w.dead).length;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  roundRect(ctx, CFG.viewW - 318, 14, 300, nightWolves > 0 ? 58 : 40, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 13px system-ui, sans-serif';
  const goal = state.day === 1 && state.time < CFG.dayEnd
    ? 'Gather wood & stone — build before dark'
    : 'Survive the night — stay near the fire';
  ctx.fillText(goal, CFG.viewW - 30, 32);
  if (nightWolves > 0) {
    ctx.fillStyle = '#ff9a8a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`🐺 Wolves near: ${nightWolves}`, CFG.viewW - 30, 54);
  }
  ctx.textAlign = 'left';
}

function drawHotbar(state) {
  const ctx = state.ctx;
  const p = state.player;
  const slots = [
    { key: '1', label: '🪓 Axe', sub: 'Swing: Space' },
    { key: '2', label: '🪵 Wood', sub: `${p.wood}` },
    { key: '3', label: '🪨 Stone', sub: `${p.stone}` },
    { key: '4', label: '🫐 Berries', sub: `${p.berries}  (Q eat)` },
    { key: '5', label: '🔥 Torch', sub: `${p.torches}${p.torchLit ? ' lit' : ''}` },
  ];
  const w = 104;
  const gap = 8;
  const total = slots.length * w + (slots.length - 1) * gap;
  let x = (CFG.viewW - total) / 2;
  const y = CFG.viewH - 62;
  slots.forEach((s, i) => {
    const selected = state.selected === i;
    ctx.fillStyle = selected ? 'rgba(255,209,102,0.28)' : 'rgba(10,12,16,0.62)';
    roundRect(ctx, x, y, w, 48, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2 : 1;
    roundRect(ctx, x, y, w, 48, 9);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.label, x + w / 2, y + 20);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(s.sub, x + w / 2, y + 38);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(s.key, x + 7, y + 14);
    x += w + gap;
  });
  ctx.textAlign = 'left';
}

function drawToasts(state) {
  const ctx = state.ctx;
  let y = CFG.viewH - 130;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (let i = state.toasts.length - 1; i >= 0; i--) {
    const toast = state.toasts[i];
    const alpha = Math.max(0, 1 - toast.t / 4);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10,12,16,0.6)';
    const w = ctx.measureText(toast.text).width + 20;
    roundRect(ctx, 18, y - 16, w, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(toast.text, 28, y + 1);
    y -= 30;
  }
  ctx.globalAlpha = 1;
}

function drawInteractHint(state) {
  const ctx = state.ctx;
  const p = state.player;
  if (state.craftOpen || p.dead) return;
  const found = nearestGatherable(state.world, p.x, p.y, CFG.gatherRange + 14);
  if (!found) return;
  const names = { tree: 'Chop tree', rock: 'Mine rock', bush: 'Pick berries' };
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  const text = `${names[found.kind]}  —  press E or click`;
  const w = ctx.measureText(text).width + 24;
  roundRect(ctx, (CFG.viewW - w) / 2, CFG.viewH - 128, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, CFG.viewW / 2, CFG.viewH - 108);
  ctx.textAlign = 'left';
}

function drawCraftPanel(state) {
  const ctx = state.ctx;
  const p = state.player;
  const w = 430;
  const h = 218;
  // Staged screenshots keep the player visible: panel goes top-left there.
  const x = state.craftPanelPos === 'left' ? 18 : (CFG.viewW - w) / 2;
  const y = state.craftPanelPos === 'left' ? 84 : (CFG.viewH - h) / 2 - 30;
  ctx.fillStyle = 'rgba(8,10,14,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔨 CRAFT  —  press 1 / 2 / 3, C to close', x + w / 2, y + 32);
  ctx.textAlign = 'left';
  let ry = y + 62;
  CFG.recipes.forEach((r, i) => {
    const afford = r.cost.wood === undefined || p.wood >= (r.cost.wood || 0);
    const affordStone = r.cost.stone === undefined || p.stone >= (r.cost.stone || 0);
    const can = afford && affordStone;
    const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
    ctx.fillStyle = can ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 22, ry);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = can ? '#ffd166' : 'rgba(255,209,102,0.5)';
    ctx.fillText(cost, x + 250, ry);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(r.hint, x + 22, ry + 18);
    ry += 46;
  });
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`You carry: ${p.wood} wood • ${p.stone} stone • ${p.berries} berries`, x + 22, y + h - 16);
  ctx.textAlign = 'left';
}

export function drawTitle(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(6,8,16,0.72)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a2a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBERFALL', CFG.viewW / 2, 220);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Survive the Ashfall Night', CFG.viewW / 2, 262);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Gather by day. Craft by dusk. The wolves come at night.', CFG.viewW / 2, 306);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'WASD / Arrows — move      E or Click — chop / mine / pick      Space — swing axe',
    'C — craft campfire, fence, torch      Q — eat a berry      1-5 — hotbar',
    '',
    'Chop trees for wood, mine rocks for stone, pick berries to eat.',
    'Build a campfire and fences before dark — wolves fear the fire.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CFG.viewW / 2, 360 + i * 26));
  const pulse = 0.6 + 0.4 * Math.sin(state.animTime * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to start', CFG.viewW / 2, 560);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawGameOver(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(10,4,6,0.78)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a4e';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('THE NIGHT TOOK YOU', CFG.viewW / 2, 260);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '18px system-ui, sans-serif';
  const s = state.stats;
  ctx.fillText(
    `You survived ${state.day} day${state.day === 1 ? '' : 's'} — ${s.wood} wood, ${s.stone} stone, ${s.berries} berries gathered, ${s.wolvesDriven} wolves driven off.`,
    CFG.viewW / 2, 320,
  );
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to try again', CFG.viewW / 2, 400);
  ctx.textAlign = 'left';
}

export function drawPaused(state) {
  const ctx = state.ctx;
  ctx.fillStyle = 'rgba(6,8,16,0.6)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', CFG.viewW / 2, CFG.viewH / 2);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press Esc to continue', CFG.viewW / 2, CFG.viewH / 2 + 36);
  ctx.textAlign = 'left';
}
