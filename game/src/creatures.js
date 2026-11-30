// Tidefall — threats. One job: the ember herons that hunt the marsh at night.
import { CFG } from './config.js';

// Ember heron: a tall wading bird gone wrong — long spear beak, ragged wings,
// ember-orange throat, and two red eyes that glow in the dark. It is NOT a
// wolf: it stalks on stilts, strikes with a peck, and flees firelight.
export function makeHeron(x, y, day) {
  return {
    kind: 'heron',
    x,
    y,
    hp: CFG.heronHp + (day - 1) * 8,
    maxHp: CFG.heronHp + (day - 1) * 8,
    speed: 96 + day * 7,
    state: 'stalk', // stalk | attack | flee
    attackCd: 0,
    peckT: 0,
    flap: Math.random() * Math.PI * 2,
    size: 1 + (day - 1) * 0.06,
  };
}

// How many herons the night should hold. Day scouts: one, at the edge.
export function heronCountFor(day, isDay) {
  if (isDay) return 1;
  return Math.min(5, 2 + day);
}

// Keep the pack topped up: spawn at the screen edge, away from firelight.
export function spawnHerons(state, rng) {
  const { day, isDay } = state.cycle;
  const want = heronCountFor(day, isDay);
  if (state.herons.length >= want) return;
  const p = state.player;
  for (let tries = 0; tries < 12 && state.herons.length < want; tries++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(560, 760);
    const x = p.x + Math.cos(angle) * dist;
    const y = p.y + Math.sin(angle) * dist;
    if (x < 60 || x > CFG.worldW - 60 || y < 60 || y > CFG.worldH - 60) continue;
    state.herons.push(makeHeron(x, y, day));
  }
}

// One frame of heron AI: stalk the player, peck in range, flee fire and spears.
export function updateHerons(state, dt) {
  const p = state.player;
  const isDay = state.cycle.isDay;
  const fireX = [];
  for (const s of state.structures) {
    if (s.kind === 'brazier') fireX.push({ x: s.x, y: s.y, r: 210 });
  }
  if (p.hasTorch && p.torchLit) fireX.push({ x: p.x, y: p.y, r: CFG.torchDeterRadius });

  for (const h of state.herons) {
    h.flap += dt * 6;
    if (h.attackCd > 0) h.attackCd -= dt;
    if (h.peckT > 0) h.peckT -= dt;

    const dPlayer = Math.hypot(p.x - h.x, p.y - h.y);
    let fleeing = false;
    for (const f of fireX) {
      if (Math.hypot(f.x - h.x, f.y - h.y) < f.r) {
        fleeing = true;
        break;
      }
    }
    if (p.onStilt) fleeing = true;

    if (fleeing) {
      h.state = 'flee';
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      h.x += (dx / d) * h.speed * 1.15 * dt;
      h.y += (dy / d) * h.speed * 1.15 * dt;
      continue;
    }

    if (isDay) {
      // Day scout: circles at a distance, watching. It will not close in.
      h.state = 'stalk';
      const want = 420;
      const dx = p.x - h.x;
      const dy = p.y - h.y;
      const d = Math.hypot(dx, dy) || 1;
      const radial = d > want ? 1 : -0.4;
      h.x += (dx / d) * radial * h.speed * 0.5 * dt;
      h.y += (dy / d) * radial * h.speed * 0.5 * dt;
      // Sidestep so it circles instead of beelining.
      h.x += (-dy / d) * h.speed * 0.35 * dt;
      h.y += (dx / d) * h.speed * 0.35 * dt;
      continue;
    }

    // Night: close in and peck.
    h.state = 'stalk';
    const dx = p.x - h.x;
    const dy = p.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 54) {
      h.x += (dx / d) * h.speed * dt;
      h.y += (dy / d) * h.speed * dt;
    } else if (h.attackCd <= 0) {
      h.attackCd = 1.4;
      h.peckT = 0.35;
      p.hp -= CFG.heronDps;
      p.hurtT = 0.6;
      state.addLog(`An ember heron pecked you! -${CFG.heronDps} health.`);
    }
  }

  // Cull herons that fled far off-screen.
  state.herons = state.herons.filter((h) => Math.hypot(h.x - p.x, h.y - p.y) < 1400);
}

// Spear thrust: damage the nearest heron in range, knock it back.
export function attackHeron(state, range, dmg) {
  const p = state.player;
  let best = null;
  let bestD = range;
  for (const h of state.herons) {
    const d = Math.hypot(h.x - p.x, h.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  if (!best) return false;
  best.hp -= dmg;
  const dx = best.x - p.x;
  const dy = best.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  best.x += (dx / d) * 70;
  best.y += (dy / d) * 70;
  state.addFloat(best.x, best.y - 40, `-${dmg}`, '#ff5a3c');
  if (best.hp <= 0) {
    state.herons = state.herons.filter((h) => h !== best);
    state.addLog('You drove off an ember heron!');
    state.addFloat(best.x, best.y - 60, '+1 Fiber', '#ffd24a');
    p.inv.fiber += 1;
  }
  return true;
}

// Nearest heron distance — drives the red warning banner.
export function nearestHeronDist(state) {
  const p = state.player;
  let best = Infinity;
  for (const h of state.herons) {
    best = Math.min(best, Math.hypot(h.x - p.x, h.y - p.y));
  }
  return best;
}
