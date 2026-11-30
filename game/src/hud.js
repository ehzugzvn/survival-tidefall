// Tidefall — the HUD. One job: every number the player needs, big and legible,
// in the same amber-and-mud art as the world. Spacious: health/hunger top-left,
// day dial top-center, resources top-right, hotbar bottom-center. One
// objective line, max. Event log: two lines, max. No stacking.
import { CFG, PALETTE } from './config.js';
import { RECIPES, COST_LABELS, craftBlockedReason } from './crafting.js';
import { itemCount } from './player.js';
import { nearestHeronDist } from './creatures.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

export function drawHud(ctx, state) {
  const p = state.player;
  const { cycle, tide, tideWord } = state;

  // ---- Top-left: Sela, hearts, hunger ----
  panel(ctx, 16, 14, 300, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('SELA  ·  MARSH-KEEPER', 30, 40);
  // Hearts: 10, each worth 10 hp.
  for (let i = 0; i < 10; i++) {
    const hx = 30 + i * 26;
    const hy = 56;
    const full = p.hp >= (i + 1) * 10;
    const half = !full && p.hp > i * 10;
    ctx.fillStyle = full ? '#ff4a3c' : half ? '#c23a30' : 'rgba(255,255,255,0.18)';
    drawHeart(ctx, hx, hy, 9);
  }
  // Hunger bar with a drumstick icon.
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('🍗 HUNGER', 30, 94);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(128, 80, 172, 14);
  ctx.fillStyle = p.hunger > 30 ? '#7ac74f' : '#ff4a3c';
  ctx.fillRect(128, 80, 172 * (p.hunger / p.maxHunger), 14);

  // ---- Top-center: day dial + tide ----
  const cx = CFG.canvasW / 2;
  panel(ctx, cx - 150, 14, 300, 92);
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(cycle.isDay ? `DAY ${cycle.day}` : `NIGHT ${cycle.day}`, cx, 40);
  // Sun/moon dial: a marker travelling an arc across the day.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 78, 22, Math.PI, 0);
  ctx.stroke();
  const frac = cycle.isDay ? cycle.phase : 1 + cycle.phase;
  const ang = Math.PI + (frac / 2) * Math.PI;
  const mx = cx + Math.cos(ang) * 22;
  // Marker travels the drawn UPPER arc (sin is <= 0 here, so my stays 56..78,
  // never down on the DAY/NIGHT label at y=100).
  const my = 78 + Math.sin(ang) * 22;
  ctx.fillStyle = cycle.isDay ? '#ffd24a' : '#dfe8ff';
  ctx.beginPath();
  ctx.arc(mx, my, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  // Glyph and word drawn separately with a fixed 8px gap, so the glyph
  // never touches the first letter of DAY / NIGHT.
  const glyph = cycle.isDay ? '☀' : '☾';
  const dayLabel = cycle.isDay ? 'DAY' : 'NIGHT';
  const labelW = ctx.measureText(glyph).width + 8 + ctx.measureText(dayLabel).width;
  ctx.textAlign = 'left';
  ctx.fillText(glyph, cx - labelW / 2, 100);
  ctx.fillText(dayLabel, cx - labelW / 2 + ctx.measureText(glyph).width + 8, 100);
  ctx.textAlign = 'center';

  // ---- Tide gauge, just below the dial ----
  panel(ctx, cx - 150, 114, 300, 44);
  ctx.fillStyle = '#8fd8de';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`TIDE: ${tideWord}`, cx - 138, 142);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(cx + 18, 130, 118, 12);
  ctx.fillStyle = '#1d9ab0';
  ctx.fillRect(cx + 18, 130, 118 * tide, 12);
  // Track outline, so the gauge's full extent (and how full it is) reads.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 18.5, 130.5, 118, 12);

  // ---- Top-right: resources ----
  const res = [
    ['🪵 Wood', p.inv.wood],
    ['🌾 Fiber', p.inv.fiber],
    ['🪨 Stone', p.inv.stone],
    ['🦀 Crab', p.inv.crab],
    ['🍇 Plum', p.inv.fruit],
  ];
  panel(ctx, CFG.canvasW - 376, 14, 360, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  res.forEach(([label, n], i) => {
    const x = CFG.canvasW - 360 + (i % 3) * 109;
    const y = 42 + Math.floor(i / 3) * 34;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);
    // Count right-aligned 8px inside the chip's right edge, so every
    // count sits fully inside the panel with a clear gap after its label.
    ctx.fillStyle = '#ffd24a';
    ctx.textAlign = 'right';
    ctx.fillText(String(n), x + 101, y);
  });
  ctx.textAlign = 'left';

  // ---- Objective line (one line, max) ----
  const obj = state.objective;
  ctx.font = 'bold 19px sans-serif';
  const ow = ctx.measureText(obj).width + 36;
  ctx.fillStyle = 'rgba(16, 22, 18, 0.82)';
  ctx.fillRect(cx - ow / 2, 168, ow, 34);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - ow / 2 + 1, 169, ow - 2, 32);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(obj, cx, 192);

  // ---- Red threat banner (night, heron close) ----
  const hd = nearestHeronDist(state);
  if (!cycle.isDay || hd < 320) {
    const msg = !cycle.isDay ? '! EMBER HERONS HUNT — STAY NEAR FIRE !' : '! EMBER HERON NEARBY !';
    ctx.font = 'bold 22px sans-serif';
    const bw = ctx.measureText(msg).width + 40;
    ctx.fillStyle = 'rgba(160, 10, 5, 0.88)';
    ctx.fillRect(cx - bw / 2, 212, bw, 40);
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - bw / 2 + 1, 213, bw - 2, 38);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(msg, cx, 240);
  }

  // ---- Event log: two lines, max, bottom-left ----
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px sans-serif';
  state.log.slice(-2).forEach((line, i) => {
    const y = CFG.canvasH - 92 + i * 26;
    ctx.fillStyle = 'rgba(16, 22, 18, 0.78)';
    const w = ctx.measureText(line).width + 20;
    ctx.fillRect(16, y - 19, w, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(line, 26, y);
  });

  // ---- Controls legend, bottom-right ----
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · E gather · C craft · 1–5 hotbar', CFG.canvasW - 18, CFG.canvasH - 64);
  ctx.fillText('F eat · Click gather / attack · R restart', CFG.canvasW - 18, CFG.canvasH - 42);

  // ---- Hotbar: 5 slots, bottom-center ----
  const slot = 58;
  const gap = 8;
  const totalW = 5 * slot + 4 * gap;
  const hx0 = cx - totalW / 2;
  const hy0 = CFG.canvasH - 76;
  const labels = ['Spear', 'Torch', 'Meal', 'Bandage', 'Plum'];
  const ids = ['spear', 'torch', 'meal', 'bandage', 'fruit'];
  for (let i = 0; i < 5; i++) {
    const x = hx0 + i * (slot + gap);
    const owned = itemCount(p, ids[i]) > 0;
    ctx.fillStyle = p.selected === i ? 'rgba(255, 176, 32, 0.35)' : PALETTE.hudPanel;
    ctx.fillRect(x, hy0, slot, slot);
    ctx.strokeStyle = p.selected === i ? '#ffd24a' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = p.selected === i ? 3 : 2;
    ctx.strokeRect(x + 1, hy0 + 1, slot - 2, slot - 2);
    ctx.fillStyle = owned ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], x + slot / 2, hy0 + 26);
    ctx.fillStyle = owned ? '#ffd24a' : 'rgba(255,255,255,0.3)';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(owned ? `×${itemCount(p, ids[i])}` : '—', x + slot / 2, hy0 + 48);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '13px sans-serif';
    ctx.fillText(String(i + 1), x + 10, hy0 + 14);
  }

  // ---- Wading / deep-water warning ----
  if (p.inDeep && !p.onStilt) {
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('DEEP WATER — GET OUT, YOU ARE DROWNING!', cx, CFG.canvasH - 96);
  } else if (p.wading) {
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fd8de';
    ctx.fillText('Knee-deep — wading slows you', cx, CFG.canvasH - 96);
  }

  if (state.craftOpen) drawCraftPanel(ctx, state);
  if (state.gameOver) drawEndScreen(ctx, state, false);
  if (state.won) drawEndScreen(ctx, state, true);
}

