// Lanternmere rendering: a layered dusk lake painted fresh every frame —
// gradient sky, pine shore, reflective water, dock and angler, swimming
// fish shadows, the line and hooked fish, HUD, and every panel (title,
// catch card, logbook, shop, help, pause, day-end summary).

import { W, H, WATER_Y, ROD_TIP, ANGLER, UPGRADES, DAY_GOAL_COINS, tensionZone } from './world.js';
import { SPECIES, RARITIES, drawFish } from './species.js';
import { clamp, lerp, fmtClock } from './random.js';

const INK = '#f4ecd8';
const DIM = '#c9c2ab';
const PANEL = 'rgba(16,22,44,0.92)';
const PANEL_EDGE = 'rgba(255,209,102,0.55)';
const GOLD = '#ffd166';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, color = DIM, lineHeight = null) {
  ctx.font = `400 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * (lineHeight || size * 1.35), size, color, 'left', 400));
  return lines.length;
}

// Buttons are defined once here and shared by drawing + hit-testing.
export function buttonsFor(game) {
  const b = [];
  const add = (id, label, x, y, w, h, opts = {}) => b.push({ id, label, x, y, w, h, ...opts });
  if (game.mode === 'title') {
    add('start', 'Start Fishing', W / 2 - 150, 470, 300, 62, { primary: true });
    add('help', 'How to Play', W / 2 - 150, 546, 300, 50);
  } else if (game.mode === 'caught') {
    add('continue', 'Keep Fishing', W / 2 - 270, 588, 250, 56, { primary: true });
    add('log', 'Logbook', W / 2 - 6, 588, 130, 56);
    add('shop', 'Shop', W / 2 + 138, 588, 130, 56);
  } else if (game.mode === 'log' || game.mode === 'shop' || game.mode === 'help') {
    add('back', 'Back to the Lake', W / 2 - 140, 636, 280, 50, { primary: true });
    if (game.mode === 'shop') {
      UPGRADES.forEach((up, i) => {
        const level = game.upgrades[up.id];
        const cost = level < up.max ? up.costs[level] : null;
        add(`buy:${up.id}`, cost === null ? 'MAXED' : `Buy · ${cost} coins`,
          196 + i * 228, 516, 196, 48,
          { primary: cost !== null && game.coins >= cost, disabled: cost === null || game.coins < cost });
      });
    }
  } else if (game.mode === 'pause') {
    add('resume', 'Resume', W / 2 - 140, 400, 280, 56, { primary: true });
    add('help', 'How to Play', W / 2 - 140, 470, 280, 50);
    add('restart', 'Restart Day', W / 2 - 140, 534, 280, 50);
  } else if (game.mode === 'dayend') {
    add('nextday', 'Start Next Day', W / 2 - 270, 588, 250, 56, { primary: true });
    add('log', 'Logbook', W / 2 - 6, 588, 274, 56);
  } else {
    // In-play HUD shortcuts (also on L / B / H / P keys).
    add('log', 'Log', W - 356, 14, 78, 40);
    add('shop', 'Shop', W - 268, 14, 86, 40);
    add('help', 'Help', W - 172, 14, 80, 40);
    add('pause', 'Pause', W - 82, 14, 68, 40);
  }
  return b;
}

export function draw(ctx, game, ui) {
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawSky(ctx, game);
  drawShore(ctx, game);
  drawWater(ctx, game);
  drawShadows(ctx, game);
  drawSurfaceDetail(ctx, game);
  drawDockAndAngler(ctx, game);
  drawLineAndTackle(ctx, game);
  drawParticles(ctx, game);
  drawFireflies(ctx, game);
  ctx.restore();

  if (game.mode !== 'title') drawHud(ctx, game);
  drawPrompt(ctx, game);
  if (game.mode === 'title') drawTitle(ctx, game);
  if (game.mode === 'caught') drawCatchCard(ctx, game);
  if (game.mode === 'log') drawLog(ctx, game);
  if (game.mode === 'shop') drawShop(ctx, game);
  if (game.mode === 'help') drawHelp(ctx, game);
  if (game.mode === 'pause') drawPause(ctx, game);
  if (game.mode === 'dayend') drawDayEnd(ctx, game);
  drawButtons(ctx, game, ui);
  if (game.toast) {
    const a = clamp(game.toast.t / 0.6, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    text(ctx, game.toast.text, W / 2, 96, 30, game.toast.color, 'center', 800);
    ctx.restore();
  }
}

// --- Scenery ---------------------------------------------------------------

function drawSky(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y + 30);
  g.addColorStop(0, '#171a3d');
  g.addColorStop(0.45, '#3d2c5e');
  g.addColorStop(0.78, '#a24e63');
  g.addColorStop(1, '#f2a65a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y + 2);
  // Stars fading toward the horizon.
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W;
    const y = (i * 97.7) % 210;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(game.time * 0.8 + i * 1.7));
    ctx.fillStyle = `rgba(255,244,214,${(0.75 - y / 320) * tw})`;
    ctx.fillRect(x, y, i % 7 === 0 ? 2.6 : 1.6, i % 7 === 0 ? 2.6 : 1.6);
  }
  // Low sun, half sunk, and a pale moon rising opposite.
  const sun = ctx.createRadialGradient(905, WATER_Y - 6, 6, 905, WATER_Y - 6, 190);
  sun.addColorStop(0, 'rgba(255,214,140,0.95)');
  sun.addColorStop(0.22, 'rgba(255,166,88,0.55)');
  sun.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(680, 90, 460, WATER_Y - 80);
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath(); ctx.arc(905, WATER_Y - 4, 42, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f6efdd';
  ctx.beginPath(); ctx.arc(752, 74, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(23,26,61,0.85)';
  ctx.beginPath(); ctx.arc(740, 66, 23, 0, Math.PI * 2); ctx.fill();
  // Drifting dusk clouds.
  ctx.fillStyle = 'rgba(52,36,82,0.55)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + game.time * (4 + i)) % (W + 320)) - 160;
    const cy = 52 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 120 + i * 14, 15 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 70, cy + 8, 84, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function pine(ctx, x, baseY, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.5, baseY - h * 0.16, 5, h * 0.16);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.42 - i * 0.1);
    const y = baseY - h * (0.12 + i * 0.27);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x, y - h * 0.42);
    ctx.lineTo(x + w / 2, y);
    ctx.closePath(); ctx.fill();
  }
}

function drawShore(ctx, game) {
  // Far mountain ridge.
  ctx.fillStyle = '#2c2757';
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  const peaks = [[0, 250], [150, 168], [300, 238], [470, 140], [640, 226], [810, 158], [980, 240], [1140, 176], [1280, 244]];
  for (const [x, y] of peaks) ctx.lineTo(x, y);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();
  // Near pine shore, both banks.
  ctx.fillStyle = '#16263d';
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y); ctx.lineTo(0, 268);
  ctx.quadraticCurveTo(210, 244, 430, 292);
  ctx.quadraticCurveTo(700, 322, 940, 296);
  ctx.quadraticCurveTo(1140, 272, W, 292);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 46; i++) {
    const x = (i * 61.7) % W;
    const shoreY = 292 - Math.sin(x / W * Math.PI) * 26 + (i % 5) * 3;
    pine(ctx, x, shoreY + 14, 44 + ((i * 37) % 52), i % 3 ? '#10203a' : '#0c1a30');
  }
  // Distant lanterns on the far shore, with reflections handled in water.
  for (const x of [520, 700, 1030, 1180]) {
    const flicker = 0.75 + 0.25 * Math.sin(game.time * 6 + x);
    const g = ctx.createRadialGradient(x, 300, 1, x, 300, 30);
    g.addColorStop(0, `rgba(255,196,96,${0.85 * flicker})`);
    g.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, 300, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffdf9e';
    ctx.fillRect(x - 2.5, 295, 5, 8);
  }
}

function drawWater(ctx, game) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, '#7a4a63');
  g.addColorStop(0.14, '#2e4a72');
  g.addColorStop(0.5, '#173a5e');
  g.addColorStop(1, '#0a2440');
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Sun glitter path.
  for (let i = 0; i < 64; i++) {
    const y = WATER_Y + 8 + i * 6.1;
    const spread = 26 + i * 2.4;
    const x = 905 + Math.sin(game.time * 1.6 + i * 2.39) * spread * 0.55;
    const wdt = 14 + ((i * 53) % 46) + i * 0.7;
    ctx.fillStyle = `rgba(255,${176 - i},${96 - i * 0.5},${0.34 - i * 0.004})`;
    rr(ctx, x - wdt / 2, y, wdt, 3.2, 1.6); ctx.fill();
  }
  // Moon glitter, cooler and narrower.
  for (let i = 0; i < 34; i++) {
    const y = WATER_Y + 10 + i * 11;
    const x = 752 + Math.sin(game.time * 1.2 + i * 3.1) * (10 + i * 0.8);
    ctx.fillStyle = `rgba(210,228,255,${0.20 - i * 0.004})`;
    rr(ctx, x - 16, y, 32, 2.6, 1.3); ctx.fill();
  }
  // Lantern reflections from the far shore.
  for (const x of [520, 700, 1030, 1180]) {
    for (let i = 0; i < 9; i++) {
      const y = WATER_Y + 6 + i * 9;
      const wob = Math.sin(game.time * 2.4 + i * 1.8 + x) * (3 + i * 1.3);
      ctx.fillStyle = `rgba(255,190,96,${0.30 - i * 0.03})`;
      rr(ctx, x + wob - 7 - i, y, 14 + i * 2, 3, 1.5); ctx.fill();
    }
  }
  // Broad wave bands.
  ctx.strokeStyle = 'rgba(170,220,255,0.13)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y = WATER_Y + 42 + row * 52;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const yy = y + Math.sin(x / 90 + game.time * (0.7 + row * 0.08) + row * 2) * 3.4;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

function drawShadows(ctx, game) {
  for (const s of game.shadows) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.sin(s.phase * 0.8) * 0.05);
    drawFish(ctx, s.species, s.len, {
      shadow: true, flip: s.dir < 0, wiggle: s.phase * 2.4,
      alpha: s.species.rarity >= 3 ? 0.95 : 0.8,
    });
    ctx.restore();
    if (s.species.rarity >= 3) {
      // A rare fish betrays itself with a faint golden shimmer.
      ctx.fillStyle = 'rgba(255,209,102,0.20)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 16, s.len * 0.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSurfaceDetail(ctx, game) {
  // Lily pads with two lotus blooms.
  const pads = [[470, 640, 46], [560, 668, 34], [1120, 622, 52], [1036, 664, 36], [700, 690, 40]];
  for (const [x, y, r] of pads) {
    const bob = Math.sin(game.time * 1.1 + x) * 2;
    ctx.fillStyle = '#1e5c46';
    ctx.beginPath();
    ctx.moveTo(x, y + bob);
    ctx.arc(x, y + bob, r, 0.5, Math.PI * 2 - 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a7a5c';
    ctx.beginPath(); ctx.ellipse(x - r * 0.2, y + bob - 3, r * 0.62, r * 0.3, -0.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const [x, y] of [[1120, 606], [470, 624]]) {
    const bob = Math.sin(game.time * 1.1 + x) * 2;
    ctx.fillStyle = '#f6a8c1';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(x + i * 8, y + bob - Math.abs(i) * -2, 7, 13 - Math.abs(i) * 2.4, i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(x, y + bob, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  // Reeds at both edges.
  ctx.strokeStyle = '#14342e';
  ctx.lineWidth = 4;
  for (let i = 0; i < 22; i++) {
    const left = i < 11;
    const x = left ? 8 + i * 13 : W - 8 - (i - 11) * 13;
    const hgt = 90 + ((i * 47) % 80);
    const sway = Math.sin(game.time * 0.9 + i * 1.3) * 7;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + sway * 0.4, H - hgt * 0.6, x + sway, H - hgt);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#4a3220';
      ctx.beginPath(); ctx.ellipse(x + sway, H - hgt - 8, 5, 15, sway * 0.02, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Expanding ripples.
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(200,235,255,${0.55 * (1 - r.t / 1.15)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDockAndAngler(ctx, game) {
  const deckY = ANGLER.y;
  // Posts.
  ctx.fillStyle = '#3a2a1e';
  for (const x of [44, 150, 258, 348]) ctx.fillRect(x, deckY, 17, 190 - (x % 40));
  // Planks with warm lantern-side shading.
  for (let i = 0; i < 9; i++) {
    const x = 6 + i * 42;
    ctx.fillStyle = i % 2 ? '#6b4a2f' : '#7a5638';
    ctx.fillRect(x, deckY - 13, 39, 15);
    ctx.fillStyle = 'rgba(255,190,110,0.20)';
    ctx.fillRect(x, deckY - 13, 39, 3.5);
  }
  ctx.fillStyle = '#4c3520';
  ctx.fillRect(0, deckY + 2, 386, 9);
  // Bucket + coiled spare line.
  ctx.fillStyle = '#54677c';
  ctx.beginPath();
  ctx.moveTo(120, deckY - 42); ctx.lineTo(158, deckY - 42);
  ctx.lineTo(152, deckY - 12); ctx.lineTo(126, deckY - 12);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8fa8bf'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(139, deckY - 42, 19, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,230,0.7)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(310, deckY - 16 - i * 4, 24 - i * 4, 7 - i, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawLanternPost(ctx, game, 84, deckY);
  drawAngler(ctx, game);
}

function drawLanternPost(ctx, game, x, deckY) {
  ctx.fillStyle = '#2e2118';
  ctx.fillRect(x - 4, deckY - 148, 8, 148);
  ctx.fillRect(x - 4, deckY - 148, 44, 7);
  const lx = x + 38, ly = deckY - 118;
  const flicker = 0.85 + 0.15 * Math.sin(game.time * 7.3) + game.upgrades.lantern * 0.12;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 120 + game.upgrades.lantern * 26);
  glow.addColorStop(0, `rgba(255,205,110,${0.55 * flicker})`);
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 130 + game.upgrades.lantern * 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx, deckY - 141); ctx.lineTo(lx, ly - 20); ctx.stroke();
  ctx.fillStyle = '#241a12';
  rr(ctx, lx - 15, ly - 21, 30, 42, 5); ctx.fill();
  ctx.fillStyle = '#ffd98c';
  rr(ctx, lx - 10, ly - 15, 20, 30, 4); ctx.fill();
  ctx.fillStyle = '#fff6da';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 2, 5.5, 10 + Math.sin(game.time * 9) * 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawAngler(ctx, game) {
  const { x, y } = ANGLER;
  const fightLean = game.mode === 'fight' ? clamp(game.fight.tension / 100, 0, 1) * 10 : 0;
  const idleBob = Math.sin(game.time * 1.6) * 1.6;
  ctx.save();
  ctx.translate(x + fightLean, y + idleBob);
  const coat = '#20344f';
  const coatLit = '#2e4a6e';
  // Legs + boots.
  ctx.fillStyle = '#182740';
  ctx.fillRect(-13, -58, 11, 52);
  ctx.fillRect(4, -58, 11, 52);
  ctx.fillStyle = '#101a2c';
  ctx.fillRect(-16, -8, 19, 8);
  ctx.fillRect(2, -8, 20, 8);
  // Coat with a lantern-lit edge.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-20, -58);
  ctx.quadraticCurveTo(-24, -112, -12, -132);
  ctx.lineTo(16, -132);
  ctx.quadraticCurveTo(26, -104, 21, -58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = coatLit;
  ctx.beginPath();
  ctx.moveTo(-20, -58);
  ctx.quadraticCurveTo(-24, -112, -12, -132);
  ctx.lineTo(-4, -132);
  ctx.quadraticCurveTo(-13, -100, -11, -58);
  ctx.closePath(); ctx.fill();
  // Scarf.
  ctx.fillStyle = '#c8543f';
  rr(ctx, -13, -140, 30, 11, 5); ctx.fill();
  ctx.fillRect(8, -132, 9, 30 + Math.sin(game.time * 2.2) * 3);
  // Head + wide hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(2, -152, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath(); ctx.ellipse(2, -163, 27, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13, -163);
  ctx.quadraticCurveTo(-11, -184, 3, -185);
  ctx.quadraticCurveTo(17, -184, 17, -163);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8543f';
  ctx.fillRect(-12, -168, 29, 5);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = coatLit;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -122); ctx.lineTo(46, -104); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -108); ctx.lineTo(62, -116); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(48, -103, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(64, -116, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: a tapered curve from grip to tip, bending under tension.
  const bend = game.mode === 'fight' ? clamp(game.fight.tension, 0, 110) * 0.55
    : game.charging ? game.power * 34 : 6;
  const gripX = x + 52 + fightLean, gripY = y - 108 + idleBob;
  ctx.strokeStyle = '#5a4028';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gripX - 26, gripY + 16);
  ctx.quadraticCurveTo(
    lerp(gripX, ROD_TIP.x, 0.55), lerp(gripY, ROD_TIP.y, 0.55) - 26 + bend * 0.5,
    ROD_TIP.x, ROD_TIP.y + bend * 0.55,
  );
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,150,0.5)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(gripX - 26, gripY + 14);
  ctx.quadraticCurveTo(
    lerp(gripX, ROD_TIP.x, 0.55), lerp(gripY, ROD_TIP.y, 0.55) - 28 + bend * 0.5,
    ROD_TIP.x, ROD_TIP.y + bend * 0.55 - 2,
  );
  ctx.stroke();
  // Reel spool.
  ctx.fillStyle = '#c8a24a';
  ctx.beginPath(); ctx.arc(gripX + 4, gripY + 12, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5f24';
  ctx.beginPath(); ctx.arc(gripX + 4, gripY + 12, 4.5, 0, Math.PI * 2); ctx.fill();
  return { tipX: ROD_TIP.x, tipY: ROD_TIP.y + bend * 0.55 };
}

function lineTo(ctx, tip, x, y, sag) {
  ctx.strokeStyle = 'rgba(245,248,255,0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + sag, x, y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,190,255,0.35)';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + x) / 2, (tip.y + y) / 2 + sag, x, y);
  ctx.stroke();
}

function drawLineAndTackle(ctx, game) {
  const bend = game.mode === 'fight' ? clamp(game.fight.tension, 0, 110) * 0.55
    : game.charging ? game.power * 34 : 6;
  const tip = { x: ROD_TIP.x, y: ROD_TIP.y + bend * 0.55 };

  if (game.mode === 'aim') {
    // Aim reticle + dotted cast arc preview.
    const { x, y } = game.aim;
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(x, y, 34, 12, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, 15, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.75)';
    for (let i = 1; i <= 14; i++) {
      const t = i / 15;
      const px = lerp(tip.x, x, t);
      const py = lerp(tip.y, y, t) - Math.sin(t * Math.PI) * 150;
      ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    lineTo(ctx, tip, tip.x + 26, tip.y + 66 + Math.sin(game.time * 2) * 4, 18);
    drawBobber(ctx, tip.x + 26, tip.y + 72 + Math.sin(game.time * 2) * 4, 0);
    if (game.charging) drawPowerMeter(ctx, game);
  }

  if (game.mode === 'casting' && game.bobber) {
    lineTo(ctx, tip, game.bobber.x, game.bobber.y, 26);
    drawBobber(ctx, game.bobber.x, game.bobber.y, game.time * 9);
  }

  if ((game.mode === 'waiting' || game.mode === 'bite') && game.bobber) {
    const dip = game.mode === 'bite' ? 13 + Math.sin(game.time * 26) * 4
      : Math.sin(game.time * 2.6) * 3.2;
    lineTo(ctx, tip, game.bobber.x, game.bobber.y + dip, 44);
    drawBobber(ctx, game.bobber.x, game.bobber.y + dip, 0);
    if (game.mode === 'bite') {
      const pulse = 1 + Math.sin(game.time * 14) * 0.12;
      ctx.save();
      ctx.translate(game.bobber.x, game.bobber.y - 64);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3.4; ctx.stroke();
      text(ctx, '!', 0, 2, 40, '#5c3a05', 'center', 900);
      ctx.restore();
      // Shrinking hook window ring.
      ctx.strokeStyle = '#ff6b5c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(game.bobber.x, game.bobber.y, 40, -Math.PI / 2,
        -Math.PI / 2 + clamp(game.biteWindow / 1.15, 0, 1) * Math.PI * 2);
      ctx.stroke();
    }
  }

  if (game.mode === 'fight' && game.fight && game.hooked) {
    const f = game.fight;
    const fish = game.hooked;
    const len = 138 + fish.kg * 13 + fish.species.rarity * 9;
    const thrash = Math.sin(game.time * 11) * 0.30 + f.leap * -0.45;
    const mouthX = f.fishX - len * 0.48;
    const mouthY = f.fishY - 6;
    // Taut line, glowing hotter as tension rises.
    const heat = clamp(f.tension / 100, 0, 1);
    ctx.strokeStyle = `rgba(255,${Math.round(248 - heat * 130)},${Math.round(255 - heat * 190)},0.98)`;
    ctx.lineWidth = 2.6 + heat * 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + mouthX) / 2, (tip.y + mouthY) / 2 + (1 - heat) * 40, mouthX, mouthY);
    ctx.stroke();
    // The fish itself, half out of the water and fighting.
    ctx.save();
    ctx.translate(f.fishX, f.fishY);
    ctx.rotate(thrash);
    drawFish(ctx, fish.species, len, { flip: true, wiggle: game.time * 16 });
    ctx.restore();
    // Hook glint at the mouth.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(mouthX, mouthY, 4.4, 0, Math.PI * 2); ctx.fill();
    drawTensionMeter(ctx, game);
  }
}

function drawBobber(ctx, x, y, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(spin) * 0.25);
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e2483d';
  ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#8a2a22';
  ctx.fillRect(-2, -21, 4, 12);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -23, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPowerMeter(ctx, game) {
  const x = 470, y = 648, w = 420, h = 26;
  ctx.fillStyle = 'rgba(10,16,36,0.82)';
  rr(ctx, x - 14, y - 40, w + 28, h + 58, 14); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'CAST POWER — release near the gold mark', x + w / 2, y - 20, 17, INK, 'center', 800);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57c785');
  grad.addColorStop(0.72, '#ffd166');
  grad.addColorStop(1, '#ff6b5c');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = grad;
  rr(ctx, x, y, Math.max(10, w * game.power), h, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * 0.72 - 2, y - 5, 4, h + 10);
}

function drawTensionMeter(ctx, game) {
  const f = game.fight;
  const zone = tensionZone(game);
  const x = 392, y = 612, w = 560, h = 30;
  ctx.fillStyle = 'rgba(10,16,36,0.86)';
  rr(ctx, x - 18, y - 66, w + 36, h + 112, 16); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, f.reeling ? 'REELING…' : 'HOLD to reel — keep tension in the GREEN',
    x + w / 2, y - 42, 21, f.reeling ? GOLD : INK, 'center', 800);
  // Track with slack / green / danger bands.
  ctx.fillStyle = '#3d5a80';
  rr(ctx, x, y, w * (zone.lo / 112), h, 8); ctx.fill();
  ctx.fillStyle = '#3fae6a';
  ctx.fillRect(x + w * (zone.lo / 112), y, w * ((zone.hi - zone.lo) / 112), h);
  ctx.fillStyle = '#c94f42';
  rr(ctx, x + w * (zone.hi / 112), y, w * (1 - zone.hi / 112), h, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  text(ctx, 'SLACK', x + w * (zone.lo / 224), y + h / 2, 14, '#dbeafe', 'center', 800);
  text(ctx, 'SWEET SPOT', x + w / 2, y + h / 2, 15, '#eafff1', 'center', 900);
  text(ctx, 'SNAP!', x + w * ((zone.hi + 112) / 224), y + h / 2, 14, '#ffe1dc', 'center', 800);
  // Needle.
  const nx = x + w * clamp(f.tension / 112, 0, 1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y - 9); ctx.lineTo(nx - 9, y - 24); ctx.lineTo(nx + 9, y - 24);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2.4, y - 6, 4.8, h + 12);
  // Distance-to-dock bar.
  const dy = y + h + 14;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, x, dy, w, 17, 7); ctx.fill();
  ctx.fillStyle = '#6fc3ff';
  rr(ctx, x, dy, w * (1 - f.distance / f.maxDistance), 17, 7); ctx.fill();
  text(ctx, `Fish ${Math.max(0, f.distance).toFixed(0)} m from the dock`, x + w / 2, dy + 9, 15, '#eaf6ff', 'center', 800);
  if (f.strain > 0.25) {
    text(ctx, 'LINE STRAINING!', x + w / 2, y - 78, 24, '#ff8a7a', 'center', 900);
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFireflies(ctx, game) {
  for (const f of game.fireflies) {
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(f.phase * 2.1));
    ctx.fillStyle = `rgba(255,226,140,${0.75 * glow})`;
    ctx.beginPath(); ctx.arc(f.x, f.y, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,210,110,${0.16 * glow})`;
    ctx.beginPath(); ctx.arc(f.x, f.y, 8, 0, Math.PI * 2); ctx.fill();
  }
}

