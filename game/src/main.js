// Tidefall — boot and main loop. One job: wire the twelve modules together
// and run the game: update the marsh, then draw it, sixty times a second.
import { CFG } from './config.js';
import { makeRng } from './random.js';
import { Input } from './input.js';
import { makeWorld, tideLevel, waterDepthAt, cycleInfo, tideWord } from './world.js';
import { makePlayer, updatePlayer, startSwing, eatFood, useBandage } from './player.js';
import { makeResources, nearestNode, hitNode, updateNodes, regrowNodes } from './resources.js';
import { RECIPES, craft } from './crafting.js';
import { spawnHerons, updateHerons, attackHeron } from './creatures.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { parseShotParams, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.canvasW;
canvas.height = CFG.canvasH;

const params = parseShotParams(window.location.search);
const rng = makeRng(params.seed);
const world = makeWorld(rng);
const player = makePlayer(world.spawn);
const nodes = makeResources(world, rng);
const input = new Input(canvas);

const state = {
  time: 0,
  timeScale: 1,
  tide: 0.2,
  prevTide: 0.2,
  tideOverride: null,
  tideWord: 'LOW TIDE',
  cycle: cycleInfo(0),
  world,
  rng,
  player,
  nodes,
  structures: [],
  herons: [],
  floats: [],
  log: [],
  objective: 'Gather wood & fiber — raise the Stilt Shelter before night',
  craftOpen: false,
  gameOver: false,
  won: false,
  shot: null,
  cam: { x: 0, y: 0 },
  pendingSwing: null, // { kind: 'gather'|'attack', node }
  addLog(line) {
    this.log.push(line);
    if (this.log.length > 6) this.log.shift();
  },
  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color: color || '#ffd24a', age: 0, life: 1.4 });
    if (this.floats.length > 12) this.floats.shift();
  },
};

applyShot(state, params.shot);

function centerCamera() {
  const p = state.player;
  state.cam.x = Math.max(0, Math.min(CFG.worldW - CFG.canvasW, p.x - CFG.canvasW / 2));
  state.cam.y = Math.max(0, Math.min(CFG.worldH - CFG.canvasH, p.y - CFG.canvasH / 2));
}

function tryGather() {
  const p = state.player;
  const node = nearestNode(state.nodes, p.x, p.y, CFG.gatherRange);
  if (!node) {
    state.addLog('Nothing to gather in reach — walk closer.');
    return;
  }
  if (startSwing(p, 'gather')) state.pendingSwing = { kind: 'gather', node };
}

function tryAttack() {
  const p = state.player;
  const dmg = p.hasSpear ? CFG.spearDmg : CFG.handDmg;
  if (startSwing(p, 'attack')) state.pendingSwing = { kind: 'attack', dmg };
}

function resolveSwing() {
  const s = state.pendingSwing;
  state.pendingSwing = null;
  if (!s) return;
  const p = state.player;
  if (s.kind === 'gather' && s.node && s.node.hp > 0) {
    const drop = hitNode(s.node);
    if (drop && drop.done) {
      p.inv[drop.item] = (p.inv[drop.item] || 0) + drop.amount;
      state.addFloat(s.node.x, s.node.y - 30, `+${drop.amount} ${drop.item === 'wood' ? 'Wood' : drop.item === 'fiber' ? 'Fiber' : drop.item === 'stone' ? 'Stone' : drop.item === 'crab' ? 'Crab' : 'Plum'}`, '#ffd24a');
      state.addLog(`Gathered ${drop.label} +${drop.amount}.`);
    } else if (drop) {
      state.addFloat(s.node.x, s.node.y - 30, '…', '#ffffff');
    }
  } else if (s.kind === 'attack') {
    attackHeron(state, CFG.attackRange, s.dmg);
  }
}

function useSelectedSlot() {
  const p = state.player;
  const id = p.hotbar[p.selected];
  if (id === 'meal') {
    if (p.inv.meal > 0) eatFood(p, (m) => state.addLog(m));
    else state.addLog('No cooked meal — craft one at a brazier.');
  } else if (id === 'bandage') {
    useBandage(p, (m) => state.addLog(m));
  } else if (id === 'fruit') {
    if (p.inv.fruit > 0) eatFood(p, (m) => state.addLog(m));
    else state.addLog('No plums — gather them from plum bushes.');
  } else if (id === 'torch') {
    if (p.hasTorch) {
      p.torchLit = !p.torchLit;
      state.addLog(p.torchLit ? 'Torch lit. Herons keep their distance.' : 'Torch out.');
    } else {
      state.addLog('No torch — craft one from 2 wood + 1 fiber.');
    }
  } else if (id === 'spear') {
    state.addLog(p.hasSpear ? 'Spear ready. Click a heron to thrust.' : 'No spear — craft one from 3 wood + 2 stone.');
  }
}

