/**
 * The twenty authored Laser Lab puzzles.
 *
 * Levels are structured data (no DOM) and validated at build time by
 * `tests/laser-lab.test.ts`, which proves every level is solvable, computes
 * the true minimum-rotation solution via BFS, and asserts the initial
 * configuration does not already win.
 *
 * Difficulty progression:
 *   1–5    Basic reflection with one to three player-rotatable mirrors.
 *   6–10   Multiple mirrors and walls that force specific beam routes.
 *   11–15  Fixed mirrors (immovable anchors) and misleading decoy paths.
 *   16–20  Combined walls, fixed anchors and decoys at larger scale.
 */
import type { Level, Mirror, Pos } from "./types";

const p = (x: number, y: number): Pos => ({ x, y });

/** Rotatable slash mirror at (x, y). */
const s = (x: number, y: number): Mirror => ({ pos: p(x, y), orientation: "slash", fixed: false });
/** Rotatable backslash mirror at (x, y). */
const b = (x: number, y: number): Mirror => ({ pos: p(x, y), orientation: "backslash", fixed: false });
/** Fixed slash mirror at (x, y). */
const S = (x: number, y: number): Mirror => ({ pos: p(x, y), orientation: "slash", fixed: true });
/** Fixed backslash mirror at (x, y). */
const B = (x: number, y: number): Mirror => ({ pos: p(x, y), orientation: "backslash", fixed: true });

export const LEVELS: Level[] = [
  // ─── Tier 1 · basic reflection ──────────────────────────────────────────
  {
    id: 1,
    name: "First Light",
    cols: 6,
    rows: 5,
    emitter: { pos: p(0, 2), dir: "E" },
    target: { pos: p(3, 0) },
    walls: [],
    mirrors: [b(3, 2)],
  },
  {
    id: 2,
    name: "Zig Zag",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(0, 6) },
    walls: [],
    mirrors: [s(5, 0), b(5, 6)],
  },
  {
    id: 3,
    name: "Three Point Turn",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(6, 6) },
    walls: [],
    mirrors: [s(3, 0), s(3, 3), s(6, 3)],
  },
  {
    id: 4,
    name: "Over and Under",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 3), dir: "E" },
    target: { pos: p(6, 3) },
    walls: [],
    mirrors: [b(3, 3), b(3, 1), s(6, 1)],
  },
  {
    id: 5,
    name: "Grand Tour",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(6, 6) },
    walls: [],
    // Three slash mirrors — flip every one to backslash to zig-zag to target.
    mirrors: [s(3, 0), s(3, 4), s(6, 4)],
  },

  // ─── Tier 2 · walls and routing ────────────────────────────────────────
  {
    id: 6,
    name: "Wall Street",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 3), dir: "E" },
    target: { pos: p(6, 3) },
    walls: [p(3, 3)],
    mirrors: [b(1, 3), b(1, 0), s(5, 0), s(5, 3)],
  },
  {
    id: 7,
    name: "Locked Corridor",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(6, 6) },
    walls: [p(2, 0), p(2, 1), p(2, 2)],
    mirrors: [s(1, 0), s(1, 5), s(6, 5)],
  },
  {
    id: 8,
    name: "Keyhole",
    cols: 7,
    rows: 7,
    emitter: { pos: p(3, 0), dir: "S" },
    target: { pos: p(3, 6) },
    walls: [p(3, 3), p(2, 3), p(4, 3)],
    mirrors: [s(3, 1), s(6, 1), s(6, 5), s(3, 5)],
  },
  {
    id: 9,
    name: "Double Back",
    cols: 8,
    rows: 8,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(7, 7) },
    walls: [p(3, 0), p(3, 1)],
    mirrors: [s(2, 0), s(2, 4), s(6, 4), s(6, 7)],
  },
  {
    id: 10,
    name: "Pressure Test",
    cols: 8,
    rows: 8,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(7, 7) },
    walls: [p(4, 0), p(4, 7)],
    mirrors: [s(3, 0), s(3, 4), b(6, 4), s(6, 7)],
  },

  // ─── Tier 3 · fixed mirrors and misleading paths ───────────────────────
  {
    id: 11,
    name: "Anchored",
    cols: 7,
    rows: 7,
    emitter: { pos: p(0, 3), dir: "E" },
    target: { pos: p(6, 3) },
    walls: [],
    // A fixed backslash forces the beam downward; the player routes back
    // up with two rotatable mirrors.
    mirrors: [B(3, 3), s(3, 5), b(6, 5)],
  },
  {
    id: 12,
    name: "Decoy Target",
    cols: 8,
    rows: 7,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(7, 6) },
    walls: [],
    // Fixed backslash at (3,0) commits the beam to a south path.
    mirrors: [B(3, 0), s(3, 4), s(7, 4)],
  },
  {
    id: 13,
    name: "Crossover",
    cols: 8,
    rows: 7,
    emitter: { pos: p(0, 3), dir: "E" },
    target: { pos: p(7, 3) },
    walls: [p(4, 3)],
    // Fixed backslash anchors the top-left; the player must route around
    // the central wall to return to row 3.
    mirrors: [B(2, 3), s(2, 5), b(6, 5), b(6, 3)],
  },
  {
    id: 14,
    name: "Ivory Towers",
    cols: 8,
    rows: 8,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(0, 7) },
    walls: [],
    // Two fixed anchors (S(1,4) and B(4,0)) force a long serpentine route.
    mirrors: [B(4, 0), b(4, 4), S(1, 4), b(1, 7)],
  },
  {
    id: 15,
    name: "False Shortcut",
    cols: 8,
    rows: 8,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(7, 7) },
    walls: [],
    // Fixed slash at (5,0) baits players into a diagonal shortcut that
    // doesn't lead anywhere useful. The real route stays on row 4.
    mirrors: [S(5, 0), s(3, 0), s(3, 4), s(7, 4)],
  },

  // ─── Tier 4 · combined elements ────────────────────────────────────────
  {
    id: 16,
    name: "Observatory",
    cols: 8,
    rows: 8,
    emitter: { pos: p(0, 4), dir: "E" },
    target: { pos: p(0, 7) },
    walls: [p(4, 4)],
    mirrors: [s(2, 4), s(2, 1), S(6, 1), b(6, 7), b(2, 7)],
  },
  {
    id: 17,
    name: "Prism Loop",
    cols: 9,
    rows: 9,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(8, 8) },
    walls: [p(4, 4)],
    mirrors: [B(3, 0), s(3, 5), s(7, 5), s(7, 8)],
  },
  {
    id: 18,
    name: "Serpentine",
    cols: 9,
    rows: 8,
    emitter: { pos: p(0, 1), dir: "E" },
    target: { pos: p(8, 6) },
    walls: [p(3, 1)],
    mirrors: [B(2, 1), s(2, 4), s(6, 4), s(6, 6)],
  },
  {
    id: 19,
    name: "Hall of Mirrors",
    cols: 9,
    rows: 9,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(0, 8) },
    walls: [p(4, 4)],
    mirrors: [B(3, 0), s(3, 5), s(7, 5), b(7, 8), s(6, 2)],
  },
  {
    id: 20,
    name: "Grand Finale",
    cols: 10,
    rows: 9,
    emitter: { pos: p(0, 0), dir: "E" },
    target: { pos: p(0, 8) },
    walls: [p(5, 4), p(4, 8)],
    mirrors: [B(2, 0), s(2, 3), s(6, 3), b(6, 7), S(2, 7), b(2, 8)],
  },
];

/** Count of levels — matches the authored twenty puzzles. */
export const LEVEL_COUNT = LEVELS.length;
