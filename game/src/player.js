// EMBERFALL player: movement, gathering, eating, drinking, combat and vitals.
// One job: everything the survivor does, and what the Vale does back to their body.

import { PLAYER, TILE, WORLD_PX, T } from './config.js';
import { emptyInventory, addItem, takeItem, eatEffect, HOTBAR } from './items.js';
import { collidesWithWorld, nearestResource, nearWater, nearestCampfire, resourceAt, structureAt, tileAt, makeStructure } from './world.js';
import { sfx } from './audio.js';

export function makePlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y,
    vx: 0, vy: 0,
    facing: 1, aimAngle: 0,
    health: PLAYER.maxHealth, hunger: 88, thirst: 82,
    inv: emptyInventory(),
    selectedSlot: 0, // index into HOTBAR
    attackCooldown: 0,
    swingT: 0, // swing animation timer
    swingAngle: 0,
    gatherTarget: null, gatherT: 0,
    drinkT: 0,
    hurtT: 0, // brief invulnerability after a hit
    moving: false,
    walkPhase: 0,
    torchLit: false,
    dead: false, deathCause: '',
  };
}

export function selectedItemKind(player) {
  return HOTBAR[player.selectedSlot];
}

export function hasSpear(player) {
  return (player.inv.spear ?? 0) > 0;
}

export function hasTorch(player) {
  return (player.inv.torch ?? 0) > 0;
}

// Move the player with collision; returns true when actually moving.
export function movePlayer(game, dt, mx, my) {
  const p = game.player;
  const speed = PLAYER.speed * (p.hunger <= 0 || p.thirst <= 0 ? 0.8 : 1);
  const nx = p.x + mx * speed * dt;
  const ny = p.y + my * speed * dt;
  if (!collidesWithWorld(game.world, nx, p.y, PLAYER.radius)) p.x = nx;
  if (!collidesWithWorld(game.world, p.x, ny, PLAYER.radius)) p.y = ny;
  p.x = Math.max(24, Math.min(WORLD_PX - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD_PX - 24, p.y));
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.walkPhase += dt * 11;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  }
  return p.moving;
}

// Drain hunger/thirst; starving or parched drains health. Returns 'starved' | 'parched' | null.
export function drainVitals(game, dt) {
  const p = game.player;
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrainPerSec * dt);
  p.thirst = Math.max(0, p.thirst - PLAYER.thirstDrainPerSec * dt);
  if (p.hunger <= 0 || p.thirst <= 0) {
    p.health -= PLAYER.starveDamagePerSec * dt;
    if (p.health <= 0) return p.hunger <= 0 ? 'starved' : 'parched';
  }
  return null;
}

export function healPlayer(p, n) {
  p.health = Math.min(PLAYER.maxHealth, p.health + n);
}

// Eat/drink the selected hotbar item. Returns a message for the popup, or null.
export function useSelectedItem(game) {
  const p = game.player;
  const kind = selectedItemKind(p);
  if (kind === 'spear' || kind === 'torch') {
    if (kind === 'torch' && hasTorch(p)) {
      p.torchLit = !p.torchLit;
      return p.torchLit ? 'Torch lit' : 'Torch out';
    }
    return null;
  }
  const effect = eatEffect(kind);
  if (!effect) return null;
  if ((p.inv[kind] ?? 0) <= 0) return 'Nothing to eat';
  if (kind === 'bandage' && p.health >= PLAYER.maxHealth) return 'Already healthy';
  if ((kind === 'berry' || kind === 'cooked') && p.hunger >= PLAYER.maxHunger) return 'Already full';
  takeItem(p.inv, kind, 1);
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + effect.hunger);
  p.thirst = Math.min(PLAYER.maxThirst, p.thirst + effect.thirst);
  healPlayer(p, effect.health);
  sfx.eat(game.audio);
  game.stats.eaten += 1;
  return effect.label;
}

