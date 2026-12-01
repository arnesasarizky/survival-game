// EMBERFALL boot and main loop: one loop, four screens, the whole survival game.
// ?seed=N fixes the island. ?shot=cover|night|craft|combat (with &seed=N) poses that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { VIEW_W, VIEW_H, WORLD_PX, WIN_DAYS, TILE } from './config.js';
import { generateWorld, nearWater, nearestCampfire } from './world.js';
import {
  makePlayer, movePlayer, drainVitals, updateGathering, tryAttack, resolveAttack,
  useSelectedItem, placeStructure, healPlayer,
} from './player.js';
import { makeSpawner, updateSpawning, updateEnemy } from './enemies.js';
import { makeDayNight, updateDayNight, isNight, phaseName } from './daynight.js';
import { makeInput, keyDown, keyPressed, moveVector, endFrameInput } from './input.js';
import { makeAudio, unlockAudio, sfx, updateAmbient } from './audio.js';
import { renderFrame } from './render.js';
import {
  drawTitle, drawPause, drawEndScreen, drawCraftMenu, craftMenuClick,
  drawBuildBar, buildBarClick, drawBuildGhost,
} from './ui.js';
import { RECIPES, recipeById, craftBlockReason, doCraft } from './crafting.js';
import { HOTBAR, takeItem } from './items.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 2147483647);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = makeInput(canvas);
const audio = makeAudio();

function createGame(gameSeed) {
  const world = generateWorld(gameSeed);
  const game = {
    seed: gameSeed,
    world,
    player: makePlayer(world.spawn),
    dayNight: makeDayNight(gameSeed),
    enemies: [],
    particles: [],
    floaters: [],
    cam: { x: 0, y: 0 },
    animT: 0,
    shake: 0,
    hitstop: 0,
    spawnTimer: 4,
    state: 'title', // 'title' | 'play' | 'pause' | 'dead' | 'win'
    stats: { score: 0, kills: 0, gathered: 0, crafted: 0, built: 0, eaten: 0, drunk: 0 },
    craftOpen: false,
    buildMode: false,
    pendingBuild: null,
    nearFire: false,
    nearWaterNow: false,
    nearBedroll: false,
    isNight: false,
    frozen: false,
    input,
    audio,
    spawner: makeSpawner(gameSeed),
    addParticles(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 120;
        this.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
          life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 2 + Math.random() * 3,
        });
      }
    },
    addFloater(x, y, text, color) {
      this.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
    },
    updateCamera(snap) {
      const tx = Math.max(0, Math.min(WORLD_PX - VIEW_W, this.player.x - VIEW_W / 2));
      const ty = Math.max(0, Math.min(WORLD_PX - VIEW_H, this.player.y - VIEW_H / 2));
      if (snap) { this.cam.x = tx; this.cam.y = ty; return; }
      this.cam.x += (tx - this.cam.x) * 0.12;
      this.cam.y += (ty - this.cam.y) * 0.12;
    },
  };
  game.updateCamera(true);
  return game;
}

let game = createGame(seed);

function announce(message) {
  status.textContent = message;
}

function startGame() {
  unlockAudio(audio);
  game.state = 'play';
  game.craftOpen = false;
  game.buildMode = false;
  game.pendingBuild = null;
  announce('Playing. Survive 5 days in the Ashen Vale.');
}

function restartGame() {
  const fresh = createGame(Math.floor(Math.random() * 2147483647));
  const keepInput = game.input, keepAudio = game.audio;
  game = fresh;
  game.input = keepInput;
  game.audio = keepAudio;
  window.__emberfall.game = game;
  startGame();
}

function endGame(won) {
  game.state = won ? 'win' : 'dead';
  game.craftOpen = false;
  game.buildMode = false;
  game.pendingBuild = null;
  if (won) sfx.win(audio);
  else sfx.lose(audio);
  announce(won
    ? `You survived ${WIN_DAYS} days. Score ${game.stats.score}.`
    : `You died: ${game.player.deathCause}. Score ${game.stats.score}.`);
}

function craftRecipe(recipe) {
  const reason = craftBlockReason(recipe, game.player.inv, game.nearFire);
  if (reason) {
    game.addFloater(game.player.x, game.player.y - 30, reason, '#ff8a7a');
    return false;
  }
  doCraft(recipe, game.player.inv);
  game.stats.crafted += 1;
  sfx.craft(audio);
  game.addFloater(game.player.x, game.player.y - 30, `Crafted ${recipe.name}`, '#ffd94a');
  return true;
}

