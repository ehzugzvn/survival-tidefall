// Tidefall — crafting. One job: recipes, costs, and what gets built.
import { itemCount } from './player.js';

// Every recipe: id, name, cost, what it makes, one-line pitch.
// "Spend one resource to save another" is the loop: wood+stone buys safety,
// fiber buys health, a crab buys a full belly — but only beside a brazier.
export const RECIPES = [
  {
    id: 'stilt', name: 'Stilt Shelter', kind: 'structure',
    cost: { wood: 8, fiber: 4 },
    desc: 'Raised dry platform, safe from herons.',
  },
  {
    id: 'brazier', name: 'Ember Brazier', kind: 'structure',
    cost: { wood: 5, stone: 3 },
    desc: 'Firelight and warmth. Herons fear it.',
  },
  {
    id: 'spear', name: 'Marsh Spear', kind: 'item',
    cost: { wood: 3, stone: 2 },
    desc: 'Fight back: 15 damage per thrust.',
  },
  {
    id: 'torch', name: 'Reed Torch', kind: 'item',
    cost: { wood: 2, fiber: 1 },
    desc: 'Light in hand. Herons keep their distance.',
  },
  {
    id: 'meal', name: 'Cooked Crab', kind: 'item', needsBrazier: true,
    cost: { crab: 1 },
    desc: '+46 hunger, +10 health. Needs a brazier nearby.',
  },
  {
    id: 'bandage', name: 'Fiber Bandage', kind: 'item',
    cost: { fiber: 3 },
    desc: '+26 health, right when you need it.',
  },
];

export const COST_LABELS = { wood: 'Wood', fiber: 'Fiber', stone: 'Stone', crab: 'Crab', fruit: 'Plum' };

export function canCraft(p, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if (itemCount(p, item) < n) return false;
  }
  return true;
}

export function craftBlockedReason(p, recipe, nearBrazier) {
  if (recipe.needsBrazier && !nearBrazier) return 'NEED BRAZIER';
  if (!canCraft(p, recipe)) return 'NEED MORE';
  return 'READY';
}

// Spend the cost and apply the result. Structures land beside the player;
// items go to the pack (or the hand for spear/torch).
// Returns {ok, message} for the event log.
export function craft(p, recipe, nearBrazier, structures) {
  if (recipe.needsBrazier && !nearBrazier) {
    return { ok: false, message: 'Cooked Crab needs a brazier nearby.' };
  }
  if (!canCraft(p, recipe)) {
    return { ok: false, message: `Not enough for ${recipe.name}.` };
  }
  for (const [item, n] of Object.entries(recipe.cost)) {
    if (item === 'spear' || item === 'torch') continue;
    p.inv[item] -= n;
  }
  if (recipe.kind === 'structure') {
    const angle = -Math.PI / 2 + (structures.length % 3 - 1) * 0.9;
    const dist = recipe.id === 'stilt' ? 120 : 95;
    structures.push({
      kind: recipe.id,
      x: p.x + Math.cos(angle) * dist,
      y: p.y + Math.sin(angle) * dist,
      builtAt: 0,
    });
    return { ok: true, message: `Built a ${recipe.name}!` };
  }
  if (recipe.id === 'spear') {
    p.hasSpear = true;
    return { ok: true, message: 'Crafted a Marsh Spear. Press 1 to wield it.' };
  }
  if (recipe.id === 'torch') {
    p.hasTorch = true;
    p.torchLit = true;
    return { ok: true, message: 'Crafted a Reed Torch. Herons keep their distance.' };
  }
  p.inv[recipe.id] = (p.inv[recipe.id] || 0) + 1;
  return { ok: true, message: `Crafted ${recipe.name}.` };
}
