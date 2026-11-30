// Saltwind Haven: entry point. Owns the canvas, the game loop and the
// wiring between input, world, rendering and sound. With ?shot=day|craft
// |night|dawn in the URL it stages one deterministic screenshot frame
// instead of starting the interactive game.

import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { drawFrame } from './render.js';
import { createSounds } from './audio.js';
import { createWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, bestScore, saveBest, startRun, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const seed = Number(params.get('seed') ?? 1);
const sounds = createSounds();
const input = createInput(canvas);
input.attach();

let world = createWorld(seed);
let t = 0;
let paused = false;
let lastInv = 0;
let lastWolves = 0;
let lastDay = 1;
let lastHealth = 100;

function invTotal(w) {
  return w.inv.wood + w.inv.stone + w.inv.berry + w.inv.herb + w.inv.fish + w.inv.meat;
}

if (shotKind) {
  // Screenshot mode: stage the scene, draw one frame, and stop.
  try {
    stageShot(shotKind, world);
    t = 600;
    drawFrame(ctx, world, t);
    document.title = `Saltwind Haven — ${shotKind}`;
    window.__shotReady = true;
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
    throw err;
  }
} else {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter') {
      sounds.unlock();
      advance();
    }
  });
  canvas.addEventListener('pointerdown', () => {
    sounds.unlock();
    advance();
  });
  requestAnimationFrame(loop);
}

/** Enter / click starts the run, or starts a fresh one after it ends. */
function advance() {
  if (world.screen === SCREEN_TITLE) {
    world = createWorld((Date.now() % 90000) + 7);
    startRun(world);
    lastInv = 0;
    lastWolves = 0;
    lastDay = 1;
    lastHealth = 100;
    sounds.dawn();
  } else if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
    world = createWorld((Date.now() % 90000) + 7);
    startRun(world);
    lastInv = 0;
    lastWolves = 0;
    lastDay = 1;
    lastHealth = 100;
    sounds.dawn();
  }
}

let acc = 0;
let last = performance.now();

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  t += dt;

  if (input.pausePressed() && world.screen === SCREEN_PLAY) paused = !paused;

  if (world.screen === SCREEN_PLAY && !paused) {
    const move = input.move();
    const stepInput = {
      mx: move.x,
      my: move.y,
      gather: input.gatherPressed(),
      attack: input.attackPressed(),
      craft: input.craftPressed(),
      eat: input.eatPressed(),
    };
    if (input.clickPressed()) {
      // A click gathers what is near, or strikes when a wolf is near.
      stepInput.gather = true;
      stepInput.attack = true;
    }
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const beforeHealth = world.player.health;
      const beforeWolves = world.wolves.length;
      stepWorld(world, stepInput, STEP);
      stepInput.gather = false;
      stepInput.attack = false;
      stepInput.craft = null;
      stepInput.eat = false;
      const afterInv = invTotal(world);
      if (afterInv > lastInv) sounds.pickup();
      if (world.wolves.length > beforeWolves) sounds.howl();
      if (world.player.health < beforeHealth - 4) sounds.hurt();
      if (world.day > lastDay) sounds.dawn();
      lastInv = afterInv;
      lastWolves = world.wolves.length;
      lastDay = world.day;
      lastHealth = world.player.health;
      if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
        saveBest(world.score);
        if (world.screen === SCREEN_WIN) sounds.win();
      }
    }
  }

  drawFrame(ctx, world, t);
  if (paused && world.screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(8, 14, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f2ead2';
    ctx.font = '700 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused — press P to carry on', VIEW.width / 2, VIEW.height / 2);
  }
  const best = bestScore();
  status.textContent = world.screen === SCREEN_PLAY
    ? `Day ${world.day} of 7. Score ${world.score}. Best ${best}.`
    : world.screen === SCREEN_TITLE
      ? 'Saltwind Haven. Press Enter to wash ashore.'
      : `Score ${world.score}. Best ${best}. Press Enter to play again.`;
}