function tryPlaceBuild(kind, wx, wy) {
  const recipe = recipeById(kind);
  if (!recipe) return;
  const reason = craftBlockReason(recipe, game.player.inv, true);
  if (reason) {
    game.addFloater(game.player.x, game.player.y - 30, reason, '#ff8a7a');
    return;
  }
  const err = placeStructure(game, kind, wx, wy);
  if (typeof err === 'string') {
    game.addFloater(game.player.x, game.player.y - 30, err, '#ff8a7a');
    return;
  }
  for (const [item, n] of Object.entries(recipe.cost)) takeItem(game.player.inv, item, n);
  game.pendingBuild = null;
  game.buildMode = false;
}

function trySleep() {
  const p = game.player;
  const dn = game.dayNight;
  const phase = phaseName(dn.time);
  if (phase !== 'night' && phase !== 'dusk') {
    game.addFloater(p.x, p.y - 30, 'Too early to sleep', '#ff8a7a');
    return;
  }
  dn.day += 1;
  dn.time = 0.04;
  healPlayer(p, 25);
  game.addFloater(p.x, p.y - 30, 'Slept till dawn  +25 health', '#ffd94a');
  sfx.dawn(audio);
  if (dn.day > WIN_DAYS) endGame(true);
}

function hotbarHit(x, y) {
  const slot = 58, gap = 8;
  const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
  const x0 = (VIEW_W - total) / 2, y0 = VIEW_H - slot - 14;
  if (y < y0 || y > y0 + slot || x < x0 || x > x0 + total) return -1;
  return Math.floor((x - x0) / (slot + gap));
}

function handleClick() {
  if (!input.clicked) return;
  const x = input.mouseX, y = input.mouseY;
  if (game.state === 'title') { startGame(); return; }
  if (game.state === 'dead' || game.state === 'win') { restartGame(); return; }
  if (game.state === 'pause') { game.state = 'play'; return; }
  if (game.state !== 'play') return;
  unlockAudio(audio);
  if (game.craftOpen) {
    const recipe = craftMenuClick(game, x, y);
    if (recipe) craftRecipe(recipe);
    return;
  }
  if (game.buildMode) {
    const recipe = buildBarClick(game, x, y);
    if (recipe) {
      const reason = craftBlockReason(recipe, game.player.inv, true);
      game.pendingBuild = reason ? null : recipe.id;
      if (reason) game.addFloater(game.player.x, game.player.y - 30, reason, '#ff8a7a');
      return;
    }
    if (game.pendingBuild) {
      tryPlaceBuild(game.pendingBuild, x + game.cam.x, y + game.cam.y);
      return;
    }
    return;
  }
  if (game.pendingBuild) {
    tryPlaceBuild(game.pendingBuild, x + game.cam.x, y + game.cam.y);
    return;
  }
  const slot = hotbarHit(x, y);
  if (slot >= 0) {
    game.player.selectedSlot = slot;
    return;
  }
  // Otherwise: a spear swing toward the mouse.
  if (tryAttack(game)) resolveAttack(game);
}

function handleKeys() {
  if (game.state === 'title') {
    if (keyPressed(input, 'Enter') || keyPressed(input, 'Space')) startGame();
    return;
  }
  if (game.state === 'dead' || game.state === 'win') {
    if (keyPressed(input, 'KeyR') || keyPressed(input, 'Enter')) restartGame();
    return;
  }
  if (game.state === 'pause') {
    if (keyPressed(input, 'KeyP') || keyPressed(input, 'Escape')) game.state = 'play';
    else if (keyPressed(input, 'KeyR')) restartGame();
    return;
  }
  if (game.state !== 'play') return;
  if (keyPressed(input, 'KeyP') || keyPressed(input, 'Escape')) {
    game.state = 'pause';
    game.craftOpen = false;
    game.buildMode = false;
    game.pendingBuild = null;
    announce('Paused.');
    return;
  }
  if (keyPressed(input, 'KeyC')) {
    game.craftOpen = !game.craftOpen;
    if (game.craftOpen) { game.buildMode = false; game.pendingBuild = null; }
    return;
  }
  if (keyPressed(input, 'KeyB')) {
    game.buildMode = !game.buildMode;
    if (game.buildMode) game.craftOpen = false;
    else game.pendingBuild = null;
    return;
  }
  if (keyPressed(input, 'KeyF')) {
    const msg = useSelectedItem(game);
    if (msg) game.addFloater(game.player.x, game.player.y - 30, msg, '#f2e8cf');
    return;
  }
  if (keyPressed(input, 'KeyE') && game.nearBedroll) {
    trySleep();
    return;
  }
  if (keyPressed(input, 'Space')) {
    if (tryAttack(game)) resolveAttack(game);
    return;
  }
  // Number keys: hotbar select, or build/craft choice when a menu is open.
  for (let i = 0; i < 6; i++) {
    if (!keyPressed(input, `Digit${i + 1}`)) continue;
    if (game.craftOpen) {
      const hand = RECIPES.filter((r) => !r.build);
      if (hand[i]) craftRecipe(hand[i]);
    } else if (game.buildMode) {
      const builds = RECIPES.filter((r) => r.build);
      if (builds[i]) {
        const reason = craftBlockReason(builds[i], game.player.inv, true);
        game.pendingBuild = reason ? null : builds[i].id;
        if (reason) game.addFloater(game.player.x, game.player.y - 30, reason, '#ff8a7a');
      }
    } else {
      game.player.selectedSlot = i;
    }
  }
}

