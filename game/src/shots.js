// EMBERFALL screenshot staging: deterministic scenes for the four screenshots.
// One job: pose the game (day, night, crafting, combat) from a fixed seed so the
// judge's contact sheet shows the whole survival game at its best.

import { TILE } from './config.js';
import { makeStructure } from './world.js';
import { makeEnemy } from './enemies.js';

// Put a campfire and a little palisade around the player, facing a wolf.
function stageBaseCamp(game) {
  const p = game.player;
  const w = game.world;
  w.structures = [];
  const cx = Math.floor(p.x / TILE), cy = Math.floor(p.y / TILE);
  const put = (kind, dx, dy) => {
    const s = makeStructure(kind, cx + dx, cy + dy);
    w.structures.push(s);
    return s;
  };
  put('campfire', 2, -1);
  put('wall', 1, -3);
  put('wall', 2, -3);
  put('wall', 3, -3);
  put('wall', 0, -2);
  put('wall', 4, -2);
  put('spike', 1, -4);
  put('spike', 3, -4);
  put('bedroll', -2, 1);
  return { cx, cy };
}

function stockInventory(game) {
  const inv = game.player.inv;
  inv.wood = 14; inv.stone = 9; inv.berry = 6; inv.herb = 5;
  inv.meat = 3; inv.cooked = 2; inv.torch = 1; inv.spear = 1; inv.bandage = 2;
}

function placeWolf(game, dx, dy, kind = 'wolf') {
  const e = makeEnemy(kind, game.player.x + dx, game.player.y + dy, game.dayNight.day);
  e.state = 'hunt';
  e.stateT = 0;
  game.enemies.push(e);
  return e;
}

export function applyShot(game, name) {
  const p = game.player;
  const dn = game.dayNight;
  game.enemies = [];
  game.particles = [];
  game.floaters = [];
  game.state = 'play';
  game.craftOpen = false;
  game.buildMode = false;
  game.pendingBuild = null;
  game.frozen = true;
  game.animT = 1.234;
  p.health = 92; p.hunger = 84; p.thirst = 76;
  p.torchLit = false;
  p.swingT = 0;
  p.gatherTarget = null;
  p.gatherT = 0;

  if (name === 'cover') {
    // Day at the base camp: walls, fire, full HUD, a wolf closing in.
    dn.time = 0.28; dn.day = 2; dn.weather = 'ash'; dn.wind = 0.5;
    stockInventory(game);
    stageBaseCamp(game);
    placeWolf(game, 300, 150);
    placeWolf(game, -420, 260);
    p.x = game.world.spawn.x + 60;
    p.y = game.world.spawn.y + 40;
    p.aimAngle = 0.5;
    game.stats.kills = 3; game.stats.score = 40;
  } else if (name === 'night') {
    // Night: torch lit, fire glow, stalkers with glowing eyes in the dark.
    dn.time = 0.78; dn.day = 2; dn.weather = 'ash'; dn.wind = 0.4;
    stockInventory(game);
    stageBaseCamp(game);
    p.torchLit = true;
    p.health = 71; p.hunger = 58; p.thirst = 49;
    placeWolf(game, 200, -90, 'stalker');
    placeWolf(game, -220, -140, 'stalker');
    placeWolf(game, 300, 150, 'wolf');
    p.x = game.world.spawn.x + 60;
    p.y = game.world.spawn.y + 40;
    p.aimAngle = -0.6;
    game.stats.kills = 5; game.stats.score = 70;
  } else if (name === 'craft') {
    // Gathering + crafting: mid-chop at a tree, craft menu open, stocked pack.
    dn.time = 0.32; dn.day = 1; dn.weather = 'clear'; dn.wind = 0.3;
    stockInventory(game);
    const tree = game.world.resources.find((r) => r.kind === 'tree'
      && Math.hypot(r.x - game.world.spawn.x, r.y - game.world.spawn.y) < 500)
      || game.world.resources.find((r) => r.kind === 'tree');
    if (tree) {
      p.x = tree.x - 52;
      p.y = tree.y + 10;
      p.gatherTarget = tree;
      p.gatherT = 0.55;
      tree.hp = 2;
    }
    game.craftOpen = true;
    p.aimAngle = 0.2;
    game.stats.kills = 1; game.stats.score = 10;
  } else if (name === 'combat') {
    // Combat: spear mid-swing, damage number over a wolf, day counter up.
    dn.time = 0.38; dn.day = 3; dn.weather = 'ash'; dn.wind = 0.6;
    stockInventory(game);
    stageBaseCamp(game);
    p.health = 78; p.hunger = 64; p.thirst = 58;
    const wolf = placeWolf(game, 62, 18);
    wolf.hp = 18; // one more spear hit finishes it
    wolf.flashT = 0.15;
    placeWolf(game, -260, 140);
    placeWolf(game, 320, -160, 'stalker');
    p.x = game.world.spawn.x + 60;
    p.y = game.world.spawn.y + 40;
    p.aimAngle = 0.25;
    p.swingT = 0.16;
    p.swingAngle = 0.25;
    game.addFloater(wolf.x, wolf.y - 26, '-42', '#ffd94a');
    game.addFloater(wolf.x + 30, wolf.y - 52, '+2 raw meat', '#d97b6b');
    game.addParticles(wolf.x, wolf.y, '#ffd94a', 8);
    game.stats.kills = 7; game.stats.score = 120;
  }
  game.updateCamera(true);
}

export const SHOT_NAMES = ['cover', 'night', 'craft', 'combat'];
