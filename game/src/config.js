// Saltwind Haven — every tuning number and colour in one place.
// The camera shows a 1280x720 window onto a 2560x1600 island; no rule
// below depends on the screen size, so the game plays the same anywhere.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 72 s of daylight, 48 s of night. Survive 7 dawns to win. */
export const DAY_LENGTH = 120;
export const DAYLIGHT = 72;
export const DAYS_TO_WIN = 7;

export const PLAYER = {
  radius: 16,
  speed: 215,
  gatherRange: 78,
  attackRange: 96,
  attackCooldown: 0.45,
};

export const NEEDS = {
  max: 100,
  hungerDrain: 0.42,
  warmthNightDrain: 1.15,
  warmthRainDrain: 0.7,
  warmthFireGain: 7,
  warmthTorchGain: 2.5,
  starveDamage: 2.2,
  freezeDamage: 2.2,
  regen: 0.5,
};

/** What each resource node yields, and how many nodes the island holds. */
export const NODE = {
  tree: { count: 26, yield: 3, give: 'wood', respawn: 0 },
  rock: { count: 16, yield: 3, give: 'stone', respawn: 0 },
  bush: { count: 12, yield: 4, give: 'berry', respawn: 'dawn' },
  herb: { count: 10, yield: 2, give: 'herb', respawn: 'dawn' },
  fishSpot: { count: 3, yield: 1, give: 'fish', respawn: 20 },
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, key: '1', label: 'Campfire', hint: 'keeps wolves back, warms you' },
  torch: { wood: 2, herb: 1, key: '2', label: 'Torch', hint: 'light to carry into the dark' },
  spear: { wood: 3, stone: 2, key: '3', label: 'Spear', hint: '3 hits fells a wolf' },
  shelter: { wood: 10, stone: 6, key: '4', label: 'Shelter', hint: 'restores health at dawn' },
  bandage: { herb: 2, key: '5', label: 'Bandage', hint: '+30 health, use at once' },
};

export const WOLF = {
  radius: 15,
  speed: 178,
  hp: 3,
  bite: 9,
  biteCooldown: 1.0,
  /** Wolves will not cross this distance from a lit campfire. */
  fireWard: 195,
  /** Night spawns: 1 + floor(day / 2), capped at 5. */
  spawnAtNight(day) {
    return Math.min(5, 1 + Math.floor(day / 2));
  },
};

export const SCORE = { gather: 10, craft: 15, wolf: 25, dawn: 100, win: 500 };

export const PALETTE = {
  waterDeep: '#14425e',
  water: '#1d6a8a',
  sand: '#d9c08a',
  grass: '#5d8a4a',
  grassDark: '#4c7a3e',
  meadow: '#79a75c',
  pine: '#2e5d33',
  pineSnow: '#3a6b40',
  trunk: '#6b4a2f',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#c94f6d',
  herb: '#9b7ede',
  player: '#e8b34b',
  playerDark: '#8a5a2b',
  wolf: '#828a93',
  wolfEye: '#ffb347',
  fire: '#ff9d2e',
  fireCore: '#ffd23e',
  panel: 'rgba(12, 20, 16, 0.78)',
  panelEdge: 'rgba(232, 220, 180, 0.35)',
  text: '#f2ead2',
  muted: '#b9ac8d',
  danger: '#e5534b',
  good: '#7dc383',
  night: 'rgba(8, 14, 42, 0.62)',
  dusk: 'rgba(120, 60, 30, 0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score kept in this browser only. */
export const BEST_KEY = 'saltwind-haven.best';