// --- HUD + prompt ----------------------------------------------------------

function coinIcon(ctx, x, y, r = 11) {
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b9821e'; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, 'c', x, y + 0.5, r * 1.15, '#8a5f10', 'center', 900);
}

function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(10,16,36,0.78)';
  rr(ctx, 12, 10, 560, 52, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, `Day ${game.day}`, 30, 37, 22, GOLD, 'left', 800);
  text(ctx, fmtClock(game.dayLeft), 108, 37, 24, game.dayLeft < 30 ? '#ff8a7a' : INK, 'left', 800);
  // Catch counter with a little painted fish.
  ctx.save();
  ctx.translate(206, 37);
  drawFish(ctx, SPECIES[1], 40, { wiggle: game.time * 5 });
  ctx.restore();
  text(ctx, `Caught: ${game.catches.length}`, 240, 37, 23, INK, 'left', 800);
  coinIcon(ctx, 404, 37);
  text(ctx, `${game.coins}`, 422, 37, 24, GOLD, 'left', 800);
  // Day goal progress.
  const gx = 486, gw = 72;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, gx, 30, gw, 14, 7); ctx.fill();
  ctx.fillStyle = '#57c785';
  rr(ctx, gx, 30, gw * clamp(game.earnedToday / DAY_GOAL_COINS, 0, 1), 14, 7); ctx.fill();
  text(ctx, `goal ${DAY_GOAL_COINS}`, gx + gw / 2, 52, 11.5, DIM, 'center', 600);
}

