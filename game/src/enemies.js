// EMBERFALL enemies: wolves by day, shadow stalkers by night.
// One job: spawning, hunting, telegraphing attacks, and dying loudly.

import { ENEMY, SPAWN, TILE, T } from './config.js';
import { makeRng } from './random.js';
import { tileAt, nearestCampfire } from './world.js';
import { hurtPlayer } from './player.js';
import { sfx } from './audio.js';

export function makeEnemy(kind, x, y, day) {
  const def = ENEMY[kind];
  const scale = 1 + (day - 1) * 0.06;
  return {
    kind, def,
    x, y,
    hp: Math.round(def.hp * scale), maxHp: Math.round(def.hp * scale),
    speed: def.speed * (0.92 + Math.random() * 0.16),
    state: 'hunt', // 'hunt' | 'windup' | 'lunge' | 'recover'
    stateT: 0,
    attackAngle: 0,
    flashT: 0,
    knockT: 0,
    growlT: 2 + Math.random() * 4,
    wanderAngle: Math.random() * Math.PI * 2,
    bobPhase: Math.random() * Math.PI * 2,
  };
}

// How many enemies the night (or day) wants alive right now.
export function spawnTarget(isNight, day) {
  if (!isNight) return Math.min(SPAWN.dayTarget, 1 + day);
  return Math.min(SPAWN.nightTarget + day, 9);
}

export function spawnEnemy(game, rng) {
  const night = game.isNight;
  const kind = night && rng.chance(0.62) ? 'stalker' : 'wolf';
  // Spawn just off-screen, on walkable ground.
  for (let tries = 0; tries < 12; tries++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = SPAWN.minDistanceFromPlayer + rng.range(0, 260);
    const x = game.player.x + Math.cos(angle) * dist;
    const y = game.player.y + Math.sin(angle) * dist;
    if (tileAt(game.world, x, y) === T.WATER) continue;
    if (x < 60 || y < 60 || x > game.world.size * TILE - 60 || y > game.world.size * TILE - 60) continue;
    const e = makeEnemy(kind, x, y, game.dayNight.day);
    game.enemies.push(e);
    if (kind === 'stalker') sfx.growl(game.audio);
    return e;
  }
  return null;
}

// Keep the threat pressure up; call once a second from the main loop.
export function updateSpawning(game, dt, rng) {
  game.spawnTimer -= dt;
  if (game.spawnTimer > 0) return;
  game.spawnTimer = SPAWN.intervalSec;
  const target = spawnTarget(game.isNight, game.dayNight.day);
  const alive = game.enemies.filter((e) => e.hp > 0).length;
  if (alive < target) spawnEnemy(game, rng);
}

// One enemy's brain: hunt, telegraph (windup flash), lunge, recover.
export function updateEnemy(game, e, dt) {
  const p = game.player;
  if (e.flashT > 0) e.flashT -= dt;
  if (e.knockT > 0) { e.knockT -= dt; return; }
  const dx = p.x - e.x, dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx);
  e.bobPhase += dt * 6;

  // Stalkers shy from lit campfire glow unless the prey is inside it.
  let speedMul = 1;
  if (e.kind === 'stalker') {
    const fire = nearestCampfire(game.world, e.x, e.y, 170);
    if (fire && dist > 120) speedMul = 0.45;
  }

  e.growlT -= dt;
  if (e.growlT <= 0 && dist < 420) {
    e.growlT = 5 + Math.random() * 6;
    if (e.kind === 'wolf') sfx.growl(game.audio);
  }

  e.stateT -= dt;
  if (e.state === 'hunt') {
    // Wolves circle a little before committing; stalkers run straight in.
    let moveAngle = angle;
    if (e.kind === 'wolf' && dist < 190) moveAngle = angle + Math.sin(e.bobPhase * 0.5) * 0.7;
    e.x += Math.cos(moveAngle) * e.speed * speedMul * dt;
    e.y += Math.sin(moveAngle) * e.speed * speedMul * dt;
    if (dist < e.def.range + 6 && e.stateT <= 0) {
      e.state = 'windup';
      e.stateT = e.def.windup;
      e.attackAngle = angle;
    }
  } else if (e.state === 'windup') {
    // Telegraph: the beast rears back and flashes — the player's cue to dodge.
    e.x -= Math.cos(e.attackAngle) * 26 * dt;
    e.y -= Math.sin(e.attackAngle) * 26 * dt;
    if (e.stateT <= 0) {
      e.state = 'lunge';
      e.stateT = 0.16;
    }
  } else if (e.state === 'lunge') {
    e.x += Math.cos(e.attackAngle) * 430 * dt;
    e.y += Math.sin(e.attackAngle) * 430 * dt;
    if (dist < e.def.range + 26 && p.hurtT <= 0) {
      hurtPlayer(game, e.def.damage, e.kind === 'wolf' ? 'mauled by a wolf' : 'taken by a shadow stalker');
    }
    if (e.stateT <= 0) {
      e.state = 'recover';
      e.stateT = 0.7;
    }
  } else if (e.state === 'recover') {
    if (e.stateT <= 0) { e.state = 'hunt'; e.stateT = 0; }
  }

  // Spikes wound beasts that blunder onto them.
  for (const s of game.world.structures) {
    if (s.kind !== 'spike') continue;
    const sx = s.x - e.x, sy = s.y - e.y;
    if (sx * sx + sy * sy < 30 * 30) {
      e.hp -= 24 * dt * 4;
      if (Math.random() < dt * 6) game.addParticles(e.x, e.y, '#c8b98a', 4);
    }
  }

  // Walls and trees block beasts (cheap circle push-out).
  pushOutOfSolids(game, e);
}

function pushOutOfSolids(game, e) {
  const r = e.def.radius;
  for (const res of game.world.resources) {
    if (res.kind !== 'tree' && res.kind !== 'rock') continue;
    const dx = e.x - res.x, dy = e.y - res.y;
    const d = Math.hypot(dx, dy);
    if (d < r + 20 && d > 0.01) {
      e.x = res.x + (dx / d) * (r + 20);
      e.y = res.y + (dy / d) * (r + 20);
    }
  }
  for (const s of game.world.structures) {
    if (s.kind === 'bedroll') continue;
    const dx = e.x - s.x, dy = e.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d < r + 20 && d > 0.01) {
      e.x = s.x + (dx / d) * (r + 20);
      e.y = s.y + (dy / d) * (r + 20);
      if (s.kind === 'wall') {
        s.hp -= 14 * 0.016;
        if (s.hp <= 0) game.world.structures = game.world.structures.filter((q) => q !== s);
      }
    }
  }
}

export function makeSpawner(seed) {
  return makeRng(seed ^ 0x51ab3f);
}
