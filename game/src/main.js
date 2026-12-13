// Lanternmere entrypoint: canvas setup, mouse + keyboard input, the
// mode state machine (title -> aim -> cast -> wait -> bite -> fight ->
// caught, with logbook/shop/help/pause panels), sound cues, and the
// requestAnimationFrame loop. Simulation lives in world.js, painting in
// render.js, species art in species.js, staging for screenshots in shots.js.

import {
  createGame, updateAmbient, beginCharge, releaseCast, updateCasting,
  updateWaiting, hookFish, missBite, updateFight, buyUpgrade, nextDay,
  toast, say, splash, DAY_GOAL_COINS,
} from './world.js';
import { draw, buttonsFor } from './render.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;

const game = createGame(seed);
const sound = new SoundBank();
const ui = { mouse: { x: -100, y: -100 }, mouseDown: false, spaceDown: false };
let goalToastShown = false;

const shot = params.get('shot');
if (shot) applyShot(game, shot);

// Exposed for local play-testing in devtools; not used by the game itself.
window.__lanternmere = game;

function setStatus(text) {
  if (statusEl.textContent !== text) statusEl.textContent = text;
}

function playEvent(event) {
  if (!event) return;
  if (event === 'caught') {
    sound.caught(game.lastCatch?.species.rarity ?? 0);
    sound.coin();
    if (!goalToastShown && game.earnedToday >= DAY_GOAL_COINS) {
      goalToastShown = true;
      toast(game, `Day goal reached — ${DAY_GOAL_COINS} coins!`, '#8df0ae');
    } else if (game.lastCatch?.trophy) {
      toast(game, 'A trophy for the logbook!', '#ffd166');
    }
    setStatus(`Caught ${game.lastCatch?.species.name}, catch number ${game.catches.length}.`);
  } else if (event === 'bite') {
    sound.bite();
    setStatus('A fish is biting! Click or press space to hook it.');
  } else if (event === 'hook') {
    sound.hook();
    setStatus('Hooked! Hold to reel, keep tension in the green.');
  } else if (sound[event]) {
    sound[event]();
  }
}

function openPanel(mode) {
  if (['aim', 'caught', 'dayend'].includes(game.mode)) game.returnMode = game.mode;
  game.mode = mode;
  sound.click();
}

function doAction(id) {
  sound.unlock();
  if (id.startsWith('buy:')) {
    const result = buyUpgrade(game, id.slice(4));
    playEvent(result);
    if (result === 'buy') toast(game, 'Upgrade fitted. The lake approves.', '#8df0ae');
    else toast(game, 'Not enough coins yet.', '#ff8a7a');
    return;
  }
  switch (id) {
    case 'start':
      game.mode = 'aim';
      say(game, 'Aim over the water, hold to charge, release to cast.');
      sound.click();
      setStatus('Fishing. Aim with the mouse, hold and release to cast.');
      break;
    case 'continue':
      game.mode = 'aim';
      game.hooked = null;
      sound.click();
      break;
    case 'log': openPanel('log'); break;
    case 'shop': openPanel('shop'); break;
    case 'help': openPanel('help'); break;
    case 'pause':
      game.returnMode = game.mode;
      game.mode = 'pause';
      sound.click();
      break;
    case 'resume':
      game.mode = game.returnMode === 'pause' ? 'aim' : game.returnMode;
      sound.click();
      break;
    case 'back':
      game.mode = game.returnMode || 'aim';
      if (game.mode === 'caught' && !game.lastCatch) game.mode = 'aim';
      sound.click();
      break;
    case 'restart': {
      const fresh = createGame(seed);
      Object.assign(game, fresh);
      game.mode = 'aim';
      goalToastShown = false;
      say(game, 'A fresh dusk. The lanterns are lit.');
      break;
    }
    case 'nextday':
      nextDay(game);
      goalToastShown = false;
      sound.click();
      break;
    default: break;
  }
}

function pressStart() {
  sound.unlock();
  if (game.mode === 'aim') beginCharge(game);
  else if (game.mode === 'bite') playEvent(hookFish(game));
  else if (game.mode === 'title') doAction('start');
}

