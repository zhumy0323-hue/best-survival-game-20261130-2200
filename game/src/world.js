// Saltwind Haven — the island and its rules. `createWorld` builds a fresh
// island from a seed; `stepWorld` advances it one fixed step from the
// player's input. Nothing here draws or listens: rendering and input live
// in their own files, so this file can run headless for screenshots.

import {
  CRAFT,
  DAY_LENGTH,
  DAYLIGHT,
  DAYS_TO_WIN,
  NEEDS,
  NODE,
  PLAYER,
  SCORE,
  WOLF,
  WORLD,
} from './config.js';
import { clamp, dist, int, mulberry32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** One resource node on the island. */
function makeNode(kind, x, y, rnd) {
  const def = NODE[kind];
  return {
    kind,
    x,
    y,
    amount: def.yield,
    max: def.yield,
    // Berry bushes and herbs grow back at dawn; fish spots restock over time.
    regrowIn: 0,
    sway: rnd() * Math.PI * 2,
  };
}

function scatter(rnd, kind, count, avoid) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < count * 60) {
    guard += 1;
    const x = 170 + rnd() * (WORLD.width - 340);
    const y = 170 + rnd() * (WORLD.height - 340);
    // Keep the landing beach clear and nodes out of the pond.
    if (dist(x, y, WORLD.width / 2, WORLD.height - 260) < 260) continue;
    if (dist(x, y, WORLD.width / 2 + 420, WORLD.height / 2 - 120) < 190) continue;
    let ok = true;
    for (const other of avoid) {
      if (dist(x, y, other.x, other.y) < 74) { ok = false; break; }
    }
    if (!ok) continue;
    nodes.push(makeNode(kind, x, y, rnd));
  }
  return nodes;
}

export function createWorld(seed) {
  const rnd = mulberry32(seed);
  const nodes = [];
  nodes.push(...scatter(rnd, 'tree', NODE.tree.count, nodes));
  nodes.push(...scatter(rnd, 'rock', NODE.rock.count, nodes));
  nodes.push(...scatter(rnd, 'bush', NODE.bush.count, nodes));
  nodes.push(...scatter(rnd, 'herb', NODE.herb.count, nodes));
  // Fish spots sit on the pond's edge.
  const pond = { x: WORLD.width / 2 + 420, y: WORLD.height / 2 - 120, rx: 220, ry: 130 };
  for (let i = 0; i < NODE.fishSpot.count; i += 1) {
    const a = (-0.5 + i * 0.5) * Math.PI;
    nodes.push(makeNode('fishSpot', pond.x + Math.cos(a) * pond.rx * 0.9, pond.y + Math.sin(a) * pond.ry * 0.9, rnd));
  }
  // Grass tufts and pebbles for texture, placed once and never simulated.
  const tufts = [];
  for (let i = 0; i < 420; i += 1) {
    tufts.push({
      x: 120 + rnd() * (WORLD.width - 240),
      y: 120 + rnd() * (WORLD.height - 240),
      r: 2 + rnd() * 4,
      shade: rnd(),
    });
  }
  return {
    seed,
    rnd,
    time: 0,
    day: 1,
    raining: false,
    rainUntil: 0,
    // The castaway washes up on the south beach at dawn.
    player: {
      x: WORLD.width / 2,
      y: WORLD.height - 260,
      vx: 0,
      vy: 0,
      facing: -Math.PI / 2,
      moving: false,
      health: 100,
      hunger: 100,
      warmth: 100,
      attackIn: 0,
      swing: 0,
      hurtFlash: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, herb: 0, fish: 0, meat: 0 },
    campfires: [],
    shelter: null,
    torchLit: false,
    hasSpear: false,
    wolves: [],
    wolvesSpawnedTonight: 0,
    floaters: [],
    score: 0,
    gathered: 0,
    crafted: 0,
    wolvesDrivenOff: 0,
    screen: SCREEN_TITLE,
    won: false,
    messages: [],
    messageT: 0,
    nodes,
    tufts,
    pond,
    objectives: [
      { id: 'wood', text: 'Gather 5 wood', done: false },
      { id: 'campfire', text: 'Craft a campfire (1)', done: false },
      { id: 'spear', text: 'Craft a spear (3)', done: false },
      { id: 'shelter', text: 'Build a shelter (4)', done: false },
      { id: 'night1', text: 'Survive the first night', done: false },
      { id: 'week', text: 'Survive 7 days', done: false },
    ],
  };
}

