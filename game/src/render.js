// EMBERFALL renderer: the island, its creatures, the dark, and the HUD.
// One job: turn game state into a 1280x720 picture every frame.

import { VIEW_W, VIEW_H, TILE, T, PALETTE, PLAYER } from './config.js';
import { hash2 } from './random.js';
import { daylightFactor, phaseName, clockText, skyBody } from './daynight.js';
import { ITEM_DEFS, HOTBAR } from './items.js';
import { tileKindAt } from './world.js';

let lightCanvas = null;
let lightCtx = null;

function getLightCanvas() {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
  }
  return lightCanvas;
}

function punchLight(x, y, radius, strength) {
  const g = lightCtx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(255,255,255,${strength})`);
  g.addColorStop(0.6, `rgba(255,255,255,${strength * 0.55})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  lightCtx.fillStyle = g;
  lightCtx.beginPath();
  lightCtx.arc(x, y, radius, 0, Math.PI * 2);
  lightCtx.fill();
}

function tileColor(kind, tx, ty) {
  const v = hash2(tx, ty, 11);
  if (kind === T.WATER) return v > 0.5 ? PALETTE.water : PALETTE.waterDeep;
  if (kind === T.SAND) return v > 0.6 ? '#d6bd84' : PALETTE.sand;
  if (kind === T.GRASS) return v > 0.5 ? PALETTE.grass : PALETTE.grassDark;
  if (kind === T.FOREST) return v > 0.5 ? PALETTE.forest : PALETTE.forestDark;
  return v > 0.5 ? PALETTE.rock : PALETTE.rockDark;
}

export function drawWorld(ctx, game) {
  const cam = game.cam;
  const world = game.world;
  const anim = game.animT;
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(world.size - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(world.size - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const kind = world.tiles[ty * world.size + tx];
      const sx = tx * TILE - cam.x, sy = ty * TILE - cam.y;
      ctx.fillStyle = tileColor(kind, tx, ty);
      ctx.fillRect(sx, sy, TILE, TILE);
      const v = hash2(tx, ty, 23);
      if (kind === T.GRASS || kind === T.FOREST) {
        // Grass tufts.
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1.5;
        const gx = sx + 8 + v * 28, gy = sy + 10 + hash2(tx, ty, 29) * 26;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
        ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 8);
        ctx.stroke();
      }
      if (kind === T.WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.5;
        const wy = sy + 12 + hash2(tx, ty, 31) * 24;
        const wob = Math.sin(anim * 1.6 + tx * 1.3 + ty) * 3;
        ctx.beginPath();
        ctx.moveTo(sx + 8, wy + wob);
        ctx.quadraticCurveTo(sx + 24, wy + wob - 4, sx + 40, wy + wob);
        ctx.stroke();
      }
      if (kind === T.SAND && v > 0.75) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath(); ctx.arc(sx + 14 + v * 18, sy + 16 + hash2(tx, ty, 37) * 16, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Shoreline: pale edge where sand meets water.
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (world.tiles[ty * world.size + tx] !== T.SAND) continue;
      const sx = tx * TILE - cam.x, sy = ty * TILE - cam.y;
      ctx.fillStyle = 'rgba(255,250,230,0.25)';
      if (tileKindAt(world, tx, ty - 1) === T.WATER) ctx.fillRect(sx, sy, TILE, 4);
      if (tileKindAt(world, tx, ty + 1) === T.WATER) ctx.fillRect(sx, sy + TILE - 4, TILE, 4);
      if (tileKindAt(world, tx - 1, ty) === T.WATER) ctx.fillRect(sx, sy, 4, TILE);
      if (tileKindAt(world, tx + 1, ty) === T.WATER) ctx.fillRect(sx + TILE - 4, sy, 4, TILE);
    }
  }
}