// Hold E near a node to gather it; hold E near water to drink. Call every frame.
export function updateGathering(game, dt, holdingE) {
  const p = game.player;
  const world = game.world;
  const res = nearestResource(world, p.x, p.y, PLAYER.gatherRange);
  const water = !res && nearWater(world, p.x, p.y);
  if (!holdingE || (!res && !water)) {
    p.gatherTarget = null;
    p.gatherT = 0;
    p.drinkT = 0;
    return;
  }
  if (water) {
    p.drinkT += dt;
    if (p.drinkT >= PLAYER.drinkSeconds) {
      p.drinkT = 0;
      p.thirst = Math.min(PLAYER.maxThirst, p.thirst + 26);
      sfx.drink(game.audio);
      game.addFloater(p.x, p.y - 26, '+26 thirst', '#4fa8d8');
      game.stats.drunk += 1;
    }
    return;
  }
  if (p.gatherTarget !== res) { p.gatherTarget = res; p.gatherT = 0; }
  p.gatherT += dt;
  if (p.gatherT >= PLAYER.gatherSeconds) {
    p.gatherT = 0;
    res.hp -= 1;
    sfx.chop(game.audio);
    game.addParticles(res.x, res.y - 10, res.kind === 'tree' ? '#a4713a' : res.kind === 'rock' ? '#9a978e' : '#c65a7a', 8);
    if (res.hp <= 0) {
      addItem(p.inv, res.yield, res.amount);
      game.addFloater(res.x, res.y - 30, `+${res.amount} ${res.yield}`, '#f2e8cf');
      game.addParticles(res.x, res.y - 10, '#f2e8cf', 12);
      sfx.pickup(game.audio);
      game.stats.gathered += res.amount;
      world.resources = world.resources.filter((r) => r !== res);
      p.gatherTarget = null;
    }
  }
}

// Start a spear swing (or punch when unarmed). Returns true when a swing began.
export function tryAttack(game) {
  const p = game.player;
  if (p.attackCooldown > 0) return false;
  p.attackCooldown = PLAYER.attackCooldown;
  p.swingT = 0.22;
  p.swingAngle = p.aimAngle;
  sfx.swing(game.audio);
  return true;
}

// Resolve one swing against every enemy in the arc. Returns kills this swing.
export function resolveAttack(game) {
  const p = game.player;
  const range = PLAYER.attackRange;
  const damage = hasSpear(p) ? PLAYER.spearDamage : PLAYER.punchDamage;
  let kills = 0;
  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > range + e.radius) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - p.swingAngle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff > PLAYER.attackArc / 2 + 0.35) continue;
    damageEnemy(game, e, damage, ang);
    if (e.hp <= 0) kills += 1;
  }
  return kills;
}

export function damageEnemy(game, enemy, damage, angle) {
  enemy.hp -= damage;
  enemy.flashT = 0.15;
  const kb = 260;
  enemy.x += Math.cos(angle) * kb * 0.06;
  enemy.y += Math.sin(angle) * kb * 0.06;
  enemy.knockT = 0.12;
  game.addFloater(enemy.x, enemy.y - 26, `-${damage}`, '#ffd94a');
  game.addParticles(enemy.x, enemy.y, '#ffd94a', 10);
  game.hitstop = Math.max(game.hitstop, 0.06);
  game.shake = Math.max(game.shake, 5);
  sfx.hit(game.audio);
  if (enemy.hp <= 0) {
    const p = game.player;
    addItem(p.inv, 'meat', enemy.def.meat);
    game.addFloater(enemy.x, enemy.y - 44, `+${enemy.def.meat} raw meat`, '#d97b6b');
    game.addParticles(enemy.x, enemy.y, '#d94f3d', 16);
    game.stats.kills += 1;
    game.stats.score += enemy.def.score * 10;
    sfx.wolfDie(game.audio);
  }
}

// Hurt the player; returns true when this hit killed them.
export function hurtPlayer(game, damage, cause) {
  const p = game.player;
  if (p.hurtT > 0 || p.dead) return false;
  p.health -= damage;
  p.hurtT = 0.7;
  game.shake = Math.max(game.shake, 8);
  game.addParticles(p.x, p.y, '#d94f3d', 12);
  sfx.hurt(game.audio);
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
    p.deathCause = cause;
    return true;
  }
  return false;
}

// Place a built item from the build menu at a world point. Returns a message or null.
export function placeStructure(game, kind, wx, wy) {
  const p = game.player;
  const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
  if (Math.hypot(wx - p.x, wy - p.y) > 190) return 'Too far to build there';
  if (tileAt(game.world, wx, wy) === T.WATER) return 'Cannot build on water';
  if (resourceAt(game.world, tx, ty)) return 'Something grows there';
  if (structureAt(game.world, tx, ty)) return 'Already built there';
  game.world.structures.push(makeStructure(kind, tx, ty));
  sfx.build(game.audio);
  game.addParticles(wx, wy, '#ff9a3c', 12);
  game.stats.built += 1;
  return null;
}
