/**
 * Breadth-first search over mirror configurations.
 *
 * Every non-fixed mirror contributes one bit to a state mask that toggles
 * between its two orientations. From any state we can rotate any single
 * non-fixed mirror, so the search space is 2^N with N = number of rotatable
 * mirrors — small enough that BFS is instant.
 *
 * `minMoves` verifies a level is solvable and returns the shortest number of
 * rotations from the starting configuration. `nextHint` does the same BFS
 * from an arbitrary configuration and returns which rotatable mirror to
 * flip next to stay on the shortest solution path.
 */
import { flipOrientation, traceBeam } from "./engine";
import type { Level, Orientation } from "./types";

/** Indices of the rotatable mirrors in `level.mirrors`. */
export function rotatableIndices(level: Level): number[] {
  const result: number[] = [];
  level.mirrors.forEach((m, i) => {
    if (!m.fixed) result.push(i);
  });
  return result;
}

/**
 * Converts a bitmask over rotatable mirrors to a full orientations array that
 * includes any fixed mirrors in their original orientation.
 */
export function orientationsFromMask(
  level: Level,
  mask: number,
  rotatable: readonly number[] = rotatableIndices(level),
): Orientation[] {
  const base: Orientation[] = level.mirrors.map((m) => m.orientation);
  for (let b = 0; b < rotatable.length; b++) {
    if ((mask >> b) & 1) {
      const idx = rotatable[b]!;
      base[idx] = flipOrientation(base[idx]!);
    }
  }
  return base;
}

/** The mask that represents the level's starting (reset) configuration. */
export function initialMask(): number {
  return 0;
}

/**
 * Minimum number of rotations to solve the level from `fromMask`. Returns
 * `null` if no configuration reaches the target. Defaults to solving from
 * the reset state.
 */
export function minMoves(level: Level, fromMask = initialMask()): number | null {
  const rotatable = rotatableIndices(level);
  const start = fromMask & ((1 << rotatable.length) - 1);

  // No rotatable mirrors: the only question is whether the current config wins.
  if (rotatable.length === 0) {
    const orients = orientationsFromMask(level, 0, rotatable);
    return traceBeam(level, orients).solved ? 0 : null;
  }

  const visited = new Map<number, number>();
  visited.set(start, 0);
  const queue: number[] = [start];
  while (queue.length > 0) {
    const mask = queue.shift()!;
    const depth = visited.get(mask)!;
    const orients = orientationsFromMask(level, mask, rotatable);
    if (traceBeam(level, orients).solved) return depth;
    for (let b = 0; b < rotatable.length; b++) {
      const next = mask ^ (1 << b);
      if (!visited.has(next)) {
        visited.set(next, depth + 1);
        queue.push(next);
      }
    }
  }
  return null;
}

/**
 * A single actionable hint computed from `fromMask`: the mirror index to
 * rotate next to stay on the shortest solution path, together with the
 * total remaining rotations if the player follows optimally from here.
 *
 * Returns `null` when no rotatable mirror can lead to the target from this
 * state — in Laser Lab's graph every state is connected, so in practice the
 * hint is always available once at least one rotatable mirror exists.
 */
export interface Hint {
  mirrorIndex: number;
  remaining: number;
}

export function nextHint(level: Level, fromMask: number): Hint | null {
  const rotatable = rotatableIndices(level);
  if (rotatable.length === 0) return null;
  const start = fromMask & ((1 << rotatable.length) - 1);

  // BFS tracking the first move from `start` that led to each discovered mask.
  const dist = new Map<number, number>();
  const firstBit = new Map<number, number>();
  dist.set(start, 0);
  const queue: number[] = [start];
  let solvedMask: number | null = null;
  let solvedDepth = Infinity;
  while (queue.length > 0) {
    const mask = queue.shift()!;
    const depth = dist.get(mask)!;
    if (depth >= solvedDepth) continue;
    const orients = orientationsFromMask(level, mask, rotatable);
    if (traceBeam(level, orients).solved) {
      if (depth > 0 && depth < solvedDepth) {
        solvedMask = mask;
        solvedDepth = depth;
      }
      continue;
    }
    for (let b = 0; b < rotatable.length; b++) {
      const next = mask ^ (1 << b);
      if (dist.has(next)) continue;
      dist.set(next, depth + 1);
      firstBit.set(next, mask === start ? b : firstBit.get(mask)!);
      queue.push(next);
    }
  }
  if (solvedMask === null) return null;
  const bit = firstBit.get(solvedMask);
  if (bit === undefined) return null;
  return { mirrorIndex: rotatable[bit]!, remaining: solvedDepth };
}

/**
 * Star thresholds — stored on the level record once we know the minimum. The
 * level is 3-star if solved in the optimal number of rotations, 2-star within
 * two extra rotations, 1-star for any solve.
 */
export function starsForResult(min: number, moves: number): 0 | 1 | 2 | 3 {
  if (moves <= min) return 3;
  if (moves <= min + 2) return 2;
  return 1;
}