function update(dt) {
  const p = game.player;
  const dn = game.dayNight;
  game.animT += dt;
  if (game.hitstop > 0) {
    game.hitstop -= dt;
    return;
  }
  // Aim follows the mouse.
  p.aimAngle = Math.atan2(input.mouseY + game.cam.y - p.y, input.mouseX + game.cam.x - p.x);
  if (p.attackCooldown > 0) p.attackCooldown -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;

  const mv = moveVector(input);
  movePlayer(game, dt, mv.x, mv.y);

  // Hold-to-attack with the mouse.
  if (input.mouseDown && !game.craftOpen && !game.buildMode && !game.pendingBuild) {
    if (tryAttack(game)) resolveAttack(game);
  }

  const events = updateDayNight(dn, dt);
  for (const ev of events) {
    if (ev === 'new-day') {
      if (dn.day > WIN_DAYS) { endGame(true); return; }
      game.addFloater(p.x, p.y - 40, `— DAY ${dn.day} —`, '#ffd94a');
    }
    if (ev === 'phase:dawn') sfx.dawn(audio);
    if (ev === 'phase:night') sfx.night(audio);
  }
  game.isNight = isNight(dn.time);

  const death = drainVitals(game, dt);
  if (death) {
    p.dead = true;
    p.deathCause = death === 'starved' ? 'starved in the Ashen Vale' : 'died of thirst in the Ashen Vale';
    endGame(false);
    return;
  }
  // Catch-all: any other route that drove health to zero is still death.
  if (p.health <= 0 && !p.dead) {
    p.dead = true;
    p.deathCause = p.deathCause || 'slain in the Ashen Vale';
    endGame(false);
    return;
  }
  if (p.dead) { endGame(false); return; }

  updateGathering(game, dt, keyDown(input, 'KeyE'));
  game.nearFire = nearestCampfire(game.world, p.x, p.y) !== null;
  game.nearWaterNow = nearWater(game.world, p.x, p.y);
  game.nearBedroll = game.world.structures.some((s) => s.kind === 'bedroll'
    && Math.hypot(s.x - p.x, s.y - p.y) < 80);

  updateSpawning(game, dt, game.spawner);
  for (const e of game.enemies) updateEnemy(game, e, dt);
  game.enemies = game.enemies.filter((e) => e.hp > 0);

  for (const pt of game.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
    pt.life -= dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const fl of game.floaters) fl.life -= dt;
  game.floaters = game.floaters.filter((fl) => fl.life > 0);

  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 26);
  updateAmbient(audio, dt, dn.weather);
  game.updateCamera(false);
}

function draw() {
  renderFrame(ctx, game);
  if (game.craftOpen) drawCraftMenu(ctx, game);
  if (game.buildMode) {
    drawBuildBar(ctx, game);
    drawBuildGhost(ctx, game);
  } else if (game.pendingBuild) {
    drawBuildGhost(ctx, game);
  }
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'pause') drawPause(ctx);
  else if (game.state === 'dead' || game.state === 'win') drawEndScreen(ctx, game);
}

// Debug + play-test hook: the harness drives the real game through this.
window.__emberfall = {
  game,
  start: startGame,
  restart: restartGame,
  setTime(t) { game.dayNight.time = t; },
  setDay(d) { game.dayNight.day = d; },
  give(kind, n = 1) { game.player.inv[kind] = (game.player.inv[kind] ?? 0) + n; },
  hurt(n) { game.player.health -= n; },
  state() { return game.state; },
};

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  handleClick();
  if (!game.frozen && game.state === 'play') update(dt);
  else if (!game.frozen) game.animT += dt; // menus and title keep their flicker
  draw();
  endFrameInput(input);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'play') game.state = 'pause';
});

if (shotName) {
  applyShot(game, shotName);
  let painted = 0;
  const paint = () => {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  announce('Emberfall. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}
