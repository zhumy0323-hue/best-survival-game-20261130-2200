// Staged screenshots: ?shot=day|craft|night|dawn plays the real game
// forward with a simple autopilot and freezes on one honest frame, so the
// screenshots are renders of the game's own code, not posed pictures.
// The autopilot steers with the same inputs a player would press; a fixed
// seed makes the same shot every time.

import { DAYLIGHT, PLAYER, STEP } from './config.js';
import { dist } from './random.js';
import { SCREEN_PLAY, dayTime, isNight, startRun, stepWorld } from './world.js';
import { scriptedInput } from './input.js';

const GATHER_EVERY = 0.45;

/** The autopilot's plan: what to gather, what to craft, where to stand. */
function makePilot(plan) {
  return {
    plan,
    gatherIn: 0,
    craftedCampfire: false,
    craftedTorch: false,
    craftedSpear: false,
    craftedShelter: false,
    stoodByFire: false,
  };
}

function nearestKind(world, kinds) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const node of world.nodes) {
    if (!kinds.includes(node.kind) || node.amount <= 0) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) { best = node; bestD = d; }
  }
  return best;
}

function anchorInput(world, pilot) {
  const p = world.player;
  const input = scriptedInput(0, 0);
  // Stand by the shelter (dawn shot) or the fire: by the shelter, stop on
  // the land side of it, not in the pond behind it.
  let anchor = null;
  let standOff = 80;
  if (pilot.plan.standBy === 'shelter' && world.shelter) {
    const pond = world.pond;
    const away = Math.atan2(world.shelter.y - pond.y, world.shelter.x - pond.x);
    anchor = { x: world.shelter.x + Math.cos(away) * 110, y: world.shelter.y + Math.sin(away) * 110 };
    standOff = 30;
  } else if (world.campfires.length > 0) {
    anchor = world.campfires[0];
  }
  if (anchor) {
    const d = dist(p.x, p.y, anchor.x, anchor.y);
    if (d > standOff) {
      input.mx = (anchor.x - p.x) / d;
      input.my = (anchor.y - p.y) / d;
    }
  }
  return input;
}

function pilotInput(world, pilot, dt) {
  const p = world.player;
  const inv = world.inv;
  pilot.gatherIn -= dt;
  const input = scriptedInput(0, 0);

  // Final approach: hold position by the anchor, no more errands — eating
  // or re-gathering now would walk the player out of the frame.
  if (pilot.final) return anchorInput(world, pilot);

  // Eat only when truly hungry: snacking mid-staging would send the pilot
  // back out gathering and spoil the final frame's position.
  if (p.hunger < 25 && (inv.fish > 0 || inv.meat > 0 || inv.berry > 0)) input.eat = true;

  // Craft in the plan's order, as soon as the materials are there.
  const craftOrder = pilot.plan.crafts;
  for (const name of craftOrder) {
    if (name === 'campfire' && !pilot.craftedCampfire && inv.wood >= 5 && inv.stone >= 3) {
      input.craft = 'campfire';
      pilot.craftedCampfire = true;
      return input;
    }
    if (name === 'spear' && !pilot.craftedSpear && inv.wood >= 3 && inv.stone >= 2) {
      input.craft = 'spear';
      pilot.craftedSpear = true;
      return input;
    }
    if (name === 'torch' && !pilot.craftedTorch && inv.wood >= 2 && inv.herb >= 1) {
      input.craft = 'torch';
      pilot.craftedTorch = true;
      return input;
    }
    if (name === 'shelter' && !pilot.craftedShelter && inv.wood >= 10 && inv.stone >= 6) {
      input.craft = 'shelter';
      pilot.craftedShelter = true;
      return input;
    }
  }

  // At night, stand by the fire and strike what comes close.
  if (isNight(world) && world.campfires.length > 0) {
    const fire = world.campfires[0];
    const d = dist(p.x, p.y, fire.x, fire.y);
    if (d > 70) {
      input.mx = (fire.x - p.x) / d;
      input.my = (fire.y - p.y) / d;
      return input;
    }
    if (world.wolves.length > 0) {
      const wolf = world.wolves[0];
      const wd = dist(p.x, p.y, wolf.x, wolf.y);
      if (wd < PLAYER.attackRange) input.attack = true;
    }
    return input;
  }

  // By day: gather what the plan still needs.
  let want = null;
  if (inv.wood < pilot.plan.wood) want = nearestKind(world, ['tree']);
  else if (inv.stone < pilot.plan.stone) want = nearestKind(world, ['rock']);
  else if (inv.berry < pilot.plan.berry) want = nearestKind(world, ['bush']);
  else if (inv.herb < pilot.plan.herb) want = nearestKind(world, ['herb']);
  else if (inv.fish < pilot.plan.fish) want = nearestKind(world, ['fishSpot']);
  if (!want) return anchorInput(world, pilot);
  const d = dist(p.x, p.y, want.x, want.y);
  if (d <= PLAYER.gatherRange - 6) {
    if (pilot.gatherIn <= 0) {
      input.gather = true;
      pilot.gatherIn = GATHER_EVERY;
    }
    return input;
  }
  input.mx = (want.x - p.x) / d;
  input.my = (want.y - p.y) / d;
  return input;
}

function runFor(world, pilot, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SCREEN_PLAY) break;
    stepWorld(world, pilotInput(world, pilot, STEP), STEP);
  }
}

function runUntil(world, pilot, stopWhen, maxSeconds) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen !== SCREEN_PLAY) break;
    stepWorld(world, pilotInput(world, pilot, STEP), STEP);
    if (stopWhen(world)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: day (morning, gathering), craft (midday, campfire built),
 * night (first night, wolves at the firelight), dawn (day 3, shelter up).
 */
export function stageShot(name, world) {
  startRun(world);
  if (name === 'craft') {
    const pilot = makePilot({ wood: 5, stone: 3, berry: 0, herb: 0, fish: 0, crafts: ['campfire'] });
    runUntil(world, pilot, (w) => w.campfires.length > 0, 90);
    runFor(world, pilot, 4);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    const pilot = makePilot({ wood: 8, stone: 5, berry: 4, herb: 1, fish: 0, crafts: ['campfire', 'torch', 'spear'] });
    // Night 2 brings two wolves: a better threat than night 1's single wolf.
    runUntil(world, pilot, (w) => w.day >= 2 && isNight(w) && w.wolves.length >= 2, 320);
    runFor(world, pilot, 2);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dawn') {
    const pilot = makePilot({ wood: 16, stone: 9, berry: 6, herb: 2, fish: 1, crafts: ['campfire', 'spear', 'shelter'], standBy: 'shelter' });
    runUntil(world, pilot, (w) => w.day >= 3 && dayTime(w) < 6, 400);
    pilot.final = true;
    runFor(world, pilot, 6);
    return { screen: SCREEN_PLAY };
  }
  // day: a bright morning, wood in hand, a tree coming down.
  const pilot = makePilot({ wood: 5, stone: 0, berry: 2, herb: 0, fish: 0, crafts: [] });
  runFor(world, pilot, 34);
  // One last gather right before the shutter, so the "+1 wood" pickup
  // text is fresh in the cover shot.
  const before = world.gathered;
  const finisher = makePilot({ wood: 99, stone: 0, berry: 0, herb: 0, fish: 0, crafts: [] });
  runUntil(world, finisher, (w) => w.gathered > before, 6);
  return { screen: SCREEN_PLAY };
}
