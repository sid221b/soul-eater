import { CELLS, SIZE } from "../model";
import { linear, Sculpt } from "./sculpt";
import type { Vec3 } from "./math";
import type { Mood } from "./renderer";

export const HALF = SIZE / 2;
export const WALL_HEIGHT = 0.46;
/** Corner torches, with the point their flame burns at. */
export const TORCHES: Vec3[] = [[-4.78, 0.86, -4.78], [4.78, 0.86, -4.78], [-4.78, 0.86, 4.78], [4.78, 0.86, 4.78]];

/** Center of a tile. Rows run toward the camera. */
export function tileAt(pos: number): [number, number] {
  return [pos % SIZE - (SIZE - 1) / 2, Math.floor(pos / SIZE) - (SIZE - 1) / 2];
}

interface Theme {
  floor: string[];
  wall: string[];
  rock: string;
  moss: string;
  flame: Vec3;
  mood: Mood;
}

const theme = (floor: string[], wall: string[], rock: string, moss: string, flame: string, sun: Vec3, sky: Vec3, ground: Vec3): Theme =>
  ({ floor, wall, rock, moss, flame: linear(flame), mood: { sun, sky, ground } });

/** Each floor is cut from different stone, so going deeper looks like going somewhere. */
export const THEMES: Theme[] = [
  theme(["#69746d", "#727d74", "#606b65", "#777f73"], ["#b3ad99", "#a59f8d", "#bfb8a3"], "#6b6d64", "#5f8a35", "#ff9a3d", [0.86, 0.8, 0.68], [0.17, 0.2, 0.25], [0.07, 0.065, 0.06]),
  theme(["#56697c", "#5f7386", "#4e6072", "#667684"], ["#96a7b8", "#8798aa", "#a4b3c1"], "#53606e", "#3f8f86", "#ffa548", [0.74, 0.79, 0.88], [0.16, 0.21, 0.3], [0.05, 0.06, 0.08]),
  theme(["#7d6d56", "#87765d", "#73644f", "#8b7b64"], ["#bfa780", "#b09872", "#cbb48e"], "#74624c", "#7f8a3e", "#ff9433", [0.88, 0.76, 0.58], [0.19, 0.18, 0.2], [0.08, 0.06, 0.045]),
  theme(["#62577a", "#6b6083", "#594f70", "#706683"], ["#9f91bb", "#9183ad", "#ad9fc7"], "#5d5470", "#8a55b8", "#ff9d6b", [0.76, 0.7, 0.88], [0.19, 0.17, 0.3], [0.06, 0.05, 0.08]),
  theme(["#544a4a", "#5d5251", "#4b4242", "#625756"], ["#98776b", "#896a60", "#a58478"], "#59423e", "#77725c", "#ff9040", [0.84, 0.68, 0.58], [0.18, 0.14, 0.17], [0.1, 0.04, 0.03]),
];

/** Repeatable noise between 0 and 1. */
function noise(seed: number) {
  let n = seed;
  return () => {
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0;
    const t = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((t ^ (t >>> 15)) >>> 0) / 2 ** 32;
  };
}

