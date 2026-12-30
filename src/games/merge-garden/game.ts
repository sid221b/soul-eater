export const SIZE = 5;
export const PLANTS = [
  "Seedling", "Clover", "Tulip", "Daisy", "Bluebells", "Rosebush", "Apple Tree", "Magnificent Tree",
];
export const MAX_LEVEL = PLANTS.length;
export const TRACKS = ["grow", "merge", "points"] as const;
export type Track = (typeof TRACKS)[number];
export type Goal = { tier: number; progress: number };

export type Garden = {
  board: number[];
  score: number;
  best: number;
  // Starting levels are contiguous and every new level requires its predecessor.
  discovered: number;
  goals: Record<Track, Goal>;
  rng: number;
};

export type Game = {
  current: Garden;
  undo: Garden | null;
  settings: { motion: boolean; numbers: boolean; sound: boolean };
};

export function newGarden(seed: number, previous?: Game): Game {
  const last = previous?.current;
  return {
    current: {
      board: [
        1, 0, 2, 0, 1,
        1, 3, 0, 2, 2,
        0, 0, 1, 3, 0,
        2, 1, 1, 0, 0,
        0, 3, 0, 2, 1,
      ],
      score: 0,
      best: last?.best ?? 0,
      discovered: last?.discovered ?? 3,
      goals: last?.goals ?? {
        grow: { tier: 0, progress: 0 },
        merge: { tier: 0, progress: 0 },
        points: { tier: 0, progress: 0 },
      },
      rng: seed >>> 0,
    },
    undo: null,
    settings: previous?.settings ?? { motion: true, numbers: true, sound: true },
  };
}

export function adjacent(a: number, b: number) {
  if (![a, b].every(i => Number.isInteger(i) && i >= 0 && i < SIZE * SIZE)) return false;
  return Math.abs(a % SIZE - b % SIZE) + Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) === 1;
}

export function legal(board: number[], from: number, to: number) {
  const level = board[from];
  return !!level && adjacent(from, to) &&
    (board[to] === 0 || (board[to] === level && level < MAX_LEVEL));
}

export function gameOver(board: number[]) {
  return !board.some((level, from) => level && [from - SIZE, from + SIZE, from - 1, from + 1]
    .some(to => legal(board, from, to)));
}

export function mergeValue(level: number) {
  return 10 * 2 ** (level - 2);
}

// Goals span gardens. Once the last authored tier is reached, increase the
// count, never the required plant level, and don't require a new discovery.
const targets = {
  grow: [4, 5, 6, 7, 8],
  merge: [10, 16, 24, 32, 40],
  points: [100, 250, 500, 900, 1500],
};

export function objective(track: Track, tier: number) {
  const pool = targets[track];
  const index = Math.min(tier, pool.length - 1);
  const value = pool[index]!;
  const extra = tier - index;
  const level = track === "grow" ? value : 0;
  const target = level ? 1 + extra : value + extra * (track === "merge" ? 10 : 500);
  const plant = PLANTS[level - 1];
  const article = plant === "Apple Tree" ? "an " : plant === "Bluebells" ? "" : "a ";
  const label = level
    ? `Grow ${target === 1 ? article : `${target} `}${plant}${target > 1 ? "s" : ""}`
    : track === "merge" ? `Make ${target} merges` : `Earn ${target} points`;
  return { level, target, label, reward: 50 * (index + 1) };
}

function advance(goals: Garden["goals"], level: number, points: number) {
  const next = { ...goals };
  let bonus = 0;
  for (const track of TRACKS) {
    const { tier, progress } = goals[track];
    const goal = objective(track, tier);
    // Only base merge points count, so rewards can't trigger themselves.
    const earned = track === "grow" ? Number(level === goal.level) : track === "merge" ? 1 : points;
    if (progress + earned >= goal.target) {
      next[track] = { tier: tier + 1, progress: 0 };
      bonus += goal.reward;
    } else {
      next[track] = { tier, progress: progress + earned };
    }
  }
  return { goals: next, bonus };
}

export function play(game: Game, from: number, to: number) {
  const old = game.current;
  if (!legal(old.board, from, to)) return null;
  const board = old.board.slice();
  const merged = board[to] !== 0;
  const level = board[from]! + Number(merged);
  board[to] = level;
  board[from] = 0;

  // Advance the 32-bit generator exactly once, even when only one cell is free.
  const rng = (Math.imul(1664525, old.rng) + 1013904223) >>> 0;
  const empty = board.flatMap((cell, i) => cell === 0 ? [i] : []);
  const spawned = empty[Math.floor(rng / 2 ** 32 * empty.length)]!;
  board[spawned] = 1;

  const points = merged ? mergeValue(level) : 0;
  const { goals, bonus } = merged ? advance(old.goals, level, points) : { goals: old.goals, bonus: 0 };
  const score = old.score + points + bonus;
  const current: Garden = {
    board, score, goals, rng,
    best: Math.max(old.best, score),
    discovered: Math.max(old.discovered, level),
  };
  return { game: { ...game, current, undo: old }, spawned, points, bonus };
}

export function undo(game: Game): Game {
  return game.undo ? { ...game, current: game.undo, undo: null } : game;
}
