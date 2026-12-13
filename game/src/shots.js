// Screenshot staging (?shot=fight|catch|log|shop|title&seed=N).
// Each mode dresses the real game state — a genuine fight, catch card,
// logbook and shop — so the screenshots are honest renders of play, with
// the simulation frozen on the staged moment. Normal play never uses this.

import { SPECIES } from './species.js';
import { splash, sparkle } from './world.js';

const byId = (id) => SPECIES.find((s) => s.id === id);

function entry(n, id, kg, value, trophy = false) {
  return { n, species: byId(id), kg, value, trophy, when: n * 24 };
}

// A believable morning's work: six fish landed, one of them a trophy.
function seedCatches(game, includeLast) {
  game.catches = [
    entry(1, 'ember-minnow', 0.62, 8),
    entry(2, 'glass-perch', 1.18, 12),
    entry(3, 'mossback-carp', 2.94, 27),
    entry(4, 'violet-pike', 3.61, 52),
    entry(5, 'glass-perch', 1.44, 15),
    entry(6, 'moon-eel', 2.27, 63),
  ];
  if (includeLast) game.catches.push(entry(7, 'lantern-koi', 3.84, 118, true));
  game.earnedToday = game.catches.reduce((sum, c) => sum + c.value, 0);
  game.coins = 25 + game.earnedToday;
  game.bestKg = Math.max(...game.catches.map((c) => c.kg));
  game.dayLeft = 138;
  game.stats = { casts: 11, hookedCount: 9, escaped: 1, snapped: 1 };
}

export function applyShot(game, name) {
  game.shot = name;
  if (name === 'title' || name === 'start') {
    game.mode = 'title';
    game.aim = { x: 850, y: 510 };
    return true;
  }
  if (name === 'fight' || name === 'cast' || name === 'play') {
    // Cover: a Lantern Koi on the line, mid-leap, tension in the green.
    seedCatches(game, false);
    game.upgrades = { rod: 1, bait: 1, line: 1, lantern: 1 };
    game.mode = 'fight';
    game.hooked = { species: byId('lantern-koi'), kg: 3.84, value: 118, trophy: true };
    game.bobber = { x: 920, y: 520, tx: 920, ty: 520, landed: true };
    game.fight = {
      distance: 44, maxDistance: 100, tension: 57, surge: 0.8, surgeTimer: 9,
      fishX: 852, fishY: 462, leap: 0.85, strain: 0, reeling: true,
    };
    game.aim = { x: 920, y: 520 };
    splash(game, 852, 512, 42, 1.35);
    splash(game, 780, 528, 20, 0.8);
    sparkle(game, 852, 448, 14, '#ffd166');
    game.ripples.push({ x: 852, y: 516, r: 44, t: 0.35, max: 96 });
    game.ripples.push({ x: 920, y: 524, r: 26, t: 0.2, max: 60 });
    return true;
  }
  if (name === 'catch') {
    seedCatches(game, true);
    game.upgrades = { rod: 1, bait: 1, line: 1, lantern: 1 };
    game.lastCatch = game.catches[game.catches.length - 1];
    game.mode = 'caught';
    sparkle(game, 640, 280, 26, '#ffd166');
    return true;
  }
  if (name === 'log') {
    seedCatches(game, true);
    game.upgrades = { rod: 1, bait: 1, line: 1, lantern: 1 };
    game.mode = 'log';
    game.returnMode = 'aim';
    return true;
  }
  if (name === 'shop') {
    seedCatches(game, true);
    game.coins = 286;
    game.upgrades = { rod: 1, bait: 2, line: 0, lantern: 1 };
    game.mode = 'shop';
    game.returnMode = 'aim';
    return true;
  }
  return false;
}