function drawHeart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.7);
  ctx.bezierCurveTo(x - s, y - s * 0.2, x - s * 0.5, y - s, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.2, x, y + s * 0.7);
  ctx.fill();
}

// Word-wrap a string to lines no wider than maxW (canvas units). The
// description block is drawn from these lines, never as one long string,
// so no description can run past its card's right edge.
function wrapText(ctx, text, maxW) {
  const lines = [''];
  for (const w of text.split(' ')) {
    const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w;
    if (ctx.measureText(test).width > maxW && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = test;
  }
  return lines;
}

// Clean two-column craft panel. The player stays visible beside it:
// the panel sits right of center, never covering Sela.
function drawCraftPanel(ctx, state) {
  const p = state.player;
  const pw = 560;
  const ph = 340;
  const px = CFG.canvasW - pw - 24;
  const py = 240;
  panel(ctx, px, py, pw, ph);
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT — spend one resource to save another', px + 20, py + 34);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '15px sans-serif';
  ctx.fillText('Press 1–6 to craft · C to close', px + 20, py + 56);

  const colW = (pw - 44) / 2;
  const rowH = 94;
  RECIPES.forEach((r, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = px + 16 + col * (colW + 12);
    const y = py + 68 + row * rowH;
    const status = craftBlockedReason(p, r, p.nearBrazier);
    const ready = status === 'READY';
    ctx.fillStyle = ready ? 'rgba(122, 199, 79, 0.16)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, colW, rowH - 10);
    ctx.strokeStyle = ready ? '#7ac74f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, colW - 2, rowH - 12);
    // Title row: smaller title + status fonts, so the longest title
    // ("1. Stilt Shelter") and the longest status ("NEED BRAZIER") fit
    // side by side inside the card with a gap between them.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 12, y + 22);
    ctx.fillStyle = ready ? '#7ac74f' : '#ff8a7a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(status, x + colW - 12, y + 22);
    ctx.textAlign = 'left';
    // Description: wrapped to at most two lines inside the card.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '14px sans-serif';
    wrapText(ctx, r.desc, colW - 24).slice(0, 2).forEach((line, li) => {
      ctx.fillText(line, x + 12, y + 42 + li * 16);
    });
    // Cost on its own line, clear of the description.
    const cost = Object.entries(r.cost)
      .map(([k, n]) => `${n} ${COST_LABELS[k]}`)
      .join(' + ');
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(cost, x + 12, y + 76);
  });
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = 'rgba(8, 12, 10, 0.72)';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(won ? 'YOU SURVIVED THE MARSH' : 'THE MARSH TOOK YOU', CFG.canvasW / 2, 320);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  const line = won
    ? `Sela lasted to Day ${state.cycle.day} — the tide kept her, and let her go.`
    : `Sela fell on Day ${state.cycle.day}. The ember herons keep the marsh.`;
  ctx.fillText(line, CFG.canvasW / 2, 372);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Press R to try again', CFG.canvasW / 2, 420);
}
