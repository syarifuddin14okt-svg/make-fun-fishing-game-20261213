// Lanternmere world state and simulation: the day clock, coin economy,
// upgrade shop, ambient fish shadows, particles, and the cast -> bite ->
// fight -> catch loop. Rendering lives in render.js; input in main.js.

import { makeRng, clamp, lerp, dist } from './random.js';
import { SPECIES, rollSpecies, rollCatch } from './species.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 322;          // surface line of the lake
export const ROD_TIP = { x: 352, y: 252 };
export const ANGLER = { x: 238, y: 438 }; // feet on the dock
export const DAY_SECONDS = 240;      // one dusk of fishing
export const DAY_GOAL_COINS = 400;   // "what the day was worth" target

export const UPGRADES = [
  {
    id: 'rod', name: 'Willow Rod', icon: 'rod', max: 3, costs: [60, 140, 300],
    desc: 'Reel faster; the green tension zone widens.',
  },
  {
    id: 'bait', name: 'Firefly Bait', icon: 'bait', max: 3, costs: [50, 120, 260],
    desc: 'Rarer species bite far more often.',
  },
  {
    id: 'line', name: 'Silk Line', icon: 'line', max: 3, costs: [45, 110, 240],
    desc: 'Line strains less and forgives red-zone surges.',
  },
  {
    id: 'lantern', name: 'Bright Lantern', icon: 'lantern', max: 3, costs: [40, 100, 220],
    desc: 'Fish gather sooner; rare fish drift closer.',
  },
];

export function createGame(seed = 20261213) {
  const rng = makeRng(seed);
  const game = {
    seed, rng,
    mode: 'title',        // title | aim | casting | waiting | bite | fight | caught | log | shop | help | pause | dayend
    returnMode: 'aim',    // where log/shop/help return to
    time: 0,
    dayLeft: DAY_SECONDS,
    day: 1,
    coins: 25,
    earnedToday: 0,
    catches: [],          // {species, kg, value, trophy, when}
    bestKg: 0,
    upgrades: { rod: 0, bait: 0, line: 0, lantern: 0 },
    aim: { x: 820, y: 500 },
    charging: false,
    power: 0,             // 0..1 while holding to cast
    powerDir: 1,
    bobber: null,         // {x,y,vx,vy,tx,ty,t,dur,landed}
    waitTimer: 0,
    nibbleTimer: 0,
    biteWindow: 0,
    hooked: null,         // {species, kg, value, trophy}
    fight: null,          // {distance, tension, surge, surgeTimer, fishX, fishY, leap, strain}
    shadows: [],
    particles: [],
    ripples: [],
    fireflies: [],
    toast: null,          // {text, t, color}
    message: '',
    messageT: 0,
    shake: 0,
    stats: { casts: 0, hookedCount: 0, escaped: 0, snapped: 0 },
    shot: null,
  };
  for (let i = 0; i < 9; i++) game.shadows.push(spawnShadow(game, true));
  for (let i = 0; i < 26; i++) {
    game.fireflies.push({
      x: rng.range(40, W - 40), y: rng.range(180, 560),
      phase: rng.range(0, Math.PI * 2), speed: rng.range(0.3, 0.9),
    });
  }
  return game;
}

export function spawnShadow(game, anywhere = false) {
  const rng = game.rng;
  const species = SPECIES[rng.int(0, SPECIES.length - 1)];
  const dir = rng.chance(0.5) ? 1 : -1;
  return {
    species,
    x: anywhere ? rng.range(380, 1220) : (dir > 0 ? 360 : 1240),
    y: rng.range(400, 660),
    dir,
    speed: rng.range(14, 38) * (species.rarity >= 3 ? 0.7 : 1),
    len: rng.range(46, 92) * (species.rarity >= 3 ? 1.35 : 1),
    phase: rng.range(0, Math.PI * 2),
    targetBobber: false,
  };
}

export function toast(game, text, color = '#ffe9b8') {
  game.toast = { text, t: 2.6, color };
}

