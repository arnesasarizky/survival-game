// EMBERFALL UI: title, pause and end screens, the craft menu and the build bar.
// One job: every panel that is not the world or the HUD.

import { VIEW_W, VIEW_H, PALETTE, WIN_DAYS } from './config.js';
import { RECIPES, craftBlockReason, costText } from './crafting.js';
import { ITEM_DEFS } from './items.js';
import { clockText } from './daynight.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 15, 12, 0.88)';
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function centered(ctx, text, y, size, color, bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8, 10, 8, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  centered(ctx, '🔥 EMBERFALL 🔥', 190, 64, '#ff9a3c');
  centered(ctx, 'Survive the Ashen Vale', 240, 30, PALETTE.hudText);
  panel(ctx, VIEW_W / 2 - 330, 280, 660, 250);
  const lines = [
    'Gather wood, stone, berries and herbs — hold E beside them.',
    'Craft torches, spears and bandages — C opens the craft menu.',
    'Build campfires, walls and spikes — B opens the build bar.',
    'Wolves hunt by day. Shadow stalkers own the night.',
    'Eat berries, drink at the water, cook wolf meat at a fire.',
    `Survive ${WIN_DAYS} days. Dawn of day ${WIN_DAYS + 1} is victory.`,
  ];
  lines.forEach((line, i) => centered(ctx, line, 318 + i * 34, 17, PALETTE.hudText, false));
  const pulse = 0.65 + Math.sin(game.animT * 3) * 0.35;
  ctx.save();
  ctx.globalAlpha = pulse;
  centered(ctx, '▶  Press ENTER or click to begin  ◀', 600, 24, '#ffd94a');
  ctx.restore();
  centered(ctx, 'WASD move · Mouse aim · Click / Space attack · F use item · P pause', 650, 15, PALETTE.hudDim, false);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 8, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  centered(ctx, 'PAUSED', 300, 56, PALETTE.hudText);
  centered(ctx, 'The Vale waits. The wolves do not sleep, but they will wait.', 350, 18, PALETTE.hudDim, false);
  centered(ctx, 'P / Esc — resume    ·    R — restart from day 1', 410, 20, '#ffd94a', false);
}

function statLine(ctx, label, value, y) {
  ctx.font = '20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(label, VIEW_W / 2 - 220, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(String(value), VIEW_W / 2 + 220, y);
  ctx.textAlign = 'left';
}

export function drawEndScreen(ctx, game) {
  const won = game.state === 'win';
  ctx.fillStyle = won ? 'rgba(20, 26, 10, 0.72)' : 'rgba(20, 6, 6, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  centered(ctx, won ? '☀ YOU SURVIVED ☀' : '💀 THE VALE CLAIMS YOU', 170, 54, won ? '#ffd94a' : '#ff6a5a');
  if (!won) centered(ctx, game.player.deathCause || 'You did not survive', 215, 22, PALETTE.hudText, false);
  else centered(ctx, `Dawn of day ${WIN_DAYS + 1} — the ash settles, and you are still standing.`, 215, 22, PALETTE.hudText, false);
  panel(ctx, VIEW_W / 2 - 260, 260, 520, 260);
  statLine(ctx, 'Days survived', game.dayNight.day - (won ? 1 : 0) + (won ? 0 : 0), 310);
  statLine(ctx, 'Score', game.stats.score, 344);
  statLine(ctx, 'Beasts slain', game.stats.kills, 378);
  statLine(ctx, 'Resources gathered', game.stats.gathered, 412);
  statLine(ctx, 'Things crafted & built', game.stats.crafted + game.stats.built, 446);
  statLine(ctx, 'Meals eaten · drinks taken', `${game.stats.eaten} · ${game.stats.drunk}`, 480);
  const pulse = 0.65 + Math.sin(game.animT * 3) * 0.35;
  ctx.save();
  ctx.globalAlpha = pulse;
  centered(ctx, 'Press R or click to play again', 580, 24, '#ffd94a');
  ctx.restore();
}

// Craft menu: right-side panel with the four hand recipes. Returns row hit-boxes.
export function craftMenuRows(game) {
  const rows = [];
  const handRecipes = RECIPES.filter((r) => !r.build);
  handRecipes.forEach((r, i) => {
    rows.push({ recipe: r, x: 868, y: 150 + i * 74, w: 380, h: 66 });
  });
  return rows;
}

