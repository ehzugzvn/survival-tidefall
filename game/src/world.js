// Tidefall — terrain, tide and day/night. One job: the marsh itself.
import { CFG, ELEV } from './config.js';

export function makeWorld(rng) {
  const cols = CFG.worldW / CFG.tile;
  const rows = CFG.worldH / CFG.tile;
  const elev = new Uint8Array(cols * rows);
  for (let i = 0; i < elev.length; i++) elev[i] = ELEV.MUD;

  const set = (c, r, v) => {
    if (c >= 0 && c < cols && r >= 0 && r < rows) elev[r * cols + c] = v;
  };
  const blob = (cc, rr, rad, v) => {
    for (let r = rr - rad; r <= rr + rad; r++) {
      for (let c = cc - rad; c <= cc + rad; c++) {
        if ((c - cc) * (c - cc) + (r - rr) * (r - rr) <= rad * rad) set(c, r, v);
      }
    }
  };

  // Three winding blackwater channels, vertical-ish.
  for (let k = 0; k < 3; k++) {
    const baseC = 6 + k * 17 + rng.int(-2, 2);
    let c = baseC;
    for (let r = 0; r < rows; r++) {
      c += rng.int(-1, 1);
      c = Math.max(2, Math.min(cols - 3, c));
      set(c, r, ELEV.CHANNEL);
      set(c + 1, r, ELEV.CHANNEL);
      if (rng.chance(0.35)) set(c - 1, r, ELEV.CHANNEL);
    }
  }
  // Reed banks (elevation 2) scattered across the mud.
  for (let i = 0; i < 42; i++) blob(rng.int(2, cols - 3), rng.int(2, rows - 3), rng.int(2, 4), ELEV.BANK);
  // High ground (elevation 3) in a few dry islands.
  for (let i = 0; i < 13; i++) blob(rng.int(2, cols - 3), rng.int(2, rows - 3), rng.int(2, 3), ELEV.HIGH);

  // Safe home ground at world centre: a dry island the player starts on.
  const cc = Math.floor(cols / 2);
  const cr = Math.floor(rows / 2);
  blob(cc, cr, 3, ELEV.HIGH);
  blob(cc, cr, 5, ELEV.BANK);

  // Ember-lit reed tufts on bank tiles, rocks on mud/high tiles.
  const reeds = [];
  const rocks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const e = elev[r * cols + c];
      const x = c * CFG.tile + CFG.tile / 2;
      const y = r * CFG.tile + CFG.tile / 2;
      if (e === ELEV.BANK && rng.chance(0.5)) reeds.push({ x: x + rng.range(-14, 14), y: y + rng.range(-14, 14), s: rng.range(0.8, 1.3) });
      if ((e === ELEV.MUD || e === ELEV.HIGH) && rng.chance(0.08)) rocks.push({ x: x + rng.range(-10, 10), y: y + rng.range(-10, 10), s: rng.range(0.6, 1.4) });
    }
  }
  return { cols, rows, elev, reeds, rocks, spawn: { x: cc * CFG.tile + CFG.tile / 2, y: cr * CFG.tile + CFG.tile / 2 } };
}

export function elevAt(world, x, y) {
  const c = Math.floor(x / CFG.tile);
  const r = Math.floor(y / CFG.tile);
  if (c < 0 || c >= world.cols || r < 0 || r >= world.rows) return ELEV.MUD;
  return world.elev[r * world.cols + c];
}

// Tide level 0..1. 0 = low tide (mudflats exposed), 1 = high tide (low ground flooded).
// An explicit override pins the tide (used by staged screenshots).
export function tideLevel(time, override) {
  if (override !== null && override !== undefined) return override;
  return 0.5 + 0.5 * Math.sin((time / CFG.tidePeriod) * Math.PI * 2 - Math.PI / 2);
}

// Water depth at a world point, 0 = dry, 1 = deep channel water.
export function waterDepthAt(world, x, y, tide) {
  const e = elevAt(world, x, y);
  if (e === ELEV.CHANNEL) return 1;
  if (e === ELEV.MUD) return Math.max(0, (tide - 0.45) * 1.7);
  if (e === ELEV.BANK) return Math.max(0, (tide - 0.82) * 1.7);
  return 0;
}

// Day/night clock: day 1 starts at time 0.
export function cycleInfo(time) {
  const cycle = CFG.dayLength + CFG.nightLength;
  const t = time % cycle;
  const day = Math.floor(time / cycle) + 1;
  const isDay = t < CFG.dayLength;
  const phase = isDay ? t / CFG.dayLength : (t - CFG.dayLength) / CFG.nightLength;
  return { day, isDay, phase, t };
}

export function tideWord(tide, prevTide) {
  if (tide >= 0.97) return 'HIGH TIDE';
  if (tide <= 0.03) return 'LOW TIDE';
  // A pinned tide (staged shots set an override, so tide === prevTide
  // every frame) has no frame-to-frame direction: the old fallthrough
  // called it FALLING even at 0.88. Read the level instead — high water
  // reads RISING, low water reads FALLING. Live play is untouched: the
  // live tide moves every frame, so tide is never exactly prevTide.
  if (tide === prevTide) return tide >= 0.5 ? 'RISING' : 'FALLING';
  return tide > prevTide ? 'RISING' : 'FALLING';
}