const PROMPTS = {
  aim: 'Move mouse to aim · HOLD mouse / SPACE to charge · release to cast',
  casting: 'Cast away…',
  waiting: 'Wait for the bite… watch the bobber',
  bite: 'BITE! Click or press SPACE to hook it!',
  caught: 'Counted in your logbook — the day grows richer.',
  log: 'Your logbook: every catch, weighed and priced.',
  shop: 'Spend the day’s earnings. Upgrades last all season.',
  help: 'How to fish Lanternmere',
  pause: 'Paused — the lake waits.',
  dayend: 'Dusk deepens. Here is what the day was worth.',
};

function drawPrompt(ctx, game) {
  if (['title', 'fight', 'log', 'shop', 'help'].includes(game.mode)) return;
  const msg = game.messageT > 0 && game.message ? game.message : PROMPTS[game.mode];
  if (!msg) return;
  ctx.font = '700 21px Georgia, serif';
  const w = ctx.measureText(msg).width + 44;
  const y = game.mode === 'caught' || game.mode === 'dayend' ? 74 : 678;
  ctx.fillStyle = 'rgba(10,16,36,0.82)';
  rr(ctx, W / 2 - w / 2, y - 21, w, 42, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, msg, W / 2, y + 1, 21,
    game.mode === 'bite' ? '#ffcf4d' : INK, 'center', 700);
}