export function say(game, text) {
  game.message = text;
  game.messageT = 3.2;
}

export function splash(game, x, y, count = 22, power = 1) {
  for (let i = 0; i < count; i++) {
    const a = game.rng.range(-Math.PI * 0.85, -Math.PI * 0.15);
    const sp = game.rng.range(60, 240) * power;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: game.rng.range(0.35, 0.8),
      t: 0,
      r: game.rng.range(1.6, 4.2),
      color: game.rng.chance(0.3) ? '#ffffff' : '#bfe8ff',
      gravity: 620,
    });
  }
  game.ripples.push({ x, y, r: 6, t: 0, max: 70 * power });
}

export function sparkle(game, x, y, count = 16, color = '#ffd166') {
  for (let i = 0; i < count; i++) {
    const a = game.rng.range(0, Math.PI * 2);
    const sp = game.rng.range(20, 130);
    game.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      life: game.rng.range(0.4, 0.9), t: 0,
      r: game.rng.range(1.5, 3.4), color, gravity: -60,
    });
  }
}

// Ambient life that runs in every mode: shadows cruise, ripples spread,
// particles fall, fireflies drift, toasts fade.
export function updateAmbient(game, dt) {
  game.time += dt;
  for (const s of game.shadows) {
    s.phase += dt * (2.2 + s.speed * 0.03);
    if (s.targetBobber && game.bobber && game.bobber.landed) {
      const dx = game.bobber.x - s.x;
      const dy = (game.bobber.y + 26) - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = clamp(d * 0.9, 18, 95);
      s.x += (dx / d) * sp * dt;
      s.y += (dy / d) * sp * dt;
      s.dir = dx >= 0 ? 1 : -1;
    } else {
      s.x += s.dir * s.speed * dt;
      s.y += Math.sin(s.phase * 0.7) * 7 * dt;
      if (s.x < 350) s.dir = 1;
      if (s.x > 1250) s.dir = -1;
      s.y = clamp(s.y, 385, 675);
    }
  }
  game.particles = game.particles.filter((p) => {
    p.t += dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.t < p.life;
  });
  game.ripples = game.ripples.filter((r) => {
    r.t += dt;
    r.r = 6 + (r.max - 6) * Math.min(1, r.t / 1.1);
    return r.t < 1.15;
  });
  for (const f of game.fireflies) {
    f.phase += dt * f.speed;
    f.x += Math.sin(f.phase * 1.7) * 9 * dt;
    f.y += Math.cos(f.phase * 2.3) * 7 * dt;
  }
  if (game.toast) { game.toast.t -= dt; if (game.toast.t <= 0) game.toast = null; }
  if (game.messageT > 0) game.messageT -= dt;
  game.shake = Math.max(0, game.shake - dt * 26);
}

// --- Casting ---------------------------------------------------------------

export function beginCharge(game) {
  game.charging = true;
  game.power = 0;
  game.powerDir = 1;
}

export function releaseCast(game) {
  game.charging = false;
  const rng = game.rng;
  // Power scales how far toward (or past) the aim point the bobber lands;
  // a full-power cast overshoots, a soft one falls short. Sweet spot ~0.72.
  const reach = 0.45 + game.power * 0.85;
  const tx = clamp(ROD_TIP.x + (game.aim.x - ROD_TIP.x) * reach + rng.range(-14, 14), 400, 1230);
  const ty = clamp(ROD_TIP.y + (game.aim.y - ROD_TIP.y) * reach + rng.range(-10, 10), 360, 680);
  game.bobber = {
    x: ROD_TIP.x, y: ROD_TIP.y, sx: ROD_TIP.x, sy: ROD_TIP.y,
    tx, ty, t: 0, dur: 0.55 + game.power * 0.45, landed: false,
  };
  game.mode = 'casting';
  game.stats.casts += 1;
  return 'cast';
}

