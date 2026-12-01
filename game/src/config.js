// EMBERFALL — Survive the Ashen Vale: tuning constants and shared enums.
// One job: every number the rest of the game balances against lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 48;
export const WORLD_TILES = 72;
export const WORLD_PX = TILE * WORLD_TILES;

// Day length in seconds; surviving WIN_DAYS whole days wins the game.
export const DAY_SECONDS = 110;
export const WIN_DAYS = 5;

// Tile kinds.
export const T = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4 };

// Player tuning.
export const PLAYER = {
  radius: 16,
  speed: 225,
  maxHealth: 100,
  maxHunger: 100,
  maxThirst: 100,
  // Hunger empties in ~5 min, thirst in ~3.5 min; both at 0 drain health.
  hungerDrainPerSec: 100 / 300,
  thirstDrainPerSec: 100 / 210,
  starveDamagePerSec: 2.2,
  gatherRange: 78,
  gatherSeconds: 0.85,
  attackRange: 82,
  attackArc: 1.9,
  attackCooldown: 0.42,
  punchDamage: 14,
  spearDamage: 42,
  drinkSeconds: 0.6,
};

// Enemy tuning: wolves hunt by day, shadow stalkers own the night.
export const ENEMY = {
  wolf: { hp: 60, speed: 132, damage: 12, radius: 17, windup: 0.45, range: 46, meat: 2, score: 1 },
  stalker: { hp: 85, speed: 168, damage: 18, radius: 18, windup: 0.38, range: 50, meat: 1, score: 2 },
};

// How many threats the Vale throws at the player, by day and by light.
export const SPAWN = {
  dayTarget: 2,
  nightTarget: 5,
  intervalSec: 6,
  minDistanceFromPlayer: 520,
};

// How far into the day each phase runs (fractions of one day).
export const CLOCK = {
  dawnEnd: 0.07,
  dayEnd: 0.5,
  duskEnd: 0.58,
  nightEnd: 0.93,
};

// Colours of the Vale, one palette for world and HUD alike.
export const PALETTE = {
  waterDeep: '#16324a',
  water: '#1d4b66',
  waterShallow: '#2a6b84',
  sand: '#c9b078',
  grass: '#5d8a43',
  grassDark: '#4c7537',
  forest: '#3e6b2f',
  forestDark: '#33592a',
  rock: '#7d7a72',
  rockDark: '#5f5c55',
  ash: '#d8c9a8',
  ember: '#ff9a3c',
  hudPanel: 'rgba(16, 20, 16, 0.78)',
  hudBorder: '#8a6f3f',
  hudText: '#f2e8cf',
  hudDim: '#b8a97f',
  health: '#d94f3d',
  hunger: '#e8a13c',
  thirst: '#4fa8d8',
  night: 'rgba(8, 10, 26, 0.82)',
};