// --- Panels ----------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,10,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PANEL;
  rr(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,209,102,0.18)'; ctx.lineWidth = 1.2;
  rr(ctx, x + 7, y + 7, w - 14, h - 14, 17); ctx.stroke();
}

function stars(ctx, rarity, x, y, size = 22) {
  const r = RARITIES[rarity];
  let str = '';
  for (let i = 0; i < 5; i++) str += i < r.stars ? '★' : '☆';
  text(ctx, str, x, y, size, r.color, 'center', 800);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,10,30,0.28)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'LANTERNMERE', W / 2, 138, 84, '#ffe9b8', 'center', 900);
  text(ctx, '— dusk fishing on the stillwater —', W / 2, 196, 27, '#f2c894', 'center', 600);
  wrapCenter(ctx,
    'Cast into lantern light, hook what bites, and fight it to the dock without snapping the line. ' +
    `Fill the logbook, sell the day for ${DAY_GOAL_COINS} coins, and upgrade your gear before dark.`,
    W / 2, 238, 760, 21, INK);
  // A parade of the lake's species under the title.
  SPECIES.forEach((s, i) => {
    ctx.save();
    ctx.translate(250 + i * 112, 356 + Math.sin(game.time * 2 + i * 1.4) * 5);
    drawFish(ctx, s, 88, { wiggle: game.time * 6 + i });
    ctx.restore();
  });
  text(ctx, 'Eight species · one legendary · every catch counted and priced',
    W / 2, 412, 19, DIM, 'center', 600);
}

