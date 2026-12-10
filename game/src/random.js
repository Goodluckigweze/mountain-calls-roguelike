// random.js — deterministic seeded RNG (mulberry32). One seed, one pass:
// the quest, the gear spots, the clue and every dice roll repeat exactly.

export function createRandom(seed) {
  let a = (seed | 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [lo, hi], inclusive. */
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(p) { return next() < p; },
  };
}

/** The seed's one quest: relic, curse or beast, fixed by the seed alone. */
export function questForSeed(seed) {
  return ['beast', 'relic', 'curse'][Math.abs(seed | 0) % 3];
}
