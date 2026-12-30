/**
 * Pure beam-tracing and rotation rules for Laser Lab.
 *
 * The board is a (cols × rows) grid with (0, 0) at the top-left. The emitter
 * fires in a cardinal direction. Mirrors reflect the beam along one of two
 * diagonal orientations. Walls block beams and so does the emitter cell.
 *
 * All functions here are side-effect free and never touch the DOM.
 */
import type {
  BeamResult,
  BeamSegment,
  Direction,
  Level,
  Mirror,
  Orientation,
  Pos,
} from "./types";

/** How each orientation redirects a beam arriving in the given direction. */
const REFLECT: Record<Orientation, Record<Direction, Direction>> = {
  // `/` reflects: E↔N and W↔S (bottom-left to top-right diagonal).
  slash: { E: "N", N: "E", W: "S", S: "W" },
  // `\` reflects: E↔S and W↔N (top-left to bottom-right diagonal).
  backslash: { E: "S", S: "E", W: "N", N: "W" },
};

/** Returns the orientation obtained by rotating 90°. */
export function flipOrientation(o: Orientation): Orientation {
  return o === "slash" ? "backslash" : "slash";
}

/** Returns the adjacent position in the given direction. */
export function step(pos: Pos, dir: Direction): Pos {
  switch (dir) {
    case "N":
      return { x: pos.x, y: pos.y - 1 };
    case "S":
      return { x: pos.x, y: pos.y + 1 };
    case "E":
      return { x: pos.x + 1, y: pos.y };
    case "W":
      return { x: pos.x - 1, y: pos.y };
  }
}

/** True when (x, y) is inside the level's bounds. */
export function inBounds(pos: Pos, level: Level): boolean {
  return pos.x >= 0 && pos.x < level.cols && pos.y >= 0 && pos.y < level.rows;
}

/** Positional equality. */
function same(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

function isWall(level: Level, pos: Pos): boolean {
  return level.walls.some((w) => same(w, pos));
}

/** Index of the mirror at `pos`, or -1 if none. */
function mirrorIndex(level: Level, pos: Pos): number {
  return level.mirrors.findIndex((m) => same(m.pos, pos));
}

/**
 * Traces the beam from the emitter with the given mirror orientations.
 *
 * Returns the ordered list of segments (useful for rendering), whether the
 * target was reached, and whether the trace was aborted due to a detected
 * loop. The beam stops when it hits a wall, leaves the grid, revisits the
 * same (cell, direction) state, or walks back into the emitter cell.
 */
export function traceBeam(
  level: Level,
  orientations: readonly Orientation[],
): BeamResult {
  if (orientations.length !== level.mirrors.length) {
    throw new Error("traceBeam: orientations length must match mirror count");
  }
  const segments: BeamSegment[] = [];
  const visited = new Set<string>();
  let pos: Pos = level.emitter.pos;
  let dir: Direction = level.emitter.dir;
  let segStart: Pos = pos;

  const finish = (end: Pos, reason: BeamResult["endReason"], solved: boolean) => {
    segments.push({ from: segStart, to: end, dir });
    return { segments, solved, looped: reason === "loop", endReason: reason };
  };

  for (;;) {
    const key = `${pos.x},${pos.y},${dir}`;
    if (visited.has(key)) return finish(pos, "loop", false);
    visited.add(key);

    const next = step(pos, dir);
    if (!inBounds(next, level)) return finish(pos, "bounds", false);
    if (isWall(level, next)) return finish(pos, "wall", false);
    if (same(next, level.target.pos)) return finish(next, "target", true);
    // Re-entering the emitter cell is treated as if it were a wall: beams
    // cannot pass through the source.
    if (same(next, level.emitter.pos)) return finish(pos, "emitter", false);

    const mi = mirrorIndex(level, next);
    if (mi >= 0) {
      const orient = orientations[mi]!;
      const newDir = REFLECT[orient][dir];
      segments.push({ from: segStart, to: next, dir });
      pos = next;
      dir = newDir;
      segStart = next;
      continue;
    }

    pos = next;
  }
}

/** Convenience: trace the beam using each mirror's own starting orientation. */
export function traceWithMirrors(level: Level, mirrors: readonly Mirror[]): BeamResult {
  return traceBeam(
    level,
    mirrors.map((m) => m.orientation),
  );
}

/**
 * Applies a rotation to the orientations array by index, returning a fresh
 * array. Rotating a fixed mirror returns the same array (callers should
 * guard against this via `canRotate`).
 */
export function rotateAt(
  level: Level,
  orientations: readonly Orientation[],
  mirrorIndex: number,
): Orientation[] {
  const copy = orientations.slice();
  if (!level.mirrors[mirrorIndex] || level.mirrors[mirrorIndex].fixed) return copy;
  copy[mirrorIndex] = flipOrientation(copy[mirrorIndex]!);
  return copy;
}

/** True when a mirror exists at that index and is player-rotatable. */
export function canRotate(level: Level, mirrorIndex: number): boolean {
  const m = level.mirrors[mirrorIndex];
  return !!m && !m.fixed;
}

/** Returns the mirror index at a cell, or -1 if that cell holds none. */
export function mirrorAt(level: Level, pos: Pos): number {
  return mirrorIndex(level, pos);
}

/** The initial orientations array for a level, read straight from its mirrors. */
export function initialOrientations(level: Level): Orientation[] {
  return level.mirrors.map((m) => m.orientation);
}
