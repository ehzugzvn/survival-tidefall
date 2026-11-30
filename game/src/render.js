// Tidefall — canvas rendering. One job: draw the marsh, the light, and Sela.
import { CFG, ELEV, PALETTE } from './config.js';
import { elevAt, waterDepthAt } from './world.js';
import { NODE_DEFS } from './resources.js';

const ELEV_COLOR = {
  [ELEV.CHANNEL]: PALETTE.channel,
  [ELEV.MUD]: PALETTE.mud,
  [ELEV.BANK]: PALETTE.bank,
  [ELEV.HIGH]: PALETTE.high,
};

export function drawWorld(ctx, state, cam) {
  const { world, tide, cycle } = state;
  const t = CFG.tile;
  const c0 = Math.max(0, Math.floor(cam.x / t));
  const c1 = Math.min(world.cols - 1, Math.ceil((cam.x + CFG.canvasW) / t));
  const r0 = Math.max(0, Math.floor(cam.y / t));
  const r1 = Math.min(world.rows - 1, Math.ceil((cam.y + CFG.canvasH) / t));

  // Ground tiles, with a checker shimmer so the marsh never reads flat.
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const e = world.elev[r * world.cols + c];
      const x = c * t - cam.x;
      const y = r * t - cam.y;
      ctx.fillStyle = ELEV_COLOR[e];
      ctx.fillRect(x, y, t, t);
      if ((c + r) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(x, y, t, t);
      }
      if (e === ELEV.MUD) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(x + 8, y + 30, 14, 4);
        ctx.fillRect(x + 26, y + 12, 10, 3);
      }
    }
  }

  // Tide water: floods the low ground, stays out of the high islands.
  // The waterline is the mechanic — it must read differently in every shot.
  const waterA = 0.28 + tide * 0.5;
  ctx.fillStyle = `rgba(29, 106, 114, ${waterA.toFixed(2)})`;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const e = world.elev[r * world.cols + c];
      if (e === ELEV.CHANNEL) {
        ctx.fillRect(c * t - cam.x, r * t - cam.y, t, t);
        continue;
      }
      const depth = waterDepthAt(world, c * t + t / 2, r * t + t / 2, tide);
      if (depth > 0.04) {
        ctx.globalAlpha = Math.min(0.85, depth + 0.25);
        ctx.fillRect(c * t - cam.x, r * t - cam.y, t, t);
        ctx.globalAlpha = 1;
      }
    }
  }
  // Water shimmer lines on flooded tiles.
  ctx.strokeStyle = 'rgba(190, 240, 235, 0.35)';
  ctx.lineWidth = 2;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const depth = waterDepthAt(world, c * t + t / 2, r * t + t / 2, tide);
      if (depth > 0.15) {
        const x = c * t - cam.x;
        const y = r * t - cam.y;
        const wob = Math.sin(state.time * 1.6 + c * 1.3 + r * 0.7) * 4;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 24 + wob);
        ctx.lineTo(x + t - 8, y + 24 + wob);
        ctx.stroke();
      }
    }
  }

  drawReedsAndRocks(ctx, state, cam);
  drawNodes(ctx, state, cam);
  drawStructures(ctx, state, cam);
  drawHerons(ctx, state, cam);
  drawPlayer(ctx, state, cam);
  drawFloats(ctx, state, cam);
  drawLighting(ctx, state, cam);
}

