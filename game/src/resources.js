// Tidefall — gatherables. One job: what the marsh gives you, and what it drops.
import { CFG, ELEV } from './config.js';
import { elevAt } from './world.js';

// Node kinds: driftwood (wood), reed tuft (fiber), boulder (stone),
// marsh plum bush (fruit), scuttling crab (crab). Crabs wander a little.
export const NODE_DEFS = {
  driftwood: { label: 'Driftwood', drop: 'wood', amount: 2, hits: 3, color: '#8a6b46' },
  reed: { label: 'Reed Tuft', drop: 'fiber', amount: 2, hits: 2, color: '#5d8a3c' },
  rock: { label: 'Boulder', drop: 'stone', amount: 2, hits: 3, color: '#8d8a82' },
  plum: { label: 'Plum Bush', drop: 'fruit', amount: 2, hits: 2, color: '#7a4a8a' },
  crab: { label: 'Mud Crab', drop: 'crab', amount: 1, hits: 1, color: '#c65a2e' },
};

export function makeResources(world, rng) {
  const nodes = [];
  const cols = world.cols;
  const rows = world.rows;
  const tryPlace = (kind, count, elevOk) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const c = rng.int(2, cols - 3);
      const r = rng.int(2, rows - 3);
      const e = world.elev[r * cols + c];
      if (!elevOk(e)) continue;
      const x = c * CFG.tile + rng.range(6, CFG.tile - 6);
      const y = r * CFG.tile + rng.range(6, CFG.tile - 6);
      if (Math.hypot(x - world.spawn.x, y - world.spawn.y) < 120) continue;
      nodes.push({
        kind,
        x,
        y,
        hp: NODE_DEFS[kind].hits,
        maxHp: NODE_DEFS[kind].hits,
        seed: rng.next(),
        wander: 0,
      });
      placed++;
    }
  };
  tryPlace('driftwood', 26, (e) => e === ELEV.MUD || e === ELEV.BANK);
  tryPlace('reed', 30, (e) => e === ELEV.BANK || e === ELEV.MUD);
  tryPlace('rock', 20, (e) => e === ELEV.MUD || e === ELEV.HIGH);
  tryPlace('plum', 14, (e) => e === ELEV.BANK || e === ELEV.HIGH);
  tryPlace('crab', 16, (e) => e === ELEV.MUD);
  return nodes;
}

// Nearest node within gather range of a point, or null.
export function nearestNode(nodes, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// One hit on a node. Returns a drop {item, amount, done} or null.
export function hitNode(node) {
  if (node.hp <= 0) return null;
  node.hp -= 1;
  const def = NODE_DEFS[node.kind];
  if (node.hp <= 0) {
    return { item: def.drop, amount: def.amount, done: true, label: def.label };
  }
  return { item: null, amount: 0, done: false, label: def.label };
}

// Crabs scuttle: small random drift, staying on mud.
export function updateNodes(nodes, world, dt, rng) {
  for (const n of nodes) {
    if (n.kind !== 'crab' || n.hp <= 0) continue;
    n.wander -= dt;
    if (n.wander <= 0) {
      n.wander = rng.range(1.5, 4);
      n.vx = rng.range(-14, 14);
      n.vy = rng.range(-14, 14);
    }
    const nx = n.x + (n.vx || 0) * dt;
    const ny = n.y + (n.vy || 0) * dt;
    if (elevAt(world, nx, ny) === ELEV.MUD) {
      n.x = nx;
      n.y = ny;
    }
  }
}

// A node that was fully gathered grows back after a while (keeps the loop alive).
export function regrowNodes(nodes, dt) {
  for (const n of nodes) {
    if (n.hp > 0) continue;
    n.regrow = (n.regrow || 0) + dt;
    if (n.regrow > 45) {
      n.hp = n.maxHp;
      n.regrow = 0;
    }
  }
}
