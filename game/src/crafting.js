// EMBERFALL crafting: every recipe, its cost, and whether the campfire is needed.
// One job: turn gathered stock into tools, food and shelter.

import { countItem, takeItem, addItem } from './items.js';

// cost: what the recipe spends. needsFire: only craftable near a lit campfire.
// build: the recipe places a structure instead of adding an inventory item.
export const RECIPES = [
  { id: 'torch',    name: 'Torch',    cost: { wood: 2 },                 hint: 'Light for the night', key: '1' },
  { id: 'spear',    name: 'Spear',    cost: { wood: 2, stone: 1 },      hint: 'Heavy damage, long reach', key: '2' },
  { id: 'bandage',  name: 'Bandage',  cost: { herb: 2 },                hint: 'Heals 35 health', key: '3' },
  { id: 'cooked',   name: 'Cook Meat', cost: { meat: 1 },               hint: 'Needs a campfire', needsFire: true, key: '4' },
  { id: 'campfire', name: 'Campfire', cost: { wood: 2, stone: 3 },      hint: 'Build: light + cooking', build: true, key: '5' },
  { id: 'wall',     name: 'Log Wall', cost: { wood: 3 },                hint: 'Build: blocks beasts', build: true, key: '6' },
  { id: 'spike',    name: 'Spikes',   cost: { wood: 2, stone: 1 },      hint: 'Build: wounds attackers', build: true, key: '7' },
  { id: 'bedroll',  name: 'Bedroll',  cost: { herb: 3, wood: 2 },       hint: 'Build: sleep till dawn', build: true, key: '8' },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

// Why this recipe cannot be crafted right now, or null when it can.
export function craftBlockReason(recipe, inv, nearFire) {
  for (const [kind, n] of Object.entries(recipe.cost)) {
    if (countItem(inv, kind) < n) return `need ${n - countItem(inv, kind)} more ${kind}`;
  }
  if (recipe.needsFire && !nearFire) return 'needs a campfire nearby';
  return null;
}

export function canCraft(recipe, inv, nearFire) {
  return craftBlockReason(recipe, inv, nearFire) === null;
}

// Spend the cost and grant the result. Returns the granted item id, or null.
export function doCraft(recipe, inv) {
  for (const [kind, n] of Object.entries(recipe.cost)) {
    if (!takeItem(inv, kind, n)) return null;
  }
  if (!recipe.build) addItem(inv, recipe.id, 1);
  return recipe.id;
}

export function costText(recipe) {
  return Object.entries(recipe.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
}
