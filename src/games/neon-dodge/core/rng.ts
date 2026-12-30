/** Seeded generator (mulberry32). State lives on the owner so runs can be replayed. */
export function random(owner: { rng: number }): number {
  owner.rng = (owner.rng + 0x6d2b79f5) | 0;
  let t = owner.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomRange(owner: { rng: number }, min: number, max: number): number {
  return min + random(owner) * (max - min);
}
