// EMBERFALL item definitions: what the player carries, gathers, eats and crafts with.
// One job: the catalogue of things, their names, icons (drawn glyphs) and effects.

export const ITEM_DEFS = {
  wood:    { name: 'Wood',    glyph: '🪵', color: '#a4713a', desc: 'Sturdy branch wood. Fuel and building stock.' },
  stone:   { name: 'Stone',   glyph: '🪨', color: '#9a978e', desc: 'Flint-grey stone. Tools, walls, campfires.' },
  berry:   { name: 'Berries', glyph: '🫐', color: '#c65a7a', desc: 'Sweet vale berries. Eat: +22 hunger.' },
  herb:    { name: 'Herbs',   glyph: '🌿', color: '#7fc46a', desc: 'Bitter healing herbs. Bandages and bedrolls.' },
  meat:    { name: 'Raw Meat', glyph: '🥩', color: '#d97b6b', desc: 'Wolf meat. Cook it at a campfire first.' },
  cooked:  { name: 'Cooked Meat', glyph: '🍖', color: '#e8a13c', desc: 'Fire-roasted meat. Eat: +38 hunger, +12 health.' },
  torch:   { name: 'Torch',   glyph: '🔥', color: '#ff9a3c', desc: 'A burning brand. Light that keeps the dark back.' },
  spear:   { name: 'Spear',   glyph: '🗡️', color: '#d8d2c0', desc: 'A flint-tipped spear. Swing: heavy damage.' },
  bandage: { name: 'Bandage', glyph: '🩹', color: '#efe6c8', desc: 'Herb poultice. Use: +35 health.' },
  wall:    { name: 'Log Wall', glyph: '🪵', color: '#a4713a', desc: 'Build: a log wall that blocks beasts.' },
  spike:   { name: 'Spikes',  glyph: '⚔️', color: '#c8b98a', desc: 'Build: sharpened stakes that wound attackers.' },
  campfire:{ name: 'Campfire', glyph: '🔥', color: '#ff9a3c', desc: 'Build: light, warmth, and a place to cook.' },
  bedroll: { name: 'Bedroll',  glyph: '🛏️', color: '#8a6f9a', desc: 'Build: sleep till dawn, +25 health.' },
};

// The six hotbar slots, in order: what keys 1-6 select.
export const HOTBAR = ['spear', 'torch', 'berry', 'cooked', 'bandage', 'meat'];

export function emptyInventory() {
  return {
    wood: 0, stone: 0, berry: 0, herb: 0, meat: 0, cooked: 0,
    torch: 0, spear: 0, bandage: 0, wall: 0, spike: 0, campfire: 0, bedroll: 0,
  };
}

export function addItem(inv, kind, n = 1) {
  if (inv[kind] === undefined) inv[kind] = 0;
  inv[kind] += n;
}

export function takeItem(inv, kind, n = 1) {
  if ((inv[kind] ?? 0) < n) return false;
  inv[kind] -= n;
  return true;
}

export function countItem(inv, kind) {
  return inv[kind] ?? 0;
}

// What eating or drinking this item does; null when it is not food.
export function eatEffect(kind) {
  if (kind === 'berry') return { hunger: 22, thirst: 4, health: 0, label: '+22 hunger' };
  if (kind === 'cooked') return { hunger: 38, thirst: 0, health: 12, label: '+38 hunger, +12 health' };
  if (kind === 'bandage') return { hunger: 0, thirst: 0, health: 35, label: '+35 health' };
  return null;
}
