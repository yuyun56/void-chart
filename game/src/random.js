// Seeded randomness — the same seed always charts the same Reach.
// mulberry32: small, fast, deterministic.
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element from an array with a seeded rng.
function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Inclusive integer in [min, max] with a seeded rng.
function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Float in [min, max) with a seeded rng.
function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Read the seed from the page URL (?seed=12), default 1.
function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 1;
}

// Read the demo shot from the page URL (?shot=start|play|end).
function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return shot === 'start' || shot === 'play' || shot === 'end' ? shot : null;
}
