import { random } from "@/games/neon-dodge/core/rng";
import {
  CELLS, distances, ENEMIES, neighbors, type Enemy, type EnemyKind, type Floor, type Item,
} from "./model";

/**
 * Authored rooms. The board edge is always solid.
 *   #  wall          ?  wall in about half of the variations
 *   S  spawn         X  exit (S and X may trade places)
 *   K  key spot      T  treasure spot
 */
export const TEMPLATES = [
  { name: "Four Chambers", rows: [
    "S...#...K",
    "....?....",
    "..?.#.?..",
    "....#....",
    "#.###.#.#",
    "....#....",
    "..?.#.?..",
    ".........",
    "T...#...X",
  ] },
  { name: "Ring Hall", rows: [
    "S.......K",
    ".#.?.?.#.",
    ".........",
    ".?.###.?.",
    "...#T....",
    ".?.###.?.",
    ".........",
    ".#.?.?.#.",
    "T.......X",
  ] },
  { name: "Long Galleries", rows: [
    "S........",
    ".###.###.",
    ".?.....?.",
    "...###...",
    "T#..K..#T",
    "...###...",
    ".?.....?.",
    ".###.###.",
    "........X",
  ] },
  { name: "Switchback", rows: [
    "S....#..T",
    "####.#.?.",
    ".....#...",
    ".?.#.....",
    "...######",
    "K..#...T.",
    ".?...?...",
    "...#...#.",
    "...#...#X",
  ] },
  { name: "Catacombs", rows: [
    "S.#T#.K.#",
    "..#.#...#",
    ".........",
    "#.#?#.#.#",
    "T.......T",
    "#.#?#.#.#",
    ".........",
    "..#.#.#..",
    "K.#T#.#.X",
  ] },
  { name: "Broken Bridge", rows: [
    "S..?.....",
    ".#...###.",
    ".#.T.#K..",
    ".###.#.?.",
    "...#.#...",
    ".?...###.",
    "...#...#.",
    ".#.#.?.#.",
    ".#K....#X",
  ] },
  { name: "Cloister", rows: [
    "S...T...K",
    ".##...##.",
    ".#.....#.",
    "...?#?...",
    "....#....",
    "...?#?...",
    ".#.....#.",
    ".##...##.",
    "K...T...X",
  ] },
  { name: "The Vault", rows: [
    "S....#...",
    ".###.#.#.",
    ".#K#...#.",
    ".#.#.###.",
    ".....?..T",
    ".###.#.#.",
    "...#.#.#.",
    "T#...?.#.",
    ".#.#.#..X",
  ] },
];

/** Enemies and pickups on each floor, first to last. */
const ROSTER: { enemies: EnemyKind[]; potions: number; treasure: number }[] = [
  { enemies: ["slime", "slime"], potions: 1, treasure: 1 },
  { enemies: ["slime", "skeleton", "sentinel"], potions: 1, treasure: 2 },
  { enemies: ["slime", "skeleton", "skeleton", "sentinel"], potions: 1, treasure: 2 },
  { enemies: ["slime", "slime", "skeleton", "skeleton", "sentinel"], potions: 1, treasure: 2 },
  { enemies: ["slime", "slime", "skeleton", "skeleton", "skeleton", "sentinel"], potions: 2, treasure: 2 },
];

/** Shortest allowed walk from the spawn to each enemy. */
export const MIN_SPAWN_DISTANCE: Record<EnemyKind, number> = { slime: 4, skeleton: 6, sentinel: 3 };

/** A generator for one purpose within a run, so play never changes what comes next. */
export function stream(seed: number, salt: number) {
  return { rng: (seed ^ Math.imul(salt + 1, 0x9e3779b1)) | 0 };
}