export function drawCraftMenu(ctx, game) {
  ctx.fillStyle = 'rgba(8, 10, 8, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const rows = craftMenuRows(game);
  const panelBottom = rows[rows.length - 1].y + rows[rows.length - 1].h + 44;
  panel(ctx, 848, 76, 420, panelBottom - 76);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.fillText('🔨 CRAFT  (C to close)', 872, 112);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(game.nearFire ? '🔥 Campfire near — cooking unlocked' : 'No campfire near — cooking locked', 872, 134);
  for (const row of craftMenuRows(game)) {
    const r = row.recipe;
    const reason = craftBlockReason(r, game.player.inv, game.nearFire);
    const ok = reason === null;
    ctx.fillStyle = ok ? 'rgba(232,161,60,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = ok ? '#e8a13c' : 'rgba(138,111,63,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(row.x, row.y, row.w, row.h, 8); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = ok ? PALETTE.hudText : PALETTE.hudDim;
    ctx.fillText(`${r.key}. ${r.name}`, row.x + 12, row.y + 24);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = ok ? PALETTE.hudDim : '#8a6f5a';
    ctx.fillText(ok ? r.hint : reason, row.x + 12, row.y + 46);
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#ffd94a' : PALETTE.hudDim;
    ctx.fillText(costText(r), row.x + row.w - 12, row.y + 24);
    ctx.textAlign = 'left';
  }
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText('Click a recipe or press its number. Build items live under B.', 872, rows[rows.length - 1].y + rows[rows.length - 1].h + 26);
}

// Which craft row (if any) sits under a click. Returns the recipe or null.
export function craftMenuClick(game, x, y) {
  for (const row of craftMenuRows(game)) {
    if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) return row.recipe;
  }
  return null;
}

// Build bar: bottom strip with the four structures. Returns option hit-boxes.
export function buildBarOptions(game) {
  const builds = RECIPES.filter((r) => r.build);
  return builds.map((r, i) => ({ recipe: r, x: VIEW_W / 2 - 250 + i * 128, y: VIEW_H - 190, w: 118, h: 64 }));
}

export function drawBuildBar(ctx, game) {
  panel(ctx, VIEW_W / 2 - 270, VIEW_H - 202, 540, 88);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.fillText('🏕 BUILD — pick one, then click the ground near you', VIEW_W / 2 - 254, VIEW_H - 178);
  for (const opt of buildBarOptions(game)) {
    const r = opt.recipe;
    const reason = craftBlockReason(r, game.player.inv, true);
    const ok = reason === null;
    const selected = game.pendingBuild === r.id;
    ctx.fillStyle = selected ? 'rgba(232,161,60,0.4)' : ok ? 'rgba(232,161,60,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = selected ? '#ffd94a' : '#8a6f3f';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.beginPath(); ctx.roundRect(opt.x, opt.y, opt.w, opt.h, 8); ctx.fill(); ctx.stroke();
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_DEFS[r.id].glyph, opt.x + opt.w / 2, opt.y + 28);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = ok || selected ? PALETTE.hudText : PALETTE.hudDim;
    ctx.fillText(r.name, opt.x + opt.w / 2, opt.y + 46);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#ffd94a' : '#8a6f5a';
    ctx.fillText(ok ? costText(r) : reason, opt.x + opt.w / 2, opt.y + 59);
    ctx.textAlign = 'left';
  }
}

export function buildBarClick(game, x, y) {
  for (const opt of buildBarOptions(game)) {
    if (x >= opt.x && x <= opt.x + opt.w && y >= opt.y && y <= opt.y + opt.h) return opt.recipe;
  }
  return null;
}

// Ghost preview of the structure about to be placed.
export function drawBuildGhost(ctx, game) {
  if (!game.pendingBuild) return;
  const wx = game.input.mouseX + game.cam.x, wy = game.input.mouseY + game.cam.y;
  const sx = game.input.mouseX, sy = game.input.mouseY;
  const dist = Math.hypot(wx - game.player.x, wy - game.player.y);
  const ok = dist <= 190;
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = ok ? '#7fc46a' : '#d94f3d';
  ctx.beginPath(); ctx.arc(sx, sy, 22, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ITEM_DEFS[game.pendingBuild].glyph, sx, sy + 8);
  ctx.restore();
  ctx.textAlign = 'left';
}