/** Seconds into the current day, 0 at dawn. */
export function dayTime(world) {
  return world.time % DAY_LENGTH;
}

export function isNight(world) {
  return dayTime(world) >= DAYLIGHT;
}

/** 0 at dawn, 1 at noon, back to 0 at dusk; night runs 0 again. */
export function daylight(world) {
  const t = dayTime(world);
  if (t >= DAYLIGHT) return 0;
  return Math.sin((t / DAYLIGHT) * Math.PI);
}

function say(world, text) {
  world.messages.push(text);
  if (world.messages.length > 3) world.messages.shift();
  world.messageT = 8;
}

function nearestNode(world, kinds, maxDist) {
  const p = world.player;
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    if (!kinds.includes(node.kind) || node.amount <= 0) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) { best = node; bestD = d; }
  }
  return best;
}

function nearestWolf(world, maxDist) {
  const p = world.player;
  let best = null;
  let bestD = maxDist;
  for (const wolf of world.wolves) {
    const d = dist(p.x, p.y, wolf.x, wolf.y);
    if (d < bestD) { best = wolf; bestD = d; }
  }
  return best;
}

function canAfford(world, recipe) {
  for (const [item, n] of Object.entries(recipe)) {
    if (item === 'key' || item === 'label' || item === 'hint') continue;
    if ((world.inv[item] ?? 0) < n) return false;
  }
  return true;
}

function pay(world, recipe) {
  for (const [item, n] of Object.entries(recipe)) {
    if (item === 'key' || item === 'label' || item === 'hint') continue;
    world.inv[item] -= n;
  }
}

function craft(world, name) {
  const recipe = CRAFT[name];
  if (!recipe || !canAfford(world, recipe)) return false;
  const p = world.player;
  if (name === 'campfire') {
    pay(world, recipe);
    world.campfires.push({ x: p.x + Math.cos(p.facing) * 52, y: p.y + Math.sin(p.facing) * 52, lit: true, flame: 0 });
    say(world, 'Campfire built — its light holds the wolves back.');
  } else if (name === 'torch') {
    pay(world, recipe);
    world.torchLit = true;
    say(world, 'Torch lit — carry the light with you.');
  } else if (name === 'spear') {
    pay(world, recipe);
    world.hasSpear = true;
    say(world, 'Spear crafted — Space to strike.');
  } else if (name === 'shelter') {
    pay(world, recipe);
    world.shelter = { x: p.x + 70, y: p.y + 30 };
    say(world, 'Shelter raised — you will rest better at dawn.');
  } else if (name === 'bandage') {
    pay(world, recipe);
    p.health = clamp(p.health + 30, 0, 100);
    say(world, 'Bandage on. +30 health.');
  }
  world.crafted += 1;
  world.score += SCORE.craft;
  if (name === 'campfire') world.objectives.find((o) => o.id === 'campfire').done = true;
  if (name === 'spear') world.objectives.find((o) => o.id === 'spear').done = true;
  if (name === 'shelter') world.objectives.find((o) => o.id === 'shelter').done = true;
  return true;
}

function eat(world) {
  const p = world.player;
  if (world.inv.fish > 0) {
    world.inv.fish -= 1;
    p.hunger = clamp(p.hunger + 34, 0, 100);
    say(world, 'Ate grilled fish. +34 hunger.');
    return true;
  }
  if (world.inv.meat > 0) {
    world.inv.meat -= 1;
    p.hunger = clamp(p.hunger + 26, 0, 100);
    say(world, 'Ate cooked meat. +26 hunger.');
    return true;
  }
  if (world.inv.berry > 0) {
    world.inv.berry -= 1;
    p.hunger = clamp(p.hunger + 14, 0, 100);
    say(world, 'Ate berries. +14 hunger.');
    return true;
  }
  say(world, 'Nothing to eat — gather berries or fish.');
  return false;
}

function floatText(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, t: 1.4 });
  if (world.floaters.length > 12) world.floaters.shift();
}

function gather(world) {
  const p = world.player;
  const node = nearestNode(world, ['tree', 'rock', 'bush', 'herb', 'fishSpot'], PLAYER.gatherRange);
  if (!node) return false;
  node.amount -= 1;
  const give = NODE[node.kind].give;
  world.inv[give] += 1;
  world.gathered += 1;
  world.score += SCORE.gather;
  floatText(world, node.x, node.y - 24, `+1 ${give}`, '#ffd23e');
  if (give === 'wood' && world.inv.wood >= 5) world.objectives.find((o) => o.id === 'wood').done = true;
  if (node.amount <= 0) {
    if (node.kind === 'fishSpot') node.regrowIn = NODE.fishSpot.respawn;
    say(world, node.kind === 'tree' ? 'Tree felled.' : node.kind === 'rock' ? 'Stone quarried.' : node.kind === 'bush' ? 'Bush picked clean.' : node.kind === 'herb' ? 'Herbs gathered.' : 'Fish caught!');
  }
  return true;
}

