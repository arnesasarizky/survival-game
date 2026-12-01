// EMBERFALL world generation: a procedural tile island with gatherable resources
// and player-built structures. One job: the ground under everything else.

import { TILE, WORLD_TILES, T } from './config.js';
import { makeRng, hash2 } from './random.js';

// A gatherable node sitting on one tile: tree, boulder, berry bush or herb patch.
export function makeResource(kind, tx, ty) {
  const base = { kind, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, hp: 3, maxHp: 3 };
  if (kind === 'tree') { base.hp = 3; base.maxHp = 3; base.yield = 'wood'; base.amount = 3; }
  if (kind === 'rock') { base.hp = 4; base.maxHp = 4; base.yield = 'stone'; base.amount = 3; }
  if (kind === 'bush') { base.hp = 2; base.maxHp = 2; base.yield = 'berry'; base.amount = 3; }
  if (kind === 'herb') { base.hp = 1; base.maxHp = 1; base.yield = 'herb'; base.amount = 2; }
  return base;
}

// A player-built structure: campfire, log wall, spikes or bedroll.
export function makeStructure(kind, tx, ty) {
  const base = { kind, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, hp: 100, maxHp: 100, lit: true };
  if (kind === 'campfire') { base.hp = 80; base.maxHp = 80; }
  if (kind === 'wall') { base.hp = 160; base.maxHp = 160; }
  if (kind === 'spike') { base.hp = 60; base.maxHp = 60; }
  if (kind === 'bedroll') { base.hp = 40; base.maxHp = 40; }
  return base;
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const n = WORLD_TILES;
  const tiles = new Uint8Array(n * n);
  // Low-frequency value noise: a coarse random grid, bilinearly smoothed.
  const grid = 13;
  const coarse = [];
  for (let i = 0; i < grid * grid; i++) coarse.push(rng.next());
  const noiseAt = (x, y) => {
    const gx = (x / n) * (grid - 1);
    const gy = (y / n) * (grid - 1);
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const x1 = Math.min(grid - 1, x0 + 1), y1 = Math.min(grid - 1, y0 + 1);
    const fx = gx - x0, fy = gy - y0;
    const s = (a, b, t) => a + (b - a) * (t * t * (3 - 2 * t));
    return s(
      s(coarse[y0 * grid + x0], coarse[y0 * grid + x1], fx),
      s(coarse[y1 * grid + x0], coarse[y1 * grid + x1], fx),
      fy,
    );
  };
  const cx = n / 2, cy = n / 2;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x - cx) / cx, dy = (y - cy) / cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const h = noiseAt(x, y) * 0.75 + (1 - dist) * 0.45 + hash2(x, y, 7) * 0.08;
      let tile = T.GRASS;
      if (h < 0.34) tile = T.WATER;
      else if (h < 0.40) tile = T.SAND;
      else if (h > 0.86) tile = T.ROCK;
      else if (noiseAt(x + 31, y + 17) > 0.62) tile = T.FOREST;
      tiles[y * n + x] = tile;
    }
  }
  // Scatter gatherables on fitting ground.
  const resources = [];
  const tryPlace = (kind, tileKinds, count) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 40) {
      const tx = rng.int(2, n - 3), ty = rng.int(2, n - 3);
      if (!tileKinds.includes(tiles[ty * n + tx])) continue;
      if (resources.some((r) => r.tx === tx && r.ty === ty)) continue;
      resources.push(makeResource(kind, tx, ty));
      placed++;
    }
  };
  tryPlace('tree', [T.FOREST, T.GRASS], 150);
  tryPlace('rock', [T.ROCK, T.GRASS], 70);
  tryPlace('bush', [T.GRASS, T.FOREST], 60);
  tryPlace('herb', [T.GRASS, T.FOREST], 55);

  // Spawn clearing near the island centre: flat grass, a few trees close by.
  const spawn = findSpawnTile(tiles);
  return { seed, tiles, resources, structures: [], spawn, size: n };
}

export function findSpawnTile(tiles) {
  const n = WORLD_TILES;
  let best = { x: n / 2, y: n / 2, score: -1 };
  for (let y = 6; y < n - 6; y++) {
    for (let x = 6; x < n - 6; x++) {
      if (tiles[y * n + x] !== T.GRASS) continue;
      const dx = x - n / 2, dy = y - n / 2;
      const score = 100 - Math.sqrt(dx * dx + dy * dy) + hash2(x, y, 3) * 4;
      if (score > best.score) best = { x, y, score };
    }
  }
  return { x: (best.x + 0.5) * TILE, y: (best.y + 0.5) * TILE, tx: best.x, ty: best.y };
}

export function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= world.size || ty >= world.size) return T.WATER;
  return world.tiles[ty * world.size + tx];
}

export function tileKindAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= world.size || ty >= world.size) return T.WATER;
  return world.tiles[ty * world.size + tx];
}

// Walkable ground: anything but water. Trees and boulders block as objects, not tiles.
export function isWalkableTile(world, px, py) {
  return tileAt(world, px, py) !== T.WATER;
}

export function resourceAt(world, tx, ty) {
  return world.resources.find((r) => r.tx === tx && r.ty === ty) ?? null;
}

export function structureAt(world, tx, ty) {
  return world.structures.find((s) => s.tx === tx && s.ty === ty) ?? null;
}

// True when a circle of radius r at (px, py) touches a solid object or deep water.
export function collidesWithWorld(world, px, py, r) {
  if (!isWalkableTile(world, px - r, py) || !isWalkableTile(world, px + r, py)
    || !isWalkableTile(world, px, py - r) || !isWalkableTile(world, px, py + r)) return true;
  for (const res of world.resources) {
    if (res.kind !== 'tree' && res.kind !== 'rock') continue;
    const dx = px - res.x, dy = py - res.y;
    if (dx * dx + dy * dy < (r + 20) * (r + 20)) return true;
  }
  for (const s of world.structures) {
    if (s.kind === 'bedroll') continue;
    const dx = px - s.x, dy = py - s.y;
    if (dx * dx + dy * dy < (r + 20) * (r + 20)) return true;
  }
  return false;
}

// Nearest gatherable node within range of a point, or null.
export function nearestResource(world, px, py, range) {
  let best = null, bestD = range * range;
  for (const res of world.resources) {
    const dx = res.x - px, dy = res.y - py;
    const d = dx * dx + dy * dy;
    if (d < bestD) { best = res; bestD = d; }
  }
  return best;
}

// Is this point close enough to open water to drink from it?
export function nearWater(world, px, py, range = 70) {
  const tx0 = Math.floor((px - range) / TILE), tx1 = Math.floor((px + range) / TILE);
  const ty0 = Math.floor((py - range) / TILE), ty1 = Math.floor((py + range) / TILE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileKindAt(world, tx, ty) === T.WATER) {
        const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
        if (Math.hypot(cx - px, cy - py) < range + TILE / 2) return true;
      }
    }
  }
  return false;
}

export function nearestCampfire(world, px, py, range = 260) {
  let best = null, bestD = range * range;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const dx = s.x - px, dy = s.y - py;
    const d = dx * dx + dy * dy;
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}