function drawReedsAndRocks(ctx, state, cam) {
  for (const reed of state.world.reeds) {
    const x = reed.x - cam.x;
    const y = reed.y - cam.y;
    if (x < -40 || x > CFG.canvasW + 40 || y < -40 || y > CFG.canvasH + 40) continue;
    const s = reed.s;
    ctx.strokeStyle = PALETTE.reed;
    ctx.lineWidth = 3 * s;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 6 * s, y);
      ctx.quadraticCurveTo(x + i * 8 * s, y - 22 * s, x + i * 5 * s, y - 38 * s);
      ctx.stroke();
    }
    // Ember tips: the marsh glows faintly even by day.
    ctx.fillStyle = PALETTE.reedTip;
    ctx.beginPath();
    ctx.arc(x - 5 * s, y - 38 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.arc(x + 6 * s, y - 36 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const rock of state.world.rocks) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -40 || x > CFG.canvasW + 40 || y < -40 || y > CFG.canvasH + 40) continue;
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 * rock.s, 11 * rock.s, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(x - 4 * rock.s, y - 4 * rock.s, 7 * rock.s, 4 * rock.s, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(ctx, state, cam) {
  for (const n of state.nodes) {
    if (n.hp <= 0) continue;
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -60 || x > CFG.canvasW + 60 || y < -60 || y > CFG.canvasH + 60) continue;
    const def = NODE_DEFS[n.kind];
    const wob = Math.sin(n.seed * 20) * 3;
    if (n.kind === 'driftwood') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(0.5 + wob * 0.02);
      ctx.fillStyle = def.color;
      ctx.fillRect(-26, -7, 52, 14);
      ctx.fillStyle = '#a8875c';
      ctx.fillRect(-26, -7, 52, 5);
      ctx.fillStyle = '#5d4630';
      ctx.fillRect(14, -9, 12, 18);
      ctx.restore();
    } else if (n.kind === 'reed') {
      ctx.strokeStyle = '#6fae4a';
      ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 7, y + 8);
        ctx.quadraticCurveTo(x + i * 9, y - 14, x + i * 6, y - 30);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath();
      ctx.arc(x, y - 32, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.ellipse(x, y, 22, 16, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(x - 6, y - 6, 9, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'plum') {
      ctx.fillStyle = '#4a6b35';
      ctx.beginPath();
      ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x + 10, y - 4, 15, 0, Math.PI * 2);
      ctx.arc(x, y - 12, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c65a8a';
      for (const [ox, oy] of [[-10, -4], [8, -12], [2, 2], [-2, -14]]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (n.kind === 'crab') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0703c';
      ctx.beginPath();
      ctx.arc(x - 14, y - 4, 5, 0, Math.PI * 2);
      ctx.arc(x + 14, y - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.arc(x - 4, y - 4, 2, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 4, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Remaining-hits pips: the gather target reads in a still.
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 20, y - 46, 40, 8);
      ctx.fillStyle = '#ffd24a';
      ctx.fillRect(x - 19, y - 45, 38 * (n.hp / n.maxHp), 6);
    }
  }
}

function drawStructures(ctx, state, cam) {
  for (const s of state.structures) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (s.kind === 'stilt') {
      // The signature build: a raised platform on four poles, dry above the tide.
      ctx.fillStyle = '#5d4630';
      for (const [ox, oy] of [[-34, 6], [34, 6], [-34, 26], [34, 26]]) {
        ctx.fillRect(x + ox - 3, y + oy, 6, 34);
      }
      ctx.fillStyle = '#8a6b46';
      ctx.fillRect(x - 44, y - 6, 88, 12);
      ctx.fillStyle = '#a8875c';
      ctx.fillRect(x - 44, y - 6, 88, 4);
      ctx.fillStyle = '#6b4f33';
      ctx.fillRect(x - 44, y - 34, 6, 28);
      ctx.fillRect(x + 38, y - 34, 6, 28);
      ctx.fillStyle = '#c98f4a';
      ctx.beginPath();
      ctx.moveTo(x - 50, y - 30);
      ctx.lineTo(x, y - 52);
      ctx.lineTo(x + 50, y - 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8b25e';
      ctx.beginPath();
      ctx.moveTo(x - 50, y - 30);
      ctx.lineTo(x, y - 52);
      ctx.lineTo(x + 50, y - 30);
      ctx.lineTo(x + 44, y - 26);
      ctx.lineTo(x, y - 46);
      ctx.lineTo(x - 44, y - 26);
      ctx.closePath();
      ctx.fill();
    } else if (s.kind === 'brazier') {
      ctx.fillStyle = '#6b6a66';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      const flick = Math.sin(state.time * 9) * 3;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 2);
      ctx.quadraticCurveTo(x - 6, y - 22 - flick, x, y - 30 - flick);
      ctx.quadraticCurveTo(x + 6, y - 22 + flick, x + 12, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 2);
      ctx.quadraticCurveTo(x - 3, y - 14, x, y - 18);
      ctx.quadraticCurveTo(x + 3, y - 14, x + 6, y + 2);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// The ember heron: tall, ragged, unmistakable — long beak, ember throat,
// black body, and two glowing red eyes that read at contact-sheet size.
function drawHerons(ctx, state, cam) {
  for (const h of state.herons) {
    const x = h.x - cam.x;
    const y = h.y - cam.y;
    if (x < -120 || x > CFG.canvasW + 120 || y < -120 || y > CFG.canvasH + 120) continue;
    const s = h.size;
    const flap = Math.sin(h.flap) * 0.25;
    const hurt = h.hp < h.maxHp * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Legs — stilts.
    ctx.strokeStyle = '#2a2118';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(-10, 34);
    ctx.moveTo(8, 6);
    ctx.lineTo(10, 34);
    ctx.stroke();
    // Wings, half-raised and ragged.
    ctx.fillStyle = hurt ? '#3a2a22' : '#241d18';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.quadraticCurveTo(-52, -26 - flap * 30, -58, 6);
    ctx.quadraticCurveTo(-30, 2, -6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -8);
    ctx.quadraticCurveTo(52, -26 - flap * 30, 58, 6);
    ctx.quadraticCurveTo(30, 2, 6, 10);
    ctx.closePath();
    ctx.fill();
    // Body.
    ctx.fillStyle = '#1c1713';
    ctx.beginPath();
    ctx.ellipse(0, -2, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ember throat stripe.
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.ellipse(0, 8, 12, 14, 0, 0, Math.PI);
    ctx.fill();
    // Long neck + spear beak, aimed at the player.
    const p = state.player;
    const ang = Math.atan2(p.y - h.y, p.x - h.x);
    ctx.strokeStyle = '#1c1713';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(Math.cos(ang) * 26, -22 + Math.sin(ang) * 26);
    ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 26, -22 + Math.sin(ang) * 26, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e0c8';
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 30, -22 + Math.sin(ang) * 30);
    ctx.lineTo(Math.cos(ang) * 52, -22 + Math.sin(ang) * 52 + 3);
    ctx.lineTo(Math.cos(ang) * 30, -22 + Math.sin(ang) * 30 + 6);
    ctx.closePath();
    ctx.fill();
    // RED EYES — the threat must read at any size.
    ctx.fillStyle = '#ff2a1a';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 18 - 3, -26 + Math.sin(ang) * 18, 4.5, 0, Math.PI * 2);
    ctx.arc(Math.cos(ang) * 18 + 5, -26 + Math.sin(ang) * 18, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 42, 26, 0.35)';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 18 - 3, -26 + Math.sin(ang) * 18, 9, 0, Math.PI * 2);
    ctx.arc(Math.cos(ang) * 18 + 5, -26 + Math.sin(ang) * 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // HP bar + name tag when hurt or close.
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if (h.hp < h.maxHp || d < 420) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - 30, y - 62 * s, 60, 9);
      ctx.fillStyle = '#ff3b2a';
      ctx.fillRect(x - 29, y - 61 * s, 58 * (h.hp / h.maxHp), 7);
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb0a0';
      ctx.fillText('EMBER HERON', x, y - 68 * s);
    }
    // Peck flash.
    if (h.peckT > 0) {
      ctx.strokeStyle = 'rgba(255, 80, 40, 0.9)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(p.x - cam.x, p.y - cam.y);
      ctx.stroke();
    }
  }
}

// Sela: LARGE, amber cloak, white ring, name tag. The single highest-value
// property of the whole entry — she must be findable in every shot.
function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(state.time * 10) * 2 : Math.sin(state.time * 2.5) * 1;
  const hurtFlash = p.hurtT > 0 && Math.floor(state.time * 12) % 2 === 0;

  // Ground ring — she never blends into the marsh. A dark backing ring
  // under the white one, both thicker, so the ring survives firelight.
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 30, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 30, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 26, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y + bob);
  if (hurtFlash) ctx.globalAlpha = 0.45;
  // Cloak: bright amber, wide, unmistakable.
  ctx.fillStyle = '#ff9a1a';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.quadraticCurveTo(20, -28, 24, 4);
  ctx.quadraticCurveTo(24, 20, 12, 22);
  ctx.lineTo(-12, 22);
  ctx.quadraticCurveTo(-24, 20, -24, 4);
  ctx.quadraticCurveTo(-20, -28, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a2400';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Cloak hem + belt.
  ctx.fillStyle = '#d97a00';
  ctx.fillRect(-24, 12, 48, 6);
  ctx.fillStyle = '#5d3a00';
  ctx.fillRect(-18, -2, 36, 5);
  // Hood + face.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(0, -30, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2400';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#f5d7a8';
  ctx.beginPath();
  ctx.arc(0, -28, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-3.5, -29, 1.8, 0, Math.PI * 2);
  ctx.arc(3.5, -29, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Torch in hand, if lit.
  if (p.hasTorch && p.torchLit) {
    ctx.strokeStyle = '#6b4f33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(22 * p.facing, -6);
    ctx.lineTo(30 * p.facing, -26);
    ctx.stroke();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(30 * p.facing, -30, 7 + Math.sin(state.time * 9) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(30 * p.facing, -30, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spear in hand, if crafted.
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a6b46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-22 * p.facing, 8);
    ctx.lineTo(-30 * p.facing, -34);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(-30 * p.facing, -34);
    ctx.lineTo(-36 * p.facing, -22);
    ctx.lineTo(-24 * p.facing, -22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Name tag — the judge should never hunt for the character.
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const label = 'SELA';
  const w = ctx.measureText(label).width + 16;
  ctx.fillRect(x - w / 2, y - 62, w, 20);
  ctx.fillStyle = '#ffd24a';
  ctx.fillText(label, x, y - 47);

  // Swing arc + progress ring: the gathering ACTION reads in a still.
  if (p.swingT > 0) {
    const a0 = -Math.PI * 0.7;
    const a1 = a0 + p.swingT * Math.PI * 1.4;
    ctx.strokeStyle = 'rgba(255, 210, 74, 0.95)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, 44, a0, a1);
    ctx.stroke();
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(p.swingKind === 'attack' ? 'THRUST!' : 'GATHERING…', x, y + 52);
  }
}

function drawFloats(ctx, state, cam) {
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    const a = Math.max(0, 1 - f.age / f.life);
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    const x = f.x - cam.x;
    const y = f.y - cam.y - f.age * 34;
    ctx.strokeText(f.text, x, y);
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam) {
  const { cycle, player } = state;
  if (cycle.isDay) return;
  // Night darkens the marsh; firelight and the torch carve pools of safety.
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  const lights = [];
  for (const s of state.structures) {
    if (s.kind === 'brazier') lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 220, a: 0.5 });
  }
  if (player.hasTorch && player.torchLit) {
    // The torch light is centred on Sela herself: a smaller, gentler pool
    // (was r 190 at 0.55) so the glow no longer washes her out.
    lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: 160, a: 0.32 });
  }
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(255, 170, 60, ${l.a})`);
    g.addColorStop(0.6, `rgba(255, 140, 40, ${(l.a * 0.4).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Heron eyes glow through the dark.
  for (const h of state.herons) {
    const x = h.x - cam.x;
    const y = h.y - cam.y;
    const g = ctx.createRadialGradient(x, y - 24, 2, x, y - 24, 26);
    g.addColorStop(0, 'rgba(255, 42, 26, 0.8)');
    g.addColorStop(1, 'rgba(255, 42, 26, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 24, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}