function attack(world) {
  const p = world.player;
  if (p.attackIn > 0) return false;
  p.attackIn = PLAYER.attackCooldown;
  p.swing = 0.22;
  const hasSpear = world.hasSpear;
  const wolf = nearestWolf(world, PLAYER.attackRange);
  if (!wolf) return true;
  // Bare hands only shove: a wolf takes real damage from the spear alone.
  if (hasSpear) wolf.hp -= 1;
  const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
  wolf.x += Math.cos(away) * (hasSpear ? 26 : 60);
  wolf.y += Math.sin(away) * (hasSpear ? 26 : 60);
  wolf.stagger = 0.5;
  if (wolf.hp <= 0) {
    world.wolves = world.wolves.filter((w) => w !== wolf);
    world.wolvesDrivenOff += 1;
    world.score += SCORE.wolf;
    world.inv.meat += 2;
    floatText(world, wolf.x, wolf.y - 26, '+2 meat', '#e8a33d');
    say(world, 'Wolf driven off — +2 meat.');
  }
  return true;
}

function spawnWolves(world) {
  const want = WOLF.spawnAtNight(world.day);
  const night = isNight(world);
  if (!night) { world.wolvesSpawnedTonight = 0; return; }
  if (world.wolvesSpawnedTonight >= want) return;
  const p = world.player;
  const a = world.rnd() * Math.PI * 2;
  const r = 520 + world.rnd() * 160;
  const x = clamp(p.x + Math.cos(a) * r, 90, WORLD.width - 90);
  const y = clamp(p.y + Math.sin(a) * r, 90, WORLD.height - 90);
  world.wolves.push({ x, y, hp: WOLF.hp, biteIn: 0, stagger: 0, phase: world.rnd() * Math.PI * 2 });
  world.wolvesSpawnedTonight += 1;
  if (world.wolvesSpawnedTonight === 1) say(world, 'Howls in the dark — wolves are hunting.');
}

function stepWolves(world, dt) {
  const p = world.player;
  for (const wolf of world.wolves) {
    if (wolf.stagger > 0) { wolf.stagger -= dt; continue; }
    const d = dist(wolf.x, wolf.y, p.x, p.y);
    // A lit campfire holds them at its edge: they circle, they do not cross.
    let warded = false;
    for (const fire of world.campfires) {
      if (fire.lit && dist(wolf.x, wolf.y, fire.x, fire.y) < WOLF.fireWard && d > WOLF.fireWard * 0.7) {
        warded = true;
        break;
      }
    }
    let tx = p.x;
    let ty = p.y;
    if (warded) {
      // Circle the firelight, looking for a gap.
      const fire = world.campfires[0];
      const a = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.35;
      tx = fire.x + Math.cos(a) * (WOLF.fireWard + 12);
      ty = fire.y + Math.sin(a) * (WOLF.fireWard + 12);
    }
    const a = Math.atan2(ty - wolf.y, tx - wolf.x);
    const speed = warded ? WOLF.speed * 0.55 : WOLF.speed;
    wolf.x += Math.cos(a) * speed * dt;
    wolf.y += Math.sin(a) * speed * dt;
    wolf.phase += dt * 6;
    if (wolf.biteIn > 0) wolf.biteIn -= dt;
    if (d < WOLF.radius + PLAYER.radius + 6 && wolf.biteIn <= 0) {
      wolf.biteIn = WOLF.biteCooldown;
      p.health -= WOLF.bite;
      p.hurtFlash = 0.5;
      say(world, 'A wolf bit you! Get to the firelight!');
      if (p.health <= 0) {
        p.health = 0;
        world.screen = SCREEN_OVER;
      }
    }
  }
}

