// Seeded randomness for STARFALL SURVEY: the star system, the belt and the
// screenshot scenes all come from one seed, so the same seed is the same sky.
// Mulberry32: small, fast, and deterministic across engines.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [min, max] from a random function.
export function randomInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

// Pick one element of an array.
export function randomPick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

// A stable hash of a short string, for per-planet seeds that do not depend on order.
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
