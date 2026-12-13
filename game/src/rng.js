// rng.js — deterministic seeded random number generation (mulberry32).
// Every battle runs from an explicit seed so screenshots, selftests and
// replays are reproducible; the live game seeds from the clock once.

export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    chance(percent) {
      return this.next() * 100 < percent;
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    get state() {
      return state;
    },
  };
}

export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