/** Advance the world one fixed step. `input` is {mx, my, gather, attack, craft, eat} for this step. */
export function stepWorld(world, input, dt) {
  const p = world.player;
  if (world.screen !== SCREEN_PLAY) return;

  const prevTime = world.time;
  world.time += dt;

  // Dawn: a new day, regrowth, and the score for surviving the night.
  const prevDay = Math.floor(prevTime / DAY_LENGTH) + 1;
  const newDay = Math.floor(world.time / DAY_LENGTH) + 1;
  if (newDay !== prevDay) {
    world.day = newDay;
    world.score += SCORE.dawn;
    for (const node of world.nodes) {
      if ((node.kind === 'bush' || node.kind === 'herb') && node.amount <= 0) node.amount = node.max;
    }
    if (world.shelter) {
      p.health = clamp(p.health + 25, 0, 100);
      say(world, `Dawn of day ${newDay} — you slept in your shelter. +25 health.`);
    } else {
      say(world, `Dawn of day ${newDay} — you survived the night.`);
    }
    if (world.day > 1) world.objectives.find((o) => o.id === 'night1').done = true;
    if (world.day > DAYS_TO_WIN) {
      world.won = true;
      world.screen = SCREEN_WIN;
      world.score += SCORE.win;
      return;
    }
    // Rain rolls in on some days.
    if (world.rnd() < 0.4) {
      world.raining = true;
      world.rainUntil = world.time + 25 + world.rnd() * 30;
    }
  }
  if (world.raining && world.time > world.rainUntil) world.raining = false;

  // Movement.
  const mx = input.mx ?? 0;
  const my = input.my ?? 0;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    p.facing = Math.atan2(my, mx);
    p.moving = true;
    p.x = clamp(p.x + (mx / len) * PLAYER.speed * dt, 60, WORLD.width - 60);
    p.y = clamp(p.y + (my / len) * PLAYER.speed * dt, 60, WORLD.height - 60);
  } else {
    p.moving = false;
  }

  // Fish spots restock over time.
  for (const node of world.nodes) {
    if (node.kind === 'fishSpot' && node.amount <= 0) {
      node.regrowIn -= dt;
      if (node.regrowIn <= 0) node.amount = node.max;
    }
  }

  // Needs: hunger always falls; warmth falls at night and in rain, and
  // comes back by firelight. Empty belly or cold body costs health.
  p.hunger = clamp(p.hunger - NEEDS.hungerDrain * dt, 0, 100);
  let nearFire = false;
  for (const fire of world.campfires) {
    if (fire.lit && dist(p.x, p.y, fire.x, fire.y) < 220) nearFire = true;
  }
  if (isNight(world)) p.warmth = clamp(p.warmth - NEEDS.warmthNightDrain * dt, 0, 100);
  if (world.raining) p.warmth = clamp(p.warmth - NEEDS.warmthRainDrain * dt, 0, 100);
  if (nearFire) p.warmth = clamp(p.warmth + NEEDS.warmthFireGain * dt, 0, 100);
  else if (world.torchLit) p.warmth = clamp(p.warmth + NEEDS.warmthTorchGain * dt, 0, 100);
  if (p.hunger <= 0) p.health -= NEEDS.starveDamage * dt;
  if (p.warmth <= 0) p.health -= NEEDS.freezeDamage * dt;
  if (p.hunger > 40 && p.warmth > 40 && p.health > 0 && p.health < 100) {
    p.health = clamp(p.health + NEEDS.regen * dt, 0, 100);
  }
  if (p.health <= 0) {
    p.health = 0;
    world.screen = SCREEN_OVER;
    return;
  }

  if (p.attackIn > 0) p.attackIn -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (world.messageT > 0) world.messageT -= dt;
  // Floating pickup texts rise and fade.
  for (const f of world.floaters) {
    f.t -= dt;
    f.y -= 14 * dt;
  }
  world.floaters = world.floaters.filter((f) => f.t > 0);

  // Campfire flames flicker; wolves arrive after dark.
  for (const fire of world.campfires) fire.flame += dt;
  spawnWolves(world);
  stepWolves(world, dt);

  // The player's own actions, one per step at most.
  if (input.gather) gather(world);
  if (input.attack) attack(world);
  if (input.craft) craft(world, input.craft);
  if (input.eat) eat(world);

  if (world.day >= DAYS_TO_WIN + 1) world.objectives.find((o) => o.id === 'week').done = true;
}

/** Start a fresh run from the title screen. */
export function startRun(world) {
  const fresh = createWorld(world.seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  world.screen = SCREEN_PLAY;
  say(world, 'Day 1 — gather wood and stone before dark. Wolves hunt at night.');
}

export function bestScore() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    if (score > bestScore()) window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage may be unavailable; the score still shows on screen.
  }
}