export function shuffle<T>(list: readonly T[], rng: { rng: number }): T[] {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** Rotates and mirrors the rows into one of eight orientations. */
function orient(rows: string[], turn: number): string {
  let grid = rows.map(row => [...row]);
  for (let i = 0; i < turn % 4; i++) grid = grid[0]!.map((_, x) => grid.map(row => row[x]!).reverse());
  if (turn >= 4) grid = grid.map(row => row.reverse());
  return grid.flat().join("");
}

/**
 * Lists what is unfair or broken about a floor. An empty list means it is safe to play:
 * the spawn, key and exit connect along a route that no sentinel can reach.
 */
export function problems(floor: Floor): string[] {
  const { walls, exit, player, enemies, items } = floor;
  const found: string[] = [];
  const placed = [player, exit, ...enemies.map(e => e.pos), ...items.map(i => i.pos)];
  if (new Set(placed).size !== placed.length) found.push("overlap");
  if (placed.some(pos => walls[pos])) found.push("inside a wall");

  // The gate is solid until it is opened, so nothing may depend on walking through it.
  const open = distances(player, pos => walls[pos]! || pos === exit);
  if (walls.some((wall, pos) => !wall && pos !== exit && open[pos] === -1)) found.push("sealed area");

  const key = items.find(item => item.kind === "key");
  if (!key) return [...found, "no key"];
  const statues = new Set(enemies.filter(e => e.kind === "sentinel").map(e => e.pos));
  const guarded = new Set([...statues].flatMap(pos => [pos, ...neighbors(pos)]));
  const safe = distances(player, pos => walls[pos]! || pos === exit || guarded.has(pos));
  if (guarded.has(player) || safe[key.pos] === -1) found.push("key not safely reachable");
  if (guarded.has(exit) || !neighbors(exit).some(pos => safe[pos] !== -1)) found.push("exit not safely reachable");

  const around = distances(player, pos => walls[pos]! || pos === exit || statues.has(pos));
  if (items.some(item => around[item.pos] === -1)) found.push("item sealed behind a sentinel");

  if (enemies.some(e => open[e.pos]! < MIN_SPAWN_DISTANCE[e.kind])) found.push("enemy too close to spawn");
  if (open[key.pos]! < 5) found.push("key too close to spawn");
  if (Math.min(...neighbors(exit).map(pos => open[pos] === -1 ? Infinity : open[pos]!)) < 4) {
    found.push("exit too close to spawn");
  }
  return found;
}

function attempt(template: number, floor: number, rng: { rng: number }): Floor | null {
  const map = orient(TEMPLATES[template]!.rows, Math.floor(random(rng) * 8));
  const spots = (mark: string) => [...map].flatMap((tile, pos) => tile === mark ? [pos] : []);
  const walls = [...map].map(tile => tile === "#" || (tile === "?" && random(rng) < 0.5));
  let [player, exit] = [spots("S")[0]!, spots("X")[0]!];
  if (random(rng) < 0.5) [player, exit] = [exit, player];
  const key = shuffle(spots("K"), rng)[0]!;

  const { enemies: kinds, potions, treasure } = ROSTER[floor - 1]!;
  const used = new Set([player, exit, key]);
  const items: Item[] = [{ kind: "key", pos: key }];
  const enemies: Enemy[] = [];
  const free = () => shuffle([...Array(CELLS).keys()].filter(pos => !walls[pos] && !used.has(pos)), rng);
  const result: Floor = { template, walls, exit, player, enemies, items };
  const put = (kind: Item["kind"], pos: number | undefined) => {
    if (pos === undefined) return false;
    used.add(pos);
    items.push({ kind, pos });
    return true;
  };

  const nooks = shuffle(spots("T"), rng);
  for (let i = 0; i < treasure; i++) if (!put("treasure", nooks[i] ?? free()[0])) return null;
  const walk = distances(player, pos => walls[pos]!);
  for (let i = 0; i < potions; i++) if (!put("potion", free().find(pos => walk[pos]! >= 3))) return null;

  // Sentinels go first because they are the only enemies that can spoil a route.
  for (const kind of shuffle(kinds, rng).sort((a, b) => Number(b === "sentinel") - Number(a === "sentinel"))) {
    const id = enemies.length + 1;
    const choices = free().filter(pos => walk[pos]! >= MIN_SPAWN_DISTANCE[kind]);
    if (kind === "sentinel") {
      const guards = (pos: number) => neighbors(pos).some(near => items.some(i => i.kind === "treasure" && i.pos === near));
      choices.sort((a, b) => Number(guards(b)) - Number(guards(a)));
    }
    const pos = choices.find(candidate => {
      if (kind !== "sentinel") return true;
      const trial = { id, kind, pos: candidate, hp: ENEMIES[kind].hp, ready: true };
      return problems({ ...result, enemies: [...enemies, trial] }).length === 0;
    });
    if (pos === undefined) return null;
    used.add(pos);
    enemies.push({ id, kind, pos, hp: ENEMIES[kind].hp, ready: kind !== "slime" });
  }
  return problems(result).length ? null : result;
}

/** Builds a floor. The same seed and floor number always give the same result. */
export function buildFloor(seed: number, floor: number): Floor {
  const order = shuffle(TEMPLATES.map((_, i) => i), stream(seed, 0));
  const rng = stream(seed, floor);
  // Rejected layouts cost well under a millisecond. Moving through the templates means a
  // layout that keeps failing cannot stall the run.
  for (let tries = 0; tries < 800; tries++) {
    const template = order[(floor - 1 + Math.floor(tries / 40)) % order.length]!;
    const result = attempt(template, floor, rng);
    if (result) return result;
  }
  throw new Error(`No valid layout for seed ${seed}, floor ${floor}`);
}