function wrapCenter(ctx, str, cx, y, maxWidth, size, color) {
  ctx.font = `400 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, cx, y + i * size * 1.4, size, color, 'center', 400));
}

function drawCatchCard(ctx, game) {
  const entry = game.lastCatch;
  if (!entry) return;
  const s = entry.species;
  const rarity = RARITIES[s.rarity];
  panel(ctx, 330, 92, 620, 478);
  text(ctx, entry.trophy ? 'TROPHY CATCH!' : 'CAUGHT!', W / 2, 140, 40, GOLD, 'center', 900);
  text(ctx, `Catch #${entry.n} — counted in the logbook`, W / 2, 178, 21, DIM, 'center', 600);
  // Portrait pool.
  const pool = ctx.createRadialGradient(W / 2, 292, 10, W / 2, 292, 240);
  pool.addColorStop(0, 'rgba(70,130,180,0.55)');
  pool.addColorStop(1, 'rgba(20,50,90,0.05)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(W / 2, 292, 262, 104, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(W / 2, 292 + Math.sin(game.time * 2.4) * 4);
  ctx.rotate(Math.sin(game.time * 2.4) * 0.045);
  drawFish(ctx, s, 380, { wiggle: game.time * 7 });
  ctx.restore();
  text(ctx, s.name, W / 2, 420, 44, INK, 'center', 900);
  stars(ctx, s.rarity, W / 2 - 92, 458, 24);
  text(ctx, rarity.name, W / 2 + 66, 458, 23, rarity.color, 'center', 800);
  // Weight + value chips.
  chip(ctx, W / 2 - 218, 480, 200, 52, `${entry.kg.toFixed(2)} kg`, 'weight');
  chip(ctx, W / 2 + 18, 480, 200, 52, `${entry.value} coins`, 'sold for');
  wrapCenter(ctx, s.blurb, W / 2, 550, 520, 17.5, DIM);
}

function chip(ctx, x, y, w, h, big, small) {
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, big, x + w / 2, y + h / 2 - 8, 25, GOLD, 'center', 800);
  text(ctx, small, x + w / 2, y + h / 2 + 15, 13.5, DIM, 'center', 600);
}