function handleInput() {
  const p = state.player;
  if (input.wasPressed('KeyC')) state.craftOpen = !state.craftOpen;
  if (input.wasPressed('KeyF')) eatFood(p, (m) => state.addLog(m));
  if (input.wasPressed('KeyE')) tryGather();
  if (input.wasPressed('Space')) tryAttack();

  const digit = input.digitPressed();
  if (digit > 0) {
    if (state.craftOpen && digit <= RECIPES.length) {
      const r = RECIPES[digit - 1];
      const res = craft(p, r, p.nearBrazier, state.structures);
      state.addLog(res.message);
    } else if (digit <= 5) {
      const idx = digit - 1;
      if (p.selected === idx) useSelectedSlot();
      else p.selected = idx;
    }
  }

  if (input.mouse.clicked) {
    const wx = input.mouse.clickX + state.cam.x;
    const wy = input.mouse.clickY + state.cam.y;
    const node = nearestNode(state.nodes, wx, wy, 70);
    const inReach = node && Math.hypot(node.x - p.x, node.y - p.y) < CFG.gatherRange + 40;
    if (inReach) {
      if (startSwing(p, 'gather')) state.pendingSwing = { kind: 'gather', node };
    } else {
      tryAttack();
    }
  }
}

function update(dt) {
  const p = state.player;
  if (state.gameOver || state.won) {
    if (input.wasPressed('KeyR')) restart();
    return;
  }

  const wasSwinging = p.swingT > 0;
  handleInput();
  updatePlayer(p, input, state.world, state.tide, state.structures, dt, (m) => state.addLog(m));
  if (wasSwinging && p.swingT === 0) resolveSwing();

  updateNodes(state.nodes, state.world, dt, state.rng);
  regrowNodes(state.nodes, dt);
  spawnHerons(state, state.rng);
  updateHerons(state, dt);

  for (const f of state.floats) f.age += dt;
  state.floats = state.floats.filter((f) => f.age < f.life);

  // Living objective: the loop, in one line.
  const hasStilt = state.structures.some((s) => s.kind === 'stilt');
  const hasBrazier = state.structures.some((s) => s.kind === 'brazier');
  if (!hasStilt) state.objective = 'Gather wood & fiber — raise the Stilt Shelter before night';
  else if (!hasBrazier) state.objective = 'Build an Ember Brazier — firelight keeps herons back';
  else state.objective = `Survive to Day ${CFG.winDay} — the marsh tests you at night`;

  // Win: live to the start of day 3.
  if (state.time >= (CFG.dayLength + CFG.nightLength) * (CFG.winDay - 1)) {
    state.won = true;
    state.addLog('You survived the marsh!');
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.gameOver = true;
  }
}

function restart() {
  const fresh = makePlayer(state.world.spawn);
  Object.assign(state.player, fresh);
  state.structures = [];
  state.herons = [];
  state.floats = [];
  state.log = [];
  state.time = 20;
  state.tideOverride = null;
  state.gameOver = false;
  state.won = false;
  state.craftOpen = false;
  state.shot = null; // a restart leaves the staged shot and resumes live play
  state.timeScale = 1;
  state.objective = 'Gather wood & fiber — raise the Stilt Shelter before night';
  state.addLog('Sela wakes on the mudflats. The tide is out.');
  centerCamera();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Staged shots stay frozen: identical pixels on every load.
  if (state.timeScale > 0) {
    state.time += dt;
  }
  state.cycle = cycleInfo(state.time);
  const newTide = tideLevel(state.time, state.tideOverride);
  state.tideWord = tideWord(newTide, state.tide);
  state.prevTide = state.tide;
  state.tide = newTide;

  if (!state.shot) update(dt);
  else if (input.wasPressed('KeyR')) restart();
  centerCamera();

  drawWorld(ctx, state, state.cam);
  drawHud(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}

centerCamera();
requestAnimationFrame(frame);
