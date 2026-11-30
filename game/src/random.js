// A small seeded RNG (mulberry32) so the island, the weather and every
// staged screenshot are the same for the same seed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from `rnd`. */
export function int(rnd, min, max) {
  return min + Math.floor(rnd() * (max - min + 1));
}

/** Pick one element of `list` from `rnd`. */
export function pick(rnd, list) {
  return list[Math.floor(rnd() * list.length)];
}

/** Clamp `v` into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
