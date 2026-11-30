// Tidefall — the player. One job: Sela's body, needs and carried goods.
import { CFG, ELEV } from './config.js';
import { elevAt, waterDepthAt } from './world.js';

export function makePlayer(spawn) {
  return {
    name: 'Sela',
    x: spawn.x,
    y: spawn.y,
    radius: CFG.playerRadius,
    hp: CFG.maxHp,
    maxHp: CFG.maxHp,
    hunger: 82,
    maxHunger: CFG.maxHunger,
    facing: 1, // 1 = right, -1 = left
    moving: false,
    wading: false,
    inDeep: false,
    nearBrazier: false,
    onStilt: false,
    swingT: 0, // 0 = idle, >0 = mid-swing progress 0..1
    swingKind: 'gather',
    hurtT: 0,
    healT: 0,
    inv: { wood: 0, fiber: 0, stone: 0, crab: 0, fruit: 0, meal: 0, bandage: 0 },
    hasSpear: false,
    hasTorch: false,
    torchLit: false,
    hotbar: ['spear', 'torch', 'meal', 'bandage', 'fruit'],
    selected: 0,
  };
}

// Count of an item, counting equipped gear as well as the pack.
export function itemCount(p, id) {
  if (id === 'spear') return p.hasSpear ? 1 : 0;
  if (id === 'torch') return p.hasTorch ? 1 : 0;
  return p.inv[id] || 0;
}

export function eatFood(p, log) {
  // Best food first: cooked meal, then marsh plum, then raw crab.
  if (p.inv.meal > 0) {
    p.inv.meal -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 46);
    p.hp = Math.min(p.maxHp, p.hp + 10);
    log('Ate a cooked crab meal. +46 hunger, +10 health.');
    return true;
  }
  if (p.inv.fruit > 0) {
    p.inv.fruit -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 14);
    log('Ate a marsh plum. +14 hunger.');
    return true;
  }
  if (p.inv.crab > 0) {
    p.inv.crab -= 1;
    p.hunger = Math.min(p.maxHunger, p.hunger + 9);
    log('Ate a raw crab. +9 hunger. (Cook it at a brazier for more.)');
    return true;
  }
  log('Nothing to eat — gather plums or crabs first.');
  return false;
}

export function useBandage(p, log) {
  if (p.inv.bandage > 0) {
    p.inv.bandage -= 1;
    p.hp = Math.min(p.maxHp, p.hp + 26);
    log('Wrapped a fiber bandage. +26 health.');
    return true;
  }
  log('No bandage — craft one from 3 fiber.');
  return false;
}

// One frame of player life: movement, wading, hunger, starvation, shelter.
export function updatePlayer(p, input, world, tide, structures, dt, log) {
  const ax = input.axis();
  p.moving = ax.x !== 0 || ax.y !== 0;
  if (ax.x !== 0) p.facing = ax.x > 0 ? 1 : -1;

  const depth = waterDepthAt(world, p.x, p.y, tide);
  p.wading = depth > 0.05 && depth < 0.75;
  p.inDeep = depth >= 0.75;
  const speed = p.wading || p.inDeep ? CFG.wadeSpeed : CFG.walkSpeed;

  let nx = p.x + ax.x * speed * dt;
  let ny = p.y + ax.y * speed * dt;
  nx = Math.max(p.radius, Math.min(CFG.worldW - p.radius, nx));
  ny = Math.max(p.radius, Math.min(CFG.worldH - p.radius, ny));
  p.x = nx;
  p.y = ny;

  // Shelter check: standing on a stilt platform, or beside a lit brazier.
  p.onStilt = false;
  p.nearBrazier = false;
  for (const s of structures) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (s.kind === 'stilt' && d < 62) p.onStilt = true;
    if (s.kind === 'brazier' && d < 130) p.nearBrazier = true;
  }

  // Hunger drains; at zero, starvation bites.
  p.hunger = Math.max(0, p.hunger - CFG.hungerDrain * dt);
  if (p.hunger <= 0) {
    p.hp -= CFG.starveDps * dt;
    p.hurtT = Math.max(p.hurtT, 0.4);
  }
  // Deep channel water drags you under.
  if (p.inDeep && !p.onStilt) {
    p.hp -= CFG.deepWaterDps * dt;
    p.hurtT = Math.max(p.hurtT, 0.4);
  }
  // Warmth by the brazier slowly mends you.
  if (p.nearBrazier && p.hp < p.maxHp) {
    p.healT += dt;
    if (p.healT > 1) {
      p.hp = Math.min(p.maxHp, p.hp + CFG.fireHeal);
      p.healT = 0;
    }
  }
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.swingT > 0) p.swingT = Math.min(1, p.swingT + dt / CFG.swingTime);
  if (p.swingT >= 1) p.swingT = 0;
}

export function startSwing(p, kind) {
  if (p.swingT > 0) return false;
  p.swingT = 0.001;
  p.swingKind = kind;
  return true;
}

export function swingDone(p) {
  return p.swingT === 0;
}