function drawLog(ctx, game) {
  panel(ctx, 240, 78, 800, 544);
  text(ctx, 'LOGBOOK', W / 2, 124, 40, GOLD, 'center', 900);
  text(ctx, `Day ${game.day} on Lanternmere`, W / 2, 160, 19, DIM, 'center', 600);
  const x0 = 300, x1 = 980;
  ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x0, 186); ctx.lineTo(x1, 186); ctx.stroke();
  text(ctx, '#', x0 + 16, 204, 17, DIM, 'center', 700);
  text(ctx, 'Species', x0 + 150, 204, 17, DIM, 'left', 700);
  text(ctx, 'Rarity', 640, 204, 17, DIM, 'center', 700);
  text(ctx, 'Weight', 790, 204, 17, DIM, 'center', 700);
  text(ctx, 'Value', 920, 204, 17, DIM, 'center', 700);
  const rows = game.catches.slice(-8);
  if (rows.length === 0) {
    text(ctx, 'No catches yet — the first cast is waiting.', W / 2, 300, 23, DIM, 'center', 600);
  }
  rows.forEach((entry, i) => {
    const y = 240 + i * 40;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      rr(ctx, x0 - 8, y - 18, x1 - x0 + 16, 36, 8); ctx.fill();
    }
    text(ctx, `${entry.n}`, x0 + 16, y, 20, DIM, 'center', 700);
    ctx.save();
    ctx.translate(x0 + 78, y);
    drawFish(ctx, entry.species, 62, { wiggle: game.time * 5 + i });
    ctx.restore();
    text(ctx, entry.species.name + (entry.trophy ? '  ★' : ''), x0 + 122, y, 21.5, INK, 'left', 700);
    text(ctx, RARITIES[entry.species.rarity].name, 640, y, 19,
      RARITIES[entry.species.rarity].color, 'center', 700);
    text(ctx, `${entry.kg.toFixed(2)} kg`, 790, y, 20, INK, 'center', 600);
    coinIcon(ctx, 878, y, 10);
    text(ctx, `${entry.value}`, 896, y, 21, GOLD, 'left', 800);
  });
  const totalY = 240 + Math.max(rows.length, 1) * 40 + 22;
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.beginPath(); ctx.moveTo(x0, totalY - 24); ctx.lineTo(x1, totalY - 24); ctx.stroke();
  const total = game.catches.reduce((sum, c) => sum + c.value, 0);
  text(ctx,
    `Day's worth so far: ${total} coins from ${game.catches.length} catch${game.catches.length === 1 ? '' : 'es'}` +
    `  ·  goal ${DAY_GOAL_COINS}`,
    W / 2, Math.min(totalY + 6, 592), 25, GOLD, 'center', 900);
}