function pressEnd() {
  if (game.mode === 'aim' && game.charging) playEvent(releaseCast(game));
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * canvas.width,
    y: (event.clientY - rect.top) / rect.height * canvas.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const pos = canvasPos(event);
  ui.mouse = pos;
  if (game.mode === 'aim' || game.mode === 'title') {
    game.aim.x = clamp(pos.x, 420, 1220);
    game.aim.y = clamp(pos.y, 365, 672);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const pos = canvasPos(event);
  ui.mouse = pos;
  ui.mouseDown = true;
  canvas.setPointerCapture?.(event.pointerId);
  const button = buttonsFor(game).find((b) =>
    pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (button) {
    if (!button.disabled) doAction(button.id);
    else { sound.unlock(); sound.denied(); }
    return;
  }
  pressStart();
});

canvas.addEventListener('pointerup', () => {
  ui.mouseDown = false;
  pressEnd();
});
canvas.addEventListener('pointercancel', () => { ui.mouseDown = false; pressEnd(); });
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const AIM_KEYS = {
  ArrowLeft: [-26, 0], ArrowRight: [26, 0], ArrowUp: [0, -20], ArrowDown: [0, 20],
  a: [-26, 0], d: [26, 0], w: [0, -20], s: [0, 20],
};

window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === ' ' || key.startsWith('Arrow')) event.preventDefault();
  if (event.repeat) return;
  sound.unlock();
  if (AIM_KEYS[key] && (game.mode === 'aim' || game.mode === 'title')) {
    game.aim.x = clamp(game.aim.x + AIM_KEYS[key][0], 420, 1220);
    game.aim.y = clamp(game.aim.y + AIM_KEYS[key][1], 365, 672);
    return;
  }
  if (key === ' ') {
    ui.spaceDown = true;
    // Space also confirms the obvious button on panel screens.
    if (game.mode === 'caught') doAction('continue');
    else if (game.mode === 'dayend') doAction('nextday');
    else if (game.mode === 'pause') doAction('resume');
    else pressStart();
    return;
  }
  const lower = key.toLowerCase();
  // Number keys buy the four shop upgrades left-to-right without the mouse.
  if (game.mode === 'shop' && ['1', '2', '3', '4'].includes(key)) {
    doAction(`buy:${['rod', 'bait', 'line', 'lantern'][Number(key) - 1]}`);
  } else if (lower === 'l' && game.mode === 'log') doAction('back');
  else if (lower === 'b' && game.mode === 'shop') doAction('back');
  else if (lower === 'l' && ['aim', 'caught', 'dayend'].includes(game.mode)) doAction('log');
  else if (lower === 'b' && ['aim', 'caught'].includes(game.mode)) doAction('shop');
  else if (lower === 'h' || key === '?') {
    if (game.mode !== 'help') doAction('help');
  } else if (lower === 'p' || key === 'Escape') {
    if (game.mode === 'pause') doAction('resume');
    else if (['log', 'shop', 'help'].includes(game.mode)) doAction('back');
    else if (['aim', 'waiting', 'casting'].includes(game.mode)) doAction('pause');
  } else if (lower === 'm') {
    const muted = sound.toggleMute();
    toast(game, muted ? 'Sound off' : 'Sound on');
  } else if (key === 'Enter') {
    // Enter confirms the primary button wherever one is on screen.
    if (game.mode === 'title') doAction('start');
    else if (game.mode === 'caught') doAction('continue');
    else if (game.mode === 'dayend') doAction('nextday');
    else if (game.mode === 'pause') doAction('resume');
    else if (['log', 'shop', 'help'].includes(game.mode)) doAction('back');
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    ui.spaceDown = false;
    pressEnd();
  }
});

function update(dt) {
  updateAmbient(game, dt);
  if (game.shot) {
    // Staged screenshot: scenery lives, state holds — but a fighting fish
    // should keep throwing spray so the cover never looks frozen dry.
    if (game.mode === 'fight' && game.fight && Math.random() < dt * 5) {
      splash(game, game.fight.fishX + (Math.random() - 0.5) * 90,
        game.fight.fishY + 52, 9, 0.7);
    }
    return;
  }

  const playing = ['aim', 'casting', 'waiting', 'bite', 'fight'].includes(game.mode);
  if (playing) {
    game.dayLeft -= dt;
    if (game.dayLeft <= 0) {
      game.dayLeft = 0;
      game.mode = 'dayend';
      game.charging = false;
      sound.caught(1);
      setStatus('The day is over.');
      return;
    }
  }

  if (game.mode === 'aim' && game.charging) {
    // Power ping-pongs so timing the release is the skill.
    game.power += game.powerDir * dt * 0.85;
    if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  } else if (game.mode === 'casting') {
    playEvent(updateCasting(game, dt));
    if (game.mode === 'waiting') setStatus('Bobber down. Waiting for a bite.');
  } else if (game.mode === 'waiting') {
    playEvent(updateWaiting(game, dt));
  } else if (game.mode === 'bite') {
    game.biteWindow -= dt;
    if (game.biteWindow <= 0) playEvent(missBite(game));
  } else if (game.mode === 'fight') {
    const holding = ui.mouseDown || ui.spaceDown;
    const before = game.mode;
    const event = updateFight(game, dt, holding);
    if (event === 'reel') sound.reelTick();
    else if (event) playEvent(event);
    if (before === 'fight' && game.mode === 'fight' &&
        game.fight.tension > 88 && Math.random() < dt * 3) sound.strain();
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw(ctx, game, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
