// Emberfall — render.js
// One job: draw everything — terrain, lake, forest, campfires, wolves,
// the player, night lighting and rain — from the state, nothing else.

import { CFG } from './config.js';
import { daylightAt, duskGlow } from './daynight.js';

export function render(state) {
  const ctx = state.ctx;
  const cam = state.camera;
  const t = state.animTime;
  ctx.save();
  ctx.clearRect(0, 0, CFG.viewW, CFG.viewH);
  drawSky(state);
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  drawGround(state);
  drawLake(state);
  drawWorldObjects(state);
  drawCampfires(state);
  drawFences(state);
  drawWolves(state);
  drawPlayer(state);
  drawParticles(state);
  ctx.restore();
  drawLighting(state);
  drawRain(state);
  drawVignette(state);
  // HUD is drawn by hud.js after this, in screen space.
  void t;
}

function drawSky(state) {
  const ctx = state.ctx;
  const day = daylightAt(state.time);
  const dusk = duskGlow(state.time);
  // Sky only shows at the world edges; the ground covers the rest.
  const g = ctx.createLinearGradient(0, 0, 0, CFG.viewH);
  if (dusk > 0.25) {
    g.addColorStop(0, '#2b1e4a');
    g.addColorStop(0.55, '#c65a3a');
    g.addColorStop(1, '#e08a4a');
  } else if (day < 0.5) {
    g.addColorStop(0, '#060a18');
    g.addColorStop(1, '#0d1526');
  } else {
    g.addColorStop(0, '#7fb2d9');
    g.addColorStop(1, '#bcd9e8');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
}

function drawGround(state) {
  const ctx = state.ctx;
  const w = state.world;
  const day = daylightAt(state.time);
  ctx.fillStyle = day > 0.5 ? '#5d8a44' : '#3d5c31';
  ctx.fillRect(0, 0, w.w, w.h);
  // Soft patches of darker / lighter grass.
  for (const p of w.patches) {
    ctx.fillStyle = p.dark ? 'rgba(40,70,30,0.25)' : 'rgba(140,180,90,0.20)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts.
  ctx.strokeStyle = day > 0.5 ? 'rgba(70,120,50,0.7)' : 'rgba(46,84,36,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const tu of w.tufts) {
    if (!onScreen(state, tu.x, tu.y, 20)) continue;
    ctx.moveTo(tu.x - 4, tu.y);
    ctx.lineTo(tu.x - 5, tu.y - 7 * tu.s);
    ctx.moveTo(tu.x, tu.y);
    ctx.lineTo(tu.x, tu.y - 9 * tu.s);
    ctx.moveTo(tu.x + 4, tu.y);
    ctx.lineTo(tu.x + 5, tu.y - 7 * tu.s);
  }
  ctx.stroke();
  // Flowers.
  for (const f of w.flowers) {
    if (!onScreen(state, f.x, f.y, 12)) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sandy shore ring around the lake.
  ctx.fillStyle = '#c9b078';
  ctx.beginPath();
  ctx.ellipse(w.lake.x, w.lake.y, w.lake.rx + 16, w.lake.ry + 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = day > 0.5 ? '#5d8a44' : '#3d5c31';
  ctx.beginPath();
  ctx.ellipse(w.lake.x, w.lake.y, w.lake.rx + 16, w.lake.ry + 16, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLake(state) {
  const ctx = state.ctx;
  const w = state.world;
  const t = state.animTime;
  const day = daylightAt(state.time);
  ctx.fillStyle = day > 0.5 ? '#3f7f9e' : '#16324a';
  ctx.beginPath();
  ctx.ellipse(w.lake.x, w.lake.y, w.lake.rx, w.lake.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shimmer arcs that drift slowly with time.
  ctx.strokeStyle = day > 0.5 ? 'rgba(220,240,250,0.35)' : 'rgba(150,190,220,0.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const yy = w.lake.y - 120 + i * 52 + Math.sin(t * 0.7 + i * 1.3) * 6;
    const half = Math.sqrt(Math.max(0, 1 - ((yy - w.lake.y) / w.lake.ry) ** 2)) * w.lake.rx * 0.55;
    if (half < 10) continue;
    ctx.beginPath();
    ctx.arc(w.lake.x, yy, half, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
}

function onScreen(state, x, y, margin) {
  const cam = state.camera;
  return x > cam.x - margin && x < cam.x + CFG.viewW + margin
    && y > cam.y - margin && y < cam.y + CFG.viewH + margin;
}

function drawWorldObjects(state) {
  const ctx = state.ctx;
  const t = state.animTime;
  // Rocks and bushes first (low), then trees sorted by y for depth.
  for (const r of state.world.rocks) {
    if (!r.alive || !onScreen(state, r.x, r.y, 60)) continue;
    drawRock(ctx, r);
  }
  for (const b of state.world.bushes) {
    if (!onScreen(state, b.x, b.y, 60)) continue;
    drawBush(ctx, b, t);
  }
  const trees = state.world.trees.filter((tr) => tr.alive && onScreen(state, tr.x, tr.y, 120));
  trees.sort((a, b) => a.y - b.y);
  for (const tr of trees) drawTree(ctx, tr, t);
  // Fallen trees leave a stump.
  for (const tr of state.world.trees) {
    if (tr.alive || !onScreen(state, tr.x, tr.y, 60)) continue;
    ctx.fillStyle = '#6b4e2e';
    ctx.beginPath();
    ctx.ellipse(tr.x, tr.y, 12 * tr.s, 7 * tr.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9805a';
    ctx.beginPath();
    ctx.ellipse(tr.x, tr.y, 8 * tr.s, 4.5 * tr.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(r.x + 4, r.y + 6, 22 * r.s, 9 * r.s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.moveTo(r.x - 20 * r.s, r.y + 8 * r.s);
  ctx.lineTo(r.x - 12 * r.s, r.y - 14 * r.s);
  ctx.lineTo(r.x + 6 * r.s, r.y - 18 * r.s);
  ctx.lineTo(r.x + 20 * r.s, r.y + 4 * r.s);
  ctx.lineTo(r.x + 10 * r.s, r.y + 12 * r.s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b9bec4';
  ctx.beginPath();
  ctx.moveTo(r.x - 12 * r.s, r.y - 14 * r.s);
  ctx.lineTo(r.x + 6 * r.s, r.y - 18 * r.s);
  ctx.lineTo(r.x + 2 * r.s, r.y - 4 * r.s);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, b, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 5, 20 * b.s, 8 * b.s, 0, 0, Math.PI * 2);
  ctx.fill();
  const sway = Math.sin(t * 1.1 + b.x * 0.05) * 1.5;
  ctx.fillStyle = '#3f7a33';
  ctx.beginPath();
  ctx.arc(b.x - 10 * b.s + sway, b.y - 4, 11 * b.s, 0, Math.PI * 2);
  ctx.arc(b.x + 8 * b.s + sway, b.y - 6, 12 * b.s, 0, Math.PI * 2);
  ctx.arc(b.x + sway, b.y - 12, 13 * b.s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5da244';
  ctx.beginPath();
  ctx.arc(b.x - 4 * b.s + sway, b.y - 12, 8 * b.s, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#e84a5f';
    for (let i = 0; i < b.berries; i++) {
      const bx = b.x - 12 * b.s + i * 9 * b.s + sway;
      const by = b.y - 8 - (i % 2) * 7;
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTree(ctx, tr, t) {
  const sway = Math.sin(t * 0.9 + tr.x * 0.03) * 2 * tr.s;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(tr.x + 5, tr.y + 4, 26 * tr.s, 10 * tr.s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(tr.x - 4 * tr.s, tr.y - 26 * tr.s, 8 * tr.s, 28 * tr.s);
  if (tr.kind === 'pine') {
    const greens = ['#2c5a2e', '#35703a', '#41854a'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const wdt = (46 - i * 11) * tr.s;
      const yTop = tr.y - (78 - i * 22) * tr.s;
      ctx.beginPath();
      ctx.moveTo(tr.x + sway - wdt / 2, yTop + 34 * tr.s);
      ctx.lineTo(tr.x + sway, yTop);
      ctx.lineTo(tr.x + sway + wdt / 2, yTop + 34 * tr.s);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const greens = ['#2f6b2f', '#3f8440', '#55a04e'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(tr.x + sway + (i - 1) * 16 * tr.s, tr.y - (52 - i * 8) * tr.s, (26 - i * 3) * tr.s, 0, Math.PI * 2);
      ctx.fill();
    }
    // A few apples of autumn light on the oak.
    ctx.fillStyle = 'rgba(242,208,107,0.8)';
    ctx.beginPath();
    ctx.arc(tr.x + sway - 12 * tr.s, tr.y - 56 * tr.s, 3, 0, Math.PI * 2);
    ctx.arc(tr.x + sway + 10 * tr.s, tr.y - 44 * tr.s, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chop marks while the tree is being felled.
  if (tr.hp < 3) {
    ctx.strokeStyle = '#e8d9b0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tr.x - 6 * tr.s, tr.y - 8 * tr.s);
    ctx.lineTo(tr.x + 2 * tr.s, tr.y - 4 * tr.s);
    ctx.stroke();
  }
}

function drawCampfires(state) {
  const ctx = state.ctx;
  const t = state.animTime;
  for (const f of state.campfires) {
    if (!onScreen(state, f.x, f.y, 240)) continue;
    // Stone ring.
    ctx.fillStyle = '#7d838a';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crossed logs.
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x - 12, f.y + 4);
    ctx.lineTo(f.x + 12, f.y - 4);
    ctx.moveTo(f.x - 12, f.y - 4);
    ctx.lineTo(f.x + 12, f.y + 4);
    ctx.stroke();
    if (!f.lit) continue;
    // Glow + flame, flickering with time.
    const fl = 1 + Math.sin(t * 9 + f.x) * 0.12 + Math.sin(t * 23) * 0.06;
    const glow = ctx.createRadialGradient(f.x, f.y - 8, 4, f.x, f.y - 8, 90 * fl);
    glow.addColorStop(0, 'rgba(255,190,80,0.5)');
    glow.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(f.x, f.y - 8, 90 * fl, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a1e';
    ctx.beginPath();
    ctx.moveTo(f.x - 12 * fl, f.y + 2);
    ctx.quadraticCurveTo(f.x - 14 * fl, f.y - 22 * fl, f.x, f.y - 30 * fl - Math.sin(t * 7) * 3);
    ctx.quadraticCurveTo(f.x + 14 * fl, f.y - 22 * fl, f.x + 12 * fl, f.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(f.x - 6 * fl, f.y + 2);
    ctx.quadraticCurveTo(f.x - 7 * fl, f.y - 12 * fl, f.x, f.y - 18 * fl);
    ctx.quadraticCurveTo(f.x + 7 * fl, f.y - 12 * fl, f.x + 6 * fl, f.y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFences(state) {
  const ctx = state.ctx;
  for (const f of state.fences) {
    if (!onScreen(state, f.x, f.y, 80)) continue;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-34, -8, 68, 5);
    ctx.fillRect(-34, 2, 68, 5);
    ctx.fillStyle = '#8f6c3e';
    for (const px of [-30, -10, 10, 30]) {
      ctx.beginPath();
      ctx.moveTo(px - 4, -12);
      ctx.lineTo(px, -18);
      ctx.lineTo(px + 4, -12);
      ctx.lineTo(px + 4, 6);
      ctx.lineTo(px - 4, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawWolves(state) {
  const ctx = state.ctx;
  const t = state.animTime;
  const night = daylightAt(state.time) < 0.5;
  for (const w of state.wolves) {
    if (!onScreen(state, w.x, w.y, 80)) continue;
    ctx.save();
    if (w.fade < 1) ctx.globalAlpha = w.fade;
    const dir = state.player.x >= w.x ? 1 : -1;
    const bob = Math.sin(w.walkPhase) * 2;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + 10, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w.x - dir * 22, w.y - 2);
    ctx.quadraticCurveTo(w.x - dir * 34, w.y - 8 + bob, w.x - dir * 30, w.y - 16 + bob);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#4a4f5c';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const lx = w.x - 16 + i * 11;
      const swing = Math.sin(w.walkPhase + i * 1.6) * 4;
      ctx.moveTo(lx, w.y + 6);
      ctx.lineTo(lx + swing, w.y + 14);
    }
    ctx.stroke();
    // Head + ears + snout.
    const hx = w.x + dir * 24;
    ctx.fillStyle = '#565b68';
    ctx.beginPath();
    ctx.arc(hx, w.y - 6 + bob * 0.4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, w.y - 14 + bob * 0.4);
    ctx.lineTo(hx - 3, w.y - 22 + bob * 0.4);
    ctx.lineTo(hx + 1, w.y - 14 + bob * 0.4);
    ctx.moveTo(hx + 2, w.y - 14 + bob * 0.4);
    ctx.lineTo(hx + 6, w.y - 22 + bob * 0.4);
    ctx.lineTo(hx + 9, w.y - 13 + bob * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.ellipse(hx + dir * 9, w.y - 3 + bob * 0.4, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes: amber glow, brightest at night.
    ctx.fillStyle = night ? '#ffb62e' : '#c98a2e';
    ctx.beginPath();
    ctx.arc(hx + dir * 3, w.y - 9 + bob * 0.4, 2.2, 0, Math.PI * 2);
    ctx.arc(hx + dir * 8, w.y - 9 + bob * 0.4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (night) {
      const eg = ctx.createRadialGradient(hx + dir * 5, w.y - 9, 1, hx + dir * 5, w.y - 9, 12);
      eg.addColorStop(0, 'rgba(255,182,46,0.55)');
      eg.addColorStop(1, 'rgba(255,182,46,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(hx + dir * 5, w.y - 9, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Health bar when hurt.
    if (w.hp < CFG.wolfHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 18, w.y - 26, 36, 5);
      ctx.fillStyle = '#ff5a4e';
      ctx.fillRect(w.x - 17, w.y - 25, 34 * (w.hp / CFG.wolfHealth), 3);
    }
    ctx.restore();
  }
}

function drawPlayer(state) {
  const ctx = state.ctx;
  const p = state.player;
  const t = state.animTime;
  if (p.dead) return;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 0.8;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow in hand.
  if (p.torchLit) {
    const tg = ctx.createRadialGradient(p.x, p.y - 10, 4, p.x, p.y - 10, 46);
    tg.addColorStop(0, 'rgba(255,190,90,0.45)');
    tg.addColorStop(1, 'rgba(255,140,30,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 10, 46, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cloak body.
  ctx.fillStyle = p.hurtFlash > 0 ? '#ff6a5e' : '#d96a1e';
  ctx.beginPath();
  ctx.moveTo(p.x - 12, p.y + 12);
  ctx.quadraticCurveTo(p.x - 14, p.y - 8, p.x, p.y - 14 + bob * 0.4);
  ctx.quadraticCurveTo(p.x + 14, p.y - 8, p.x + 12, p.y + 12);
  ctx.closePath();
  ctx.fill();
  // Hood + face shadow.
  ctx.fillStyle = '#b4530f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12 + bob * 0.4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a0e';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 12 + bob * 0.4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes in the hood.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 4 - 2.5, p.y - 13 + bob * 0.4, 1.4, 0, Math.PI * 2);
  ctx.arc(p.x + Math.cos(p.facing) * 4 + 2.5, p.y - 13 + bob * 0.4, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Axe: rests on the shoulder, swings with the attack.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / CFG.swingSeconds) * Math.PI) : 0;
  const axeAngle = p.facing + (p.swingT > 0 ? -1.4 + swing * 2.4 : -0.5);
  const hx = p.x + Math.cos(axeAngle) * 20;
  const hy = p.y - 6 + Math.sin(axeAngle) * 20;
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * 8, p.y - 2);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(axeAngle + 0.8);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(10, -3);
  ctx.lineTo(10, 3);
  ctx.lineTo(0, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Torch in the off hand.
  if (p.torchLit) {
    const tx = p.x - Math.cos(p.facing) * 14;
    const ty = p.y - 2 + Math.sin(p.facing) * 0;
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 8);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    ctx.fillStyle = '#ffb62e';
    ctx.beginPath();
    ctx.arc(tx, ty - 9, 4 + Math.sin(t * 11) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(state) {
  const ctx = state.ctx;
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  // Fireflies at night.
  if (daylightAt(state.time) < 0.4) {
    for (const ff of state.world.fireflies) {
      if (!onScreen(state, ff.x, ff.y, 20)) continue;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.animTime * 1.4 + ff.ph));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = '#d8f79a';
      ctx.beginPath();
      ctx.arc(ff.x + Math.sin(state.animTime * 0.5 + ff.ph) * 8, ff.y + Math.cos(state.animTime * 0.4 + ff.ph) * 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawLighting(state) {
  const day = daylightAt(state.time);
  if (day > 0.97) return;
  const ctx = state.ctx;
  const darkness = (1 - day) * 0.86;
  // Paint the night onto an offscreen canvas, punch light holes in it.
  const light = state.lightCanvas;
  const lctx = light.getContext('2d');
  lctx.clearRect(0, 0, CFG.viewW, CFG.viewH);
  lctx.fillStyle = `rgba(5,9,26,${darkness})`;
  lctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  lctx.globalCompositeOperation = 'destination-out';
  const cam = state.camera;
  const punch = (wx, wy, r, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = lctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, r, 0, Math.PI * 2);
    lctx.fill();
  };
  const p = state.player;
  if (!p.dead) punch(p.x, p.y, CFG.playerLightRadius, 0.85);
  if (p.torchLit) punch(p.x, p.y - 6, CFG.torchLightRadius, 0.95);
  for (const f of state.campfires) {
    if (f.lit) punch(f.x, f.y - 8, CFG.campfireLightRadius, 0.97);
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(light, 0, 0);
  // Moon glow at night (kept clear of the objective panel, top-right).
  if (day < 0.3) {
    ctx.fillStyle = 'rgba(230,235,250,0.9)';
    ctx.beginPath();
    ctx.arc(890, 84, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,205,225,0.7)';
    ctx.beginPath();
    ctx.arc(882, 78, 5, 0, Math.PI * 2);
    ctx.arc(898, 92, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Warm dusk wash while the sun goes down.
  const dusk = duskGlow(state.time);
  if (dusk > 0) {
    ctx.fillStyle = `rgba(255,120,50,${(dusk * 0.10).toFixed(3)})`;
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  }
}

function drawRain(state) {
  if (state.weather !== 'rain') return;
  const ctx = state.ctx;
  const t = state.animTime;
  ctx.strokeStyle = 'rgba(180,200,230,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const seedX = ((i * 97.3) % CFG.viewW);
    const speed = 620 + (i % 5) * 60;
    const y = ((t * speed + i * 211) % (CFG.viewH + 40)) - 20;
    const x = (seedX + t * 90 + y * 0.12) % CFG.viewW;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 16);
  }
  ctx.stroke();
}

function drawVignette(state) {
  const ctx = state.ctx;
  const g = ctx.createRadialGradient(
    CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.45,
    CFG.viewW / 2, CFG.viewH / 2, CFG.viewH * 0.95,
  );
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
}