function drawUpgradeIcon(ctx, icon, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  if (icon === 'rod') {
    ctx.strokeStyle = '#a8d08d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-26, 26); ctx.quadraticCurveTo(8, -8, 30, -30); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, -30); ctx.quadraticCurveTo(34, -4, 26, 16); ctx.stroke();
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.arc(26, 20, 6, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'bait') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, -16, 11, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-17, -13, 13, 6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, -13, 13, 6, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'line') {
    ctx.strokeStyle = '#cfe6ff'; ctx.lineWidth = 3.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -12 + i * 13, 26 - i * 4, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(22, 12); ctx.quadraticCurveTo(36, 24, 30, 34); ctx.stroke();
  } else {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
    glow.addColorStop(0, 'rgba(255,205,110,0.8)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a12';
    rr(ctx, -14, -22, 28, 44, 5); ctx.fill();
    ctx.fillStyle = '#ffd98c';
    rr(ctx, -9, -16, 18, 32, 4); ctx.fill();
    ctx.fillStyle = '#fff6da';
    ctx.beginPath(); ctx.ellipse(0, 2, 5, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawShop(ctx, game) {
  panel(ctx, 150, 78, 980, 544);
  text(ctx, 'TACKLE SHOP', W / 2, 124, 40, GOLD, 'center', 900);
  text(ctx, `You hold ${game.coins} coins · earned ${game.earnedToday} today · goal ${DAY_GOAL_COINS}`,
    W / 2, 162, 21, INK, 'center', 700);
  UPGRADES.forEach((up, i) => {
    const x = 186 + i * 228, y = 196, w = 216, h = 306;
    const level = game.upgrades[up.id];
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
    drawUpgradeIcon(ctx, up.icon, x + w / 2, y + 62);
    text(ctx, up.name, x + w / 2, y + 128, 24, INK, 'center', 800);
    // Level pips.
    for (let p = 0; p < up.max; p++) {
      ctx.fillStyle = p < level ? GOLD : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(x + w / 2 - 26 + p * 26, y + 158, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, `Level ${level} / ${up.max}`, x + w / 2, y + 186, 16.5, DIM, 'center', 600);
    wrapCenter(ctx, up.desc, x + w / 2, y + 222, w - 30, 17, DIM);
  });
  const total = game.catches.reduce((sum, c) => sum + c.value, 0);
  text(ctx, `Today's catch is worth ${total} coins across ${game.catches.length} fish — spend it well.`,
    W / 2, 586, 20, DIM, 'center', 600);
}

function drawHelp(ctx, game) {
  panel(ctx, 290, 78, 700, 544);
  text(ctx, 'HOW TO PLAY', W / 2, 126, 38, GOLD, 'center', 900);
  const rows = [
    ['Aim', 'Move the mouse (or arrow keys) over the water. Fish shadows show where they cruise; rare ones shimmer gold.'],
    ['Cast', 'HOLD mouse or SPACE to charge power, release to cast. Land near the gold mark for the spot you aimed at.'],
    ['Hook', 'When the bobber dunks and “!” flashes, click or press SPACE inside the shrinking ring.'],
    ['Fight', 'HOLD to reel, release to rest. Keep the tension needle in the GREEN sweet spot: red strains and snaps the line, slack lets it run.'],
    ['Sell & upgrade', 'Every catch is counted in the logbook and sold for coins. Press B for the tackle shop, L for the logbook.'],
    ['The day', `You have until dark (${fmtClock(240)}). Earn ${DAY_GOAL_COINS} coins to make the day. P pauses, M mutes.`],
  ];
  rows.forEach(([head, body], i) => {
    const y = 182 + i * 70;
    text(ctx, head, 356, y, 22, GOLD, 'left', 800);
    wrap(ctx, body, 520, y - 8, 420, 18.5, INK);
  });
}

function drawPause(ctx, game) {
  panel(ctx, 440, 190, 400, 410);
  text(ctx, 'PAUSED', W / 2, 262, 44, GOLD, 'center', 900);
  text(ctx, `Day ${game.day} · ${game.catches.length} caught · ${game.coins} coins`,
    W / 2, 312, 20, DIM, 'center', 600);
  ctx.save();
  ctx.translate(W / 2, 356);
  drawFish(ctx, SPECIES[6], 120, { wiggle: game.time * 5 });
  ctx.restore();
}

function drawDayEnd(ctx, game) {
  const total = game.catches.reduce((sum, c) => sum + c.value, 0);
  const made = game.earnedToday >= DAY_GOAL_COINS;
  panel(ctx, 330, 92, 620, 478);
  text(ctx, made ? 'A GOLDEN DAY!' : 'THE DAY IS DONE', W / 2, 146, 42, GOLD, 'center', 900);
  text(ctx, made
    ? `You beat the ${DAY_GOAL_COINS}-coin goal under the lanterns.`
    : `The lanterns dim at ${game.earnedToday} of ${DAY_GOAL_COINS} coins. Tomorrow, then.`,
  W / 2, 188, 20.5, DIM, 'center', 600);
  const best = game.catches.reduce((a, c) => (c.kg > (a?.kg ?? 0) ? c : a), null);
  if (best) {
    ctx.save();
    ctx.translate(W / 2, 282);
    drawFish(ctx, best.species, 300, { wiggle: game.time * 6 });
    ctx.restore();
    text(ctx, `Best fish: ${best.species.name}, ${best.kg.toFixed(2)} kg`,
      W / 2, 356, 22, INK, 'center', 700);
  } else {
    text(ctx, 'No fish today — only the sound of water.', W / 2, 282, 23, DIM, 'center', 600);
  }
  chip(ctx, W / 2 - 272, 392, 168, 62, `${game.catches.length}`, 'fish caught');
  chip(ctx, W / 2 - 84, 392, 168, 62, `${total} coins`, "day's worth");
  chip(ctx, W / 2 + 104, 392, 168, 62, `${game.coins}`, 'coins held');
  text(ctx, `${game.stats.casts} casts · ${game.stats.escaped} escaped · ${game.stats.snapped} lines snapped`,
    W / 2, 500, 18.5, DIM, 'center', 600);
}

function drawButtons(ctx, game, ui) {
  for (const b of buttonsFor(game)) {
    const hover = ui.mouse.x >= b.x && ui.mouse.x <= b.x + b.w &&
      ui.mouse.y >= b.y && ui.mouse.y <= b.y + b.h;
    ctx.save();
    if (b.disabled) ctx.globalAlpha = 0.45;
    ctx.fillStyle = b.primary ? (hover ? '#ffdf8e' : GOLD) : (hover ? 'rgba(52,68,110,0.95)' : 'rgba(24,34,64,0.92)');
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = b.primary ? '#a8741a' : 'rgba(255,209,102,0.55)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1,
      b.h >= 54 ? 25 : b.h >= 46 ? 21 : 17.5,
      b.primary ? '#4a3205' : INK, 'center', 800);
    ctx.restore();
  }
}