function drawResource(ctx, game, res) {
  const sx = res.x - game.cam.x, sy = res.y - game.cam.y;
  if (sx < -70 || sy < -90 || sx > VIEW_W + 70 || sy > VIEW_H + 70) return;
  const shake = res === game.player.gatherTarget && game.player.gatherT > 0
    ? Math.sin(game.animT * 40) * 2 : 0;
  if (res.kind === 'tree') {
    ctx.fillStyle = '#5d3d22';
    ctx.fillRect(sx - 5 + shake, sy - 6, 10, 26);
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath(); ctx.arc(sx - 12 + shake, sy - 16, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3e7d33';
    ctx.beginPath(); ctx.arc(sx + 11 + shake, sy - 20, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4c8a3e';
    ctx.beginPath(); ctx.arc(sx + shake, sy - 30, 16, 0, Math.PI * 2); ctx.fill();
  } else if (res.kind === 'rock') {
    ctx.fillStyle = '#6a675f';
    ctx.beginPath();
    ctx.moveTo(sx - 20 + shake, sy + 12); ctx.lineTo(sx - 12 + shake, sy - 14);
    ctx.lineTo(sx + 8 + shake, sy - 18); ctx.lineTo(sx + 20 + shake, sy + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(sx - 12 + shake, sy - 14); ctx.lineTo(sx + 8 + shake, sy - 18); ctx.lineTo(sx + 2 + shake, sy - 4); ctx.closePath(); ctx.fill();
  } else if (res.kind === 'bush') {
    ctx.fillStyle = '#2f5b26';
    ctx.beginPath(); ctx.arc(sx - 10 + shake, sy + 2, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 10 + shake, sy + 2, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3e7d33';
    ctx.beginPath(); ctx.arc(sx + shake, sy - 6, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d94f6a';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(sx - 12 + hash2(res.tx, res.ty, 40 + i) * 24, sy - 12 + hash2(res.tx, res.ty, 50 + i) * 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (res.kind === 'herb') {
    ctx.strokeStyle = '#7fc46a';
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 8, sy + 8);
      ctx.quadraticCurveTo(sx + i * 10, sy - 6, sx + i * 13, sy - 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9e8a8';
    ctx.beginPath(); ctx.arc(sx, sy - 12, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Depletion ticks above the node.
  if (res.hp < res.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 16, sy - 52, 32, 5);
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(sx - 16, sy - 52, 32 * (res.hp / res.maxHp), 5);
  }
}

function drawStructure(ctx, game, s) {
  const sx = s.x - game.cam.x, sy = s.y - game.cam.y;
  if (sx < -80 || sy < -90 || sx > VIEW_W + 80 || sy > VIEW_H + 80) return;
  const flick = Math.sin(game.animT * 9 + s.tx * 3) * 2;
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#6a675f';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 18, sy + Math.sin(a) * 10 + 6, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx - 12, sy + 8); ctx.lineTo(sx + 12, sy + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 12, sy + 2); ctx.lineTo(sx + 12, sy + 8); ctx.stroke();
    // Flame.
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy + 4);
    ctx.quadraticCurveTo(sx - 6 + flick, sy - 18, sx + flick, sy - 26);
    ctx.quadraticCurveTo(sx + 6 + flick, sy - 16, sx + 9, sy + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy + 4);
    ctx.quadraticCurveTo(sx - 2, sy - 10, sx + flick * 0.5, sy - 15);
    ctx.quadraticCurveTo(sx + 3, sy - 9, sx + 5, sy + 4);
    ctx.closePath(); ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(sx - 22, sy - 14, 44, 26);
    ctx.fillStyle = '#a4713a';
    ctx.fillRect(sx - 22, sy - 14, 44, 8);
    ctx.fillStyle = '#8a5f36';
    for (let i = -1; i <= 1; i++) ctx.fillRect(sx + i * 15 - 2, sy - 14, 4, 26);
    ctx.fillStyle = '#5d3d22';
    ctx.beginPath(); ctx.moveTo(sx - 22, sy - 14); ctx.lineTo(sx - 14, sy - 26); ctx.lineTo(sx - 6, sy - 14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx + 6, sy - 14); ctx.lineTo(sx + 14, sy - 26); ctx.lineTo(sx + 22, sy - 14); ctx.closePath(); ctx.fill();
  } else if (s.kind === 'spike') {
    ctx.fillStyle = '#c8b98a';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 14 - 7, sy + 10);
      ctx.lineTo(sx + i * 14, sy - 16);
      ctx.lineTo(sx + i * 14 + 7, sy + 10);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#8a7a52';
    ctx.fillRect(sx - 22, sy + 8, 44, 5);
  } else if (s.kind === 'bedroll') {
    ctx.fillStyle = '#6a4a7a';
    ctx.beginPath(); ctx.ellipse(sx, sy + 4, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6f9a';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c9a8';
    ctx.beginPath(); ctx.arc(sx - 16, sy, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (s.hp < s.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 18, sy - 40, 36, 4);
    ctx.fillStyle = '#e8a13c';
    ctx.fillRect(sx - 18, sy - 40, 36 * (s.hp / s.maxHp), 4);
  }
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const sx = p.x - game.cam.x, sy = p.y - game.cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(game.animT * 2) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 14, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Spear in hand (drawn behind the swing arc).
  const hasSpear = (p.inv.spear ?? 0) > 0;
  const armAngle = p.swingT > 0 ? p.swingAngle : p.aimAngle;
  if (hasSpear) {
    ctx.save();
    ctx.translate(sx, sy + bob * 0.4);
    ctx.rotate(armAngle);
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(26, 0); ctx.stroke();
    ctx.fillStyle = '#d8d2c0';
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(38, -5); ctx.lineTo(38, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Swing arc.
  if (p.swingT > 0) {
    const f = p.swingT / 0.22;
    ctx.save();
    ctx.globalAlpha = 0.55 * f;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(sx, sy, 62, armAngle - 1.1, armAngle + 1.1);
    ctx.stroke();
    ctx.restore();
  }
  // Body: hooded survivor cloak.
  ctx.fillStyle = p.hurtT > 0 && Math.floor(game.animT * 16) % 2 === 0 ? '#e8e0c8' : '#5a6b3f';
  ctx.beginPath(); ctx.arc(sx, sy + bob * 0.4, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3e4c2c';
  ctx.beginPath(); ctx.arc(sx, sy + bob * 0.4 + 4, 11, 0, Math.PI); ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#6b7d4a';
  ctx.beginPath(); ctx.arc(sx, sy - 6 + bob * 0.4, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c9a0';
  ctx.beginPath(); ctx.arc(sx + p.facing * 3, sy - 5 + bob * 0.4, 5.5, 0, Math.PI * 2); ctx.fill();
  // Torch flame in the off hand.
  if (p.torchLit) {
    const fx = sx - p.facing * 18, fy = sy - 4 + bob * 0.4;
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy + 8); ctx.lineTo(fx, fy - 4); ctx.stroke();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy - 2);
    ctx.quadraticCurveTo(fx + Math.sin(game.animT * 12) * 2, fy - 16, fx, fy - 20);
    ctx.quadraticCurveTo(fx + 4, fy - 12, fx + 5, fy - 2);
    ctx.closePath(); ctx.fill();
  }
  // Gather progress ring.
  if (p.gatherTarget && p.gatherT > 0) {
    const f = Math.min(1, p.gatherT / 0.85);
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(sx, sy - 34, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd94a';
    ctx.beginPath(); ctx.arc(sx, sy - 34, 13, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
  }
  if (p.drinkT > 0) {
    const f = Math.min(1, p.drinkT / 0.6);
    ctx.strokeStyle = '#4fa8d8';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(sx, sy - 34, 13, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
  }
}

function drawEnemy(ctx, game, e) {
  const sx = e.x - game.cam.x, sy = e.y - game.cam.y;
  if (sx < -70 || sy < -70 || sx > VIEW_W + 70 || sy > VIEW_H + 70) return;
  const bob = Math.sin(e.bobPhase) * 2;
  const flashing = e.flashT > 0;
  const winding = e.state === 'windup';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 12, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (e.kind === 'wolf') {
    const body = flashing ? '#e8e0c8' : winding ? '#8a6a52' : '#6b5a44';
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(sx, sy + bob * 0.5, 19, 11, 0, 0, Math.PI * 2); ctx.fill();
    // Head toward the player.
    const a = Math.atan2(game.player.y - e.y, game.player.x - e.x);
    const hx = sx + Math.cos(a) * 18, hy = sy + Math.sin(a) * 8 + bob * 0.5;
    ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 7); ctx.lineTo(hx - 3, hy - 14); ctx.lineTo(hx + 1, hy - 7);
    ctx.moveTo(hx + 6, hy - 7); ctx.lineTo(hx + 9, hy - 13); ctx.lineTo(hx + 11, hy - 6);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = body;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx - 18, sy); ctx.quadraticCurveTo(sx - 28, sy - 6 + bob, sx - 24, sy - 12 + bob); ctx.stroke();
    ctx.fillStyle = winding ? '#ff5a3c' : '#ffd94a';
    ctx.beginPath(); ctx.arc(hx + Math.cos(a) * 4, hy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  } else {
    // Shadow stalker: smoky body, glowing eyes — the night's signature.
    const body = flashing ? '#cfc4e8' : winding ? '#3a2a4a' : '#241a30';
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(sx, sy + bob * 0.5, 18, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy + 6);
    ctx.quadraticCurveTo(sx - 20, sy + 22 + bob, sx - 8, sy + 18);
    ctx.quadraticCurveTo(sx, sy + 26 + bob * 0.5, sx + 8, sy + 18);
    ctx.quadraticCurveTo(sx + 20, sy + 22 + bob, sx + 14, sy + 6);
    ctx.closePath(); ctx.fill();
    const a = Math.atan2(game.player.y - e.y, game.player.x - e.x);
    const ex = Math.cos(a), ey = Math.sin(a);
    const px = -ey, py = ex;
    ctx.fillStyle = winding ? '#ff3c5a' : '#b46aff';
    ctx.beginPath(); ctx.arc(sx + ex * 6 + px * 5, sy - 4 + ey * 6 + py * 5, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + ex * 6 - px * 5, sy - 4 + ey * 6 - py * 5, 4.5, 0, Math.PI * 2); ctx.fill();
    // Eye glow.
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#b46aff';
    ctx.beginPath(); ctx.arc(sx + ex * 6, sy - 4 + ey * 6, 16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Windup telegraph: red ring + mark — dodge now.
  if (winding) {
    ctx.strokeStyle = 'rgba(255,60,50,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, sy, 30 + Math.sin(game.animT * 20) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', sx, sy - 30);
  }
  // Health bar when hurt.
  if (e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 18, sy - 34, 36, 5);
    ctx.fillStyle = '#d94f3d';
    ctx.fillRect(sx - 18, sy - 34, 36 * Math.max(0, e.hp / e.maxHp), 5);
  }
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    const f = pt.life / pt.maxLife;
    ctx.globalAlpha = Math.max(0, f);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x - game.cam.x, pt.y - game.cam.y, pt.size * f + 1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const fl of game.floaters) {
    const f = fl.life / fl.maxLife;
    ctx.globalAlpha = Math.min(1, f * 2);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x - game.cam.x, fl.y - game.cam.y - (1 - f) * 30);
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, game) {
  const dn = game.dayNight;
  if (dn.weather === 'clear') return;
  const count = dn.weather === 'rain' ? 90 : 70;
  const wind = dn.wind * 60;
  for (let i = 0; i < count; i++) {
    const hx = hash2(i, 7, 3), hy = hash2(i, 13, 5);
    let x = ((hx * (VIEW_W + 200) + game.animT * wind) % (VIEW_W + 200)) - 100;
    let y;
    if (dn.weather === 'rain') {
      y = ((hy * (VIEW_H + 100) + game.animT * 520) % (VIEW_H + 100)) - 50;
      ctx.strokeStyle = 'rgba(160,200,235,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16); ctx.stroke();
    } else {
      y = ((hy * (VIEW_H + 100) + game.animT * (26 + hx * 30)) % (VIEW_H + 100)) - 50;
      const ember = hx > 0.72;
      ctx.fillStyle = ember ? 'rgba(255,150,60,0.75)' : 'rgba(216,201,168,0.55)';
      ctx.beginPath(); ctx.arc(x, y, ember ? 2.2 : 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawNight(ctx, game) {
  const daylight = daylightFactor(game.dayNight.time);
  const dark = 1 - daylight;
  if (dark < 0.04) return;
  getLightCanvas();
  lightCtx.globalCompositeOperation = 'source-over';
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.fillStyle = `rgba(6, 8, 22, ${dark * 0.86})`;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const p = game.player;
  const px = p.x - game.cam.x, py = p.y - game.cam.y;
  punchLight(px, py, p.torchLit ? 300 : 150, 0.95);
  for (const s of game.world.structures) {
    if (s.kind !== 'campfire') continue;
    punchLight(s.x - game.cam.x, s.y - game.cam.y, 230, 0.95);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm glow pools around firelight.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glowAt = (x, y, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,140,50,${alpha})`);
    g.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  if (p.torchLit) glowAt(px, py, 200, 0.16);
  for (const s of game.world.structures) {
    if (s.kind === 'campfire') glowAt(s.x - game.cam.x, s.y - game.cam.y, 210, 0.2);
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
  ctx.strokeStyle = '#8a6f3f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 6, y + h / 2 + 4.5);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(frac * 100)), x + w - 6, y + h / 2 + 4.5);
  ctx.textAlign = 'left';
}

export function drawHUD(ctx, game) {
  const p = game.player;
  const dn = game.dayNight;
  // Top-left vitals panel.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(14, 14, 268, 108, 10); ctx.fill(); ctx.stroke();
  bar(ctx, 26, 26, 244, 20, p.health / PLAYER.maxHealth, PALETTE.health, 'HEALTH', '♥');
  bar(ctx, 26, 52, 244, 20, p.hunger / PLAYER.maxHunger, PALETTE.hunger, 'HUNGER', '🍗');
  bar(ctx, 26, 78, 244, 20, p.thirst / PLAYER.maxThirst, PALETTE.thirst, 'THIRST', '💧');
  ctx.fillStyle = p.health < 30 ? '#ff6a5a' : PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(p.health < 30 ? '⚠ LOW HEALTH — eat or bandage!' : 'Survive 5 days in the Ashen Vale', 26, 114);

  // Top-centre clock + sky body.
  const body = skyBody(dn);
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 150, 14, 300, 52, 10); ctx.fill(); ctx.stroke();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(clockText(dn), VIEW_W / 2, 36);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  const phase = phaseName(dn.time);
  const bodyGlyph = body.kind === 'sun' ? '☀' : '☾';
  ctx.fillText(`${bodyGlyph} ${phase.toUpperCase()}  ·  ${dn.weather === 'ash' ? '🌋 ashfall' : dn.weather === 'rain' ? '🌧 rain' : '☀ clear'}  ·  ☠ ${game.stats.kills}`, VIEW_W / 2, 56);
  // Sun/moon arc dot.
  ctx.fillStyle = body.kind === 'sun' ? '#ffd94a' : '#d8d2f2';
  const bx = VIEW_W / 2 - 130 + body.x * 260;
  const by = 62 - body.y * 22;
  ctx.beginPath(); ctx.arc(bx, by, body.kind === 'sun' ? 9 : 7, 0, Math.PI * 2); ctx.fill();

  // Top-right: score + goal.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.beginPath(); ctx.roundRect(VIEW_W - 196, 14, 182, 52, 10); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`SCORE ${game.stats.score}`, VIEW_W - 28, 36);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('Goal: survive to Day 6 dawn', VIEW_W - 28, 56);
  ctx.textAlign = 'left';

  drawHotbar(ctx, game);
  drawOffscreenThreats(ctx, game);
  drawContextPrompt(ctx, game);

  // Damage vignette when hurt or starving.
  const low = p.health < 30 || p.hunger <= 0 || p.thirst <= 0;
  if (p.hurtT > 0 || low) {
    const a = p.hurtT > 0 ? Math.min(0.5, p.hurtT * 0.7) : 0.14 + Math.sin(game.animT * 4) * 0.06;
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.72);
    g.addColorStop(0, 'rgba(217,79,61,0)');
    g.addColorStop(1, `rgba(217,79,61,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawHotbar(ctx, game) {
  const p = game.player;
  const slot = 58, gap = 8;
  const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  const x0 = (VIEW_W - total) / 2, y0 = VIEW_H - slot - 14;
  HOTBAR.forEach((kind, i) => {
    const x = x0 + i * (slot + gap);
    const selected = i === p.selectedSlot;
    ctx.fillStyle = selected ? 'rgba(232,161,60,0.35)' : PALETTE.hudPanel;
    ctx.strokeStyle = selected ? '#ffd94a' : PALETTE.hudBorder;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.beginPath(); ctx.roundRect(x, y0, slot, slot, 8); ctx.fill(); ctx.stroke();
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_DEFS[kind].glyph, x + slot / 2, y0 + 32);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudText;
    const n = p.inv[kind] ?? 0;
    ctx.fillText(n > 0 ? String(n) : '—', x + slot / 2, y0 + 50);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(String(i + 1), x + 7, y0 + 13);
  });
  ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('1-6 select · F use · E gather/drink · C craft · B build · P pause', x0, y0 - 8);
}

function drawOffscreenThreats(ctx, game) {
  const cam = game.cam;
  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    const sx = e.x - cam.x, sy = e.y - cam.y;
    if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
    const dist = Math.hypot(e.x - game.player.x, e.y - game.player.y);
    if (dist > 850) continue;
    const cx = Math.max(30, Math.min(VIEW_W - 30, sx));
    const cy = Math.max(90, Math.min(VIEW_H - 90, sy));
    const a = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = e.kind === 'stalker' ? '#b46aff' : '#ff5a3c';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f2e8cf';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.kind === 'stalker' ? 'STALKER' : 'WOLF', cx, cy + 24);
    ctx.textAlign = 'left';
  }
}

function drawContextPrompt(ctx, game) {
  const p = game.player;
  let prompt = '';
  if (game.buildMode) prompt = 'BUILD MODE — click to place · 1-4 choose · B done';
  else if (game.pendingBuild) prompt = 'Click the ground to place it · right-click to cancel';
  else if (p.gatherTarget) prompt = `Hold E — ${p.gatherTarget.kind === 'tree' ? 'chop tree' : p.gatherTarget.kind === 'rock' ? 'mine stone' : p.gatherTarget.kind === 'bush' ? 'pick berries' : 'gather herbs'}`;
  else if (game.nearBedroll) prompt = 'E — sleep till dawn (+25 health)';
  else if (game.nearWaterNow) prompt = 'Hold E — drink from the water';
  else if (game.nearFire) prompt = 'Near campfire — C to craft, cook meat here';
  if (!prompt) return;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(prompt).width + 28;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.beginPath(); ctx.roundRect((VIEW_W - w) / 2, VIEW_H - 134, w, 32, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'center';
  ctx.fillText(prompt, VIEW_W / 2, VIEW_H - 113);
  ctx.textAlign = 'left';
}

// Full frame: world, entities, weather, night, then HUD.
export function renderFrame(ctx, game) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  if (game.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawWorld(ctx, game);
  for (const s of game.world.structures) drawStructure(ctx, game, s);
  for (const res of game.world.resources) drawResource(ctx, game, res);
  // Y-sorted creatures: player and enemies together.
  const actors = [{ y: game.player.y, draw: () => drawPlayer(ctx, game) }];
  for (const e of game.enemies) {
    if (e.hp > 0) actors.push({ y: e.y, draw: () => drawEnemy(ctx, game, e) });
  }
  actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());
  drawParticles(ctx, game);
  drawWeather(ctx, game);
  drawNight(ctx, game);
  ctx.restore();
  drawHUD(ctx, game);
}