export function updateCasting(game, dt) {
  const b = game.bobber;
  b.t += dt / b.dur;
  const t = Math.min(1, b.t);
  b.x = lerp(b.sx, b.tx, t);
  b.y = lerp(b.sy, b.ty, t) - Math.sin(t * Math.PI) * 150;
  if (t >= 1) {
    b.x = b.tx; b.y = b.ty; b.landed = true;
    game.mode = 'waiting';
    const lantern = game.upgrades.lantern;
    game.waitTimer = game.rng.range(2.2, 5.2) * (1 - lantern * 0.16);
    game.nibbleTimer = game.rng.range(0.8, 1.6);
    // The nearest shadow turns curious and comes to inspect the bait.
    let best = null, bestD = Infinity;
    for (const s of game.shadows) {
      const d = dist(s.x, s.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) best.targetBobber = true;
    splash(game, b.x, b.y, 16, 0.7);
    return 'splash';
  }
  return null;
}

// --- Waiting / bite --------------------------------------------------------

export function updateWaiting(game, dt) {
  game.waitTimer -= dt;
  game.nibbleTimer -= dt;
  if (game.nibbleTimer <= 0 && game.waitTimer > 0.4) {
    game.nibbleTimer = game.rng.range(0.7, 1.8);
    if (game.bobber) {
      game.ripples.push({ x: game.bobber.x, y: game.bobber.y, r: 4, t: 0, max: 34 });
      return 'plip';
    }
  }
  if (game.waitTimer <= 0) {
    game.mode = 'bite';
    game.biteWindow = 1.15;
    if (game.bobber) splash(game, game.bobber.x, game.bobber.y, 20, 0.9);
    return 'bite';
  }
  return null;
}

export function hookFish(game) {
  const species = rollSpecies(game.rng, game.upgrades.bait, game.upgrades.lantern);
  game.hooked = rollCatch(game.rng, species);
  const b = game.bobber;
  game.fight = {
    distance: clamp(dist(ROD_TIP.x, ROD_TIP.y, b.x, b.y) / 9, 34, 92),
    maxDistance: 100,
    tension: 42,
    surge: 0,
    surgeTimer: game.rng.range(1.0, 2.0),
    fishX: b.x,
    fishY: b.y + 18,
    leap: 0,
    strain: 0,
    reeling: false,
  };
  game.mode = 'fight';
  game.stats.hookedCount += 1;
  for (const s of game.shadows) s.targetBobber = false;
  splash(game, b.x, b.y, 34, 1.25);
  game.shake = 5;
  return 'hook';
}

export function missBite(game) {
  game.mode = 'aim';
  game.bobber = null;
  for (const s of game.shadows) s.targetBobber = false;
  say(game, 'It slipped the hook — cast again!');
  return 'escape';
}

// --- The fight -------------------------------------------------------------
// Hold to reel: distance falls but tension climbs. Release: tension falls
// but the fish takes line back. Surges spike tension; red zone strains the
// line, slack line lets the fish run. Land it at distance 0.

export function tensionZone(game) {
  const half = 17 + game.upgrades.rod * 4;
  return { lo: 50 - half, hi: 50 + half };
}

export function updateFight(game, dt, holding) {
  const f = game.fight;
  const fish = game.hooked;
  const strength = fish.species.fight * (0.75 + fish.kg / fish.species.kg[1] * 0.55);
  const zone = tensionZone(game);
  f.reeling = holding;

  f.surgeTimer -= dt;
  if (f.surgeTimer <= 0) {
    f.surge = game.rng.range(0.7, 1.5) * strength;
    f.surgeTimer = game.rng.range(1.4, 2.8) / Math.max(0.6, strength);
    f.leap = 1;
    splash(game, f.fishX, Math.max(WATER_Y + 14, f.fishY - 8), 26, 1.1);
    game.shake = Math.max(game.shake, 3.5);
  }
  f.surge = Math.max(0, f.surge - dt * 1.5);
  f.leap = Math.max(0, f.leap - dt * 1.6);

  const reelPower = (7.5 + game.upgrades.rod * 2.2) / Math.max(0.55, strength);
  if (holding) {
    f.tension += dt * (26 + f.surge * 34) * (1 - game.upgrades.line * 0.13);
    const inZone = f.tension >= zone.lo && f.tension <= zone.hi;
    f.distance -= dt * reelPower * (inZone ? 1.35 : 0.8);
  } else {
    f.tension -= dt * 34;
    f.distance += dt * (2.2 + f.surge * 5.5) * strength;
  }
  f.tension = clamp(f.tension, 0, 112);
  f.distance = clamp(f.distance, 0, f.maxDistance);

  // Strain: time spent in the red (or pinned at max) risks a snap.
  if (f.tension > 88) f.strain += dt * (f.tension - 88) * 0.055 * (1 - game.upgrades.line * 0.22);
  else f.strain = Math.max(0, f.strain - dt * 0.55);

  // The fish is drawn on the line between rod tip and its fighting spot,
  // thrashing at the surface and leaping on surges.
  const reach = 0.30 + (f.distance / f.maxDistance) * 0.62;
  const anchorX = game.bobber ? game.bobber.x : 900;
  const anchorY = game.bobber ? game.bobber.y : 520;
  const wobble = Math.sin(game.time * 7.3) * 16 + Math.sin(game.time * 13.1) * 7;
  f.fishX = lerp(ROD_TIP.x + 150, anchorX, reach) + wobble;
  f.fishY = lerp(430, anchorY + 16, reach) - f.leap * 74 + Math.sin(game.time * 9.2) * 5;
  if (game.rng.chance(dt * 7)) {
    splash(game, f.fishX + game.rng.range(-30, 30), Math.max(WATER_Y + 16, f.fishY + 12), 7, 0.55);
  }

  if (f.strain >= 1 || f.tension >= 112) {
    game.stats.snapped += 1;
    game.fight = null; game.hooked = null; game.bobber = null;
    game.mode = 'aim';
    say(game, 'The line snapped! Ease off in the red zone.');
    game.shake = 7;
    return 'snap';
  }
  if (f.distance >= f.maxDistance - 0.01 && f.tension < 12) {
    game.stats.escaped += 1;
    game.fight = null; game.hooked = null; game.bobber = null;
    game.mode = 'aim';
    say(game, 'Too much slack — it shook free.');
    return 'escape';
  }
  if (f.distance <= 0) return landFish(game);
  return holding && game.rng.chance(dt * 16) ? 'reel' : null;
}

export function landFish(game) {
  const fish = game.hooked;
  const entry = {
    species: fish.species,
    kg: fish.kg,
    value: fish.value,
    trophy: fish.trophy,
    when: DAY_SECONDS - game.dayLeft,
    n: game.catches.length + 1,
  };
  game.catches.push(entry);
  game.coins += fish.value;
  game.earnedToday += fish.value;
  game.bestKg = Math.max(game.bestKg, fish.kg);
  game.lastCatch = entry;
  game.fight = null;
  game.bobber = null;
  game.mode = 'caught';
  sparkle(game, 640, 300, 30, fish.species.rarity >= 3 ? '#ffd166' : '#a8ecff');
  return 'caught';
}

// --- Shop ------------------------------------------------------------------

export function buyUpgrade(game, id) {
  const up = UPGRADES.find((u) => u.id === id);
  const level = game.upgrades[id];
  if (!up || level >= up.max) return 'denied';
  const cost = up.costs[level];
  if (game.coins < cost) return 'denied';
  game.coins -= cost;
  game.upgrades[id] += 1;
  return 'buy';
}

export function nextDay(game) {
  game.day += 1;
  game.dayLeft = DAY_SECONDS;
  game.earnedToday = 0;
  game.catches = [];
  game.bobber = null;
  game.fight = null;
  game.hooked = null;
  game.mode = 'aim';
  say(game, `Day ${game.day} on Lanternmere. The lanterns are lit.`);
}