/** Everything that never moves on a floor: slabs, walls, rim, rock and torch stands. */
export function sculptTerrain(walls: boolean[], player: number, floor: number, seed: number): number[] {
  const { floor: slabs, wall: bricks, rock, moss } = THEMES[floor - 1]!;
  const next = noise(seed ^ Math.imul(floor, 7919));
  const pick = (list: string[]) => list[Math.floor(next() * list.length)]!;
  const s = new Sculpt();
  const [homeX, homeZ] = tileAt(player);
  // The floor rises in a ripple that starts at the player's feet.
  const delay = (x: number, z: number) => 0.05 + Math.hypot(x - homeX, z - homeZ) * 0.05;
  const solid = (x: number, z: number) => {
    const column = Math.round(x + (SIZE - 1) / 2);
    const row = Math.round(z + (SIZE - 1) / 2);
    return column < 0 || row < 0 || column >= SIZE || row >= SIZE || walls[row * SIZE + column]!;
  };

  for (let pos = 0; pos < CELLS; pos++) {
    const [x, z] = tileAt(pos);
    const wait = delay(x, z);
    if (!walls[pos]) {
      // Alternating tones keep the grid easy to count. Stone also gets darker where it meets a wall.
      const checker = (x + z) % 2 ? 0.86 : 1.06;
      s.shade(([px, , pz]) => {
        const near = (dx: number, dz: number) => solid(x + dx, z + dz) ? Math.max(0, 1 - (0.5 - (px - x) * dx - (pz - z) * dz) * 2.2) : 0;
        return checker - checker * 0.38 * Math.min(1, Math.max(near(1, 0), near(-1, 0), near(0, 1), near(0, -1)));
      });
      const slab = (dx: number, dz: number, w: number, d: number) => {
        const sink = next() * 0.022;
        s.paint(pick(slabs), { gloss: 0.18, delay: wait }).at(x + dx, -0.1 - sink, z + dz).block(w - 0.035, 0.2, d - 0.035, 0.026);
      };
      const cut = next();
      if (cut < 0.82) slab(0, 0, 1, 1);
      else if (cut < 0.88) [-0.25, 0.25].forEach(dx => slab(dx, 0, 0.5, 1));
      else if (cut < 0.94) [-0.25, 0.25].forEach(dz => slab(0, dz, 1, 0.5));
      else {
        slab(-0.2, 0, 0.6, 1);
        [-0.25, 0.25].forEach(dz => slab(0.3, dz, 0.4, 0.5));
      }
      s.shade(null);
      if (next() < 0.13) {
        for (let i = 0; i < 3; i++) {
          s.paint(pick(bricks), { delay: wait }).at(x + (next() - 0.5) * 0.8, 0.01, z + (next() - 0.5) * 0.8, next(), next() * 3).block(0.07, 0.05, 0.06, 0.02);
        }
      }
      if (next() < 0.16) {
        const [gx, gz] = [x + (next() < 0.5 ? -0.36 : 0.36), z - 0.36];
        for (let i = 0; i < 4; i++) {
          s.paint(moss, { delay: wait }).at(gx + (next() - 0.5) * 0.16, -0.01, gz + (next() - 0.5) * 0.12, (next() - 0.5) * 0.7, 0, (next() - 0.5) * 0.7).rod(0.026, 0.004, 0.13 + next() * 0.08, 5);
        }
      }
      continue;
    }

    const stone = (dx: number, y: number, dz: number, w: number, h: number, d: number) =>
      s.paint(pick(bricks), { gloss: 0.12, delay: wait }).at(x + dx, y, z + dz).block(w - 0.018, h - 0.012, d - 0.018, 0.035);
    s.shade(([, y]) => 0.62 + 0.38 * Math.min(1, Math.max(0, y) / 0.3));
    s.paint(rock, { delay: wait }).at(x, 0.07, z).block(0.96, 0.54, 0.96, 0.02);
    const seam = 0.35 + next() * 0.3;
    for (const dz of [-0.25, 0.25]) {
      stone(seam / 2 - 0.5, 0.09, dz, seam, 0.22, 0.5);
      stone(seam / 2, 0.09, dz, 1 - seam, 0.22, 0.5);
    }
    const cap = () => WALL_HEIGHT - 0.24 + (next() - 0.4) * 0.05;
    const across = next() < 0.5;
    for (const side of [-0.25, 0.25]) {
      const height = 0.27;
      if (across) stone(0, cap() + 0.12, side, 1, height, 0.5);
      else stone(side, cap() + 0.12, 0, 0.5, height, 1);
    }
    s.shade(null);
    if (next() < 0.32) {
      const [mx, mz] = [x + (next() < 0.5 ? -0.28 : 0.28), z + (next() < 0.5 ? -0.28 : 0.28)];
      for (let i = 0; i < 6; i++) {
        const size = 0.05 + next() * 0.08;
        s.paint(moss, { delay: wait }).at(mx + (next() - 0.5) * 0.36, WALL_HEIGHT + 0.005, mz + (next() - 0.5) * 0.36).ball(size, 0.45, 8);
      }
    }
  }

  // The rim, then courses of rock that taper away underneath, like a piece cut out of a real dungeon.
  const edge = HALF + 0.27;
  const course = (y: number, height: number, reach: number, depth: number, colors: string[], dark: number) => {
    s.shade(() => dark);
    for (let side = 0; side < 4; side++) {
      let from = -reach - depth / 2;
      while (from < reach - depth / 2 - 0.01) {
        const width = Math.min(0.75 + next() * 0.6, reach - depth / 2 - from);
        const length = reach - depth / 2 - from - width < 0.4 ? reach - depth / 2 - from : width;
        const [along, out] = [from + length / 2, reach + (next() - 0.5) * 0.05];
        const [bx, bz] = [[along, out], [out, -along], [-along, -out], [-out, along]][side] as [number, number];
        const wide = side % 2 === 0;
        s.paint(pick(colors), { gloss: 0.12 }).at(bx, y, bz)
          .block(wide ? length - 0.02 : depth, height - 0.015, wide ? depth : length - 0.02, 0.045);
        from += length;
      }
    }
    s.shade(null);
  };
  s.paint("#23282a").at(0, -0.55, 0).block(9.1, 0.86, 9.1, 0.02);
  course(0.02, 0.36, edge, 0.5, bricks, 0.92);
  course(-0.35, 0.38, edge + 0.02, 0.5, [rock], 1.5);
  course(-0.72, 0.36, edge - 0.06, 0.5, [rock], 1.2);
  course(-1.06, 0.32, edge - 0.22, 0.5, [rock], 0.9);

  for (const [x, , z] of TORCHES) {
    s.paint(bricks[2]!).at(x, 0.28, z).block(0.56, 0.2, 0.56, 0.05)
      .paint("#4a4038", { gloss: 0.5 }).at(x, 0.36, z).rod(0.055, 0.04, 0.32)
      .lathe([[0.03, 0.3], [0.1, 0.33], [0.15, 0.43], [0.11, 0.43], [0, 0.38]], 12)
      .paint("#ff9a3d", { glow: 1.2 }).at(x, 0.77, z).ball(0.085, 0.6, 10);
  }
  return s.data;
}
