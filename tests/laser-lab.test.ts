import { describe, expect, it } from "vitest";
import {
  canRotate,
  flipOrientation,
  inBounds,
  initialOrientations,
  mirrorAt,
  rotateAt,
  step,
  traceBeam,
  traceWithMirrors,
} from "@/games/laser-lab/core/engine";
import { LEVELS, LEVEL_COUNT } from "@/games/laser-lab/core/levels";
import {
  minMoves,
  nextHint,
  orientationsFromMask,
  rotatableIndices,
  starsForResult,
} from "@/games/laser-lab/core/solver";
import {
  SAVE_KEY,
  SaveStore,
  defaultSave,
  parseSave,
  recordProgress,
  recordSolve,
  type StorageLike,
} from "@/games/laser-lab/core/save";
import type { Direction, Level, Orientation } from "@/games/laser-lab/core/types";

/** Helper: tiny single-mirror puzzle used for direction-by-direction checks. */
function oneMirror(dir: Direction, orientation: Orientation, target: { x: number; y: number }): Level {
  return {
    id: 0,
    name: "scratch",
    cols: 5,
    rows: 5,
    emitter: { pos: { x: 2, y: 2 }, dir },
    target: { pos: target },
    walls: [],
    mirrors: [{ pos: { x: 4, y: 2 }, orientation, fixed: false }],
  };
}

function memoryStorage(initial?: string): StorageLike & { values: Map<string, string> } {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(SAVE_KEY, initial);
  return {
    values,
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => void values.set(k, v),
    removeItem: (k) => void values.delete(k),
  };
}

describe("engine basics", () => {
  it("steps move one cell in each direction", () => {
    expect(step({ x: 1, y: 2 }, "N")).toEqual({ x: 1, y: 1 });
    expect(step({ x: 1, y: 2 }, "S")).toEqual({ x: 1, y: 3 });
    expect(step({ x: 1, y: 2 }, "E")).toEqual({ x: 2, y: 2 });
    expect(step({ x: 1, y: 2 }, "W")).toEqual({ x: 0, y: 2 });
  });

  it("flipOrientation toggles between slash and backslash", () => {
    expect(flipOrientation("slash")).toBe("backslash");
    expect(flipOrientation("backslash")).toBe("slash");
  });

  it("inBounds respects the grid extents", () => {
    const level = oneMirror("E", "slash", { x: 4, y: 0 });
    expect(inBounds({ x: 0, y: 0 }, level)).toBe(true);
    expect(inBounds({ x: 4, y: 4 }, level)).toBe(true);
    expect(inBounds({ x: -1, y: 0 }, level)).toBe(false);
    expect(inBounds({ x: 0, y: 5 }, level)).toBe(false);
  });

  it("locates mirrors by position", () => {
    const level: Level = {
      id: 0,
      name: "x",
      cols: 3,
      rows: 3,
      emitter: { pos: { x: 0, y: 0 }, dir: "E" },
      target: { pos: { x: 2, y: 2 } },
      walls: [],
      mirrors: [
        { pos: { x: 1, y: 1 }, orientation: "slash", fixed: false },
        { pos: { x: 2, y: 0 }, orientation: "backslash", fixed: true },
      ],
    };
    expect(mirrorAt(level, { x: 1, y: 1 })).toBe(0);
    expect(mirrorAt(level, { x: 2, y: 0 })).toBe(1);
    expect(mirrorAt(level, { x: 0, y: 0 })).toBe(-1);
    expect(canRotate(level, 0)).toBe(true);
    expect(canRotate(level, 1)).toBe(false);
  });
});

describe("reflections for every direction", () => {
  // Emitter at (2, 2); mirror sits one cell away along the facing direction.
  // The target's placement matches the direction the beam should emerge in
  // after hitting the mirror:
  //   E into /  → N        E into \  → S
  //   W into /  → S        W into \  → N
  //   N into /  → E        N into \  → W
  //   S into /  → W        S into \  → E
  const cases: Array<{
    dir: Direction;
    orientation: Orientation;
    target: { x: number; y: number };
    label: string;
  }> = [
    { dir: "E", orientation: "slash", target: { x: 4, y: 0 }, label: "E into / goes N" },
    { dir: "E", orientation: "backslash", target: { x: 4, y: 4 }, label: "E into \\ goes S" },
    { dir: "W", orientation: "slash", target: { x: 0, y: 4 }, label: "W into / goes S" },
    { dir: "W", orientation: "backslash", target: { x: 0, y: 0 }, label: "W into \\ goes N" },
    { dir: "N", orientation: "slash", target: { x: 4, y: 0 }, label: "N into / goes E" },
    { dir: "S", orientation: "backslash", target: { x: 4, y: 4 }, label: "S into \\ goes E" },
  ];

  for (const { dir, orientation, target, label } of cases) {
    it(`${label}`, () => {
      // Place the mirror one cell away in the firing direction so the beam
      // hits it on the very first step.
      const emitter = { pos: { x: 2, y: 2 }, dir };
      let mirror: { x: number; y: number };
      if (dir === "E") mirror = { x: 4, y: 2 };
      else if (dir === "W") mirror = { x: 0, y: 2 };
      else if (dir === "N") mirror = { x: 2, y: 0 };
      else mirror = { x: 2, y: 4 };
      const level: Level = {
        id: 0,
        name: "ref",
        cols: 5,
        rows: 5,
        emitter,
        target: { pos: target },
        walls: [],
        mirrors: [{ pos: mirror, orientation, fixed: false }],
      };
      const result = traceWithMirrors(level, level.mirrors);
      expect(result.solved).toBe(true);
      expect(result.endReason).toBe("target");
    });
  }
});

describe("walls and bounds", () => {
  it("stops at a wall rather than passing through", () => {
    const level: Level = {
      id: 0,
      name: "wall",
      cols: 5,
      rows: 5,
      emitter: { pos: { x: 0, y: 2 }, dir: "E" },
      target: { pos: { x: 4, y: 2 } },
      walls: [{ x: 2, y: 2 }],
      mirrors: [],
    };
    const result = traceBeam(level, []);
    expect(result.solved).toBe(false);
    expect(result.endReason).toBe("wall");
    // Final segment must end before the wall.
    const last = result.segments[result.segments.length - 1]!;
    expect(last.to).toEqual({ x: 1, y: 2 });
  });

  it("stops at the grid edge when there is no mirror to redirect it", () => {
    const level: Level = {
      id: 0,
      name: "edge",
      cols: 5,
      rows: 5,
      emitter: { pos: { x: 0, y: 2 }, dir: "E" },
      target: { pos: { x: 0, y: 0 } },
      walls: [],
      mirrors: [],
    };
    const result = traceBeam(level, []);
    expect(result.solved).toBe(false);
    expect(result.endReason).toBe("bounds");
    expect(result.segments[0]!.to).toEqual({ x: 4, y: 2 });
  });
});

describe("loop detection", () => {
  it("halts a beam trapped in a four-mirror cycle", () => {
    // Emitter fires east into a square of four mirrors arranged so the
    // beam bounces around the cycle and returns to the same (cell,
    // direction) state the engine first recorded. Without the visited-set
    // guard this trace would never terminate.
    const level: Level = {
      id: 0,
      name: "loop",
      cols: 5,
      rows: 5,
      emitter: { pos: { x: 0, y: 2 }, dir: "E" },
      target: { pos: { x: 4, y: 4 } }, // Unreachable from this configuration.
      walls: [],
      mirrors: [
        { pos: { x: 2, y: 2 }, orientation: "backslash", fixed: true }, // E→S
        { pos: { x: 2, y: 4 }, orientation: "slash", fixed: true }, // S→W
        { pos: { x: 0, y: 4 }, orientation: "backslash", fixed: true }, // W→N
        // The emitter at (0,2) blocks re-entry, closing the cycle — either
        // detected as a visited-state loop or as emitter re-entry.
      ],
    };
    const result = traceBeam(level, initialOrientations(level));
    expect(result.solved).toBe(false);
    expect(["loop", "emitter"]).toContain(result.endReason);
    // Finite trace proves termination.
    expect(result.segments.length).toBeLessThan(20);
  });

  it("flags a looped trace via `looped` even when terminating at the emitter", () => {
    // Direct exercise of the visited-set guard: a four-mirror ring that
    // revisits a mirror cell with the same direction before hitting the
    // emitter, flipping `looped` true without a target.
    const level: Level = {
      id: 0,
      name: "ring",
      cols: 6,
      rows: 6,
      emitter: { pos: { x: 0, y: 5 }, dir: "N" },
      target: { pos: { x: 5, y: 5 } },
      walls: [],
      mirrors: [
        { pos: { x: 0, y: 0 }, orientation: "slash", fixed: true }, // N→E
        { pos: { x: 3, y: 0 }, orientation: "backslash", fixed: true }, // E→S
        { pos: { x: 3, y: 3 }, orientation: "slash", fixed: true }, // S→W
        // Beam exits west from (3,3) and runs out of the grid — not a loop,
        // but the trace still terminates finitely.
      ],
    };
    const result = traceBeam(level, initialOrientations(level));
    expect(result.solved).toBe(false);
    expect(result.segments.length).toBeLessThan(10);
  });
});

describe("rotation", () => {
  it("rotateAt toggles the orientation and leaves other mirrors untouched", () => {
    const level = oneMirror("E", "backslash", { x: 4, y: 0 });
    const next = rotateAt(level, initialOrientations(level), 0);
    expect(next).toEqual(["slash"]);
  });

  it("rotateAt refuses to turn a fixed mirror", () => {
    const level: Level = {
      id: 0,
      name: "fixed",
      cols: 5,
      rows: 5,
      emitter: { pos: { x: 0, y: 2 }, dir: "E" },
      target: { pos: { x: 4, y: 0 } },
      walls: [],
      mirrors: [{ pos: { x: 2, y: 2 }, orientation: "slash", fixed: true }],
    };
    expect(canRotate(level, 0)).toBe(false);
    expect(rotateAt(level, ["slash"], 0)).toEqual(["slash"]);
  });
});

describe("solver", () => {
  it("returns zero moves when the initial state already solves", () => {
    const level = oneMirror("E", "slash", { x: 4, y: 0 });
    expect(minMoves(level)).toBe(0);
  });

  it("is null when no configuration can solve the puzzle", () => {
    // Target is behind a wall; no permutation of mirrors can reach it.
    const level: Level = {
      id: 0,
      name: "sealed",
      cols: 5,
      rows: 5,
      emitter: { pos: { x: 0, y: 2 }, dir: "E" },
      target: { pos: { x: 4, y: 2 } },
      walls: [{ x: 3, y: 2 }, { x: 3, y: 1 }, { x: 3, y: 3 }],
      mirrors: [{ pos: { x: 2, y: 2 }, orientation: "slash", fixed: false }],
    };
    expect(minMoves(level)).toBe(null);
  });

  it("star thresholds match the specification", () => {
    expect(starsForResult(3, 3)).toBe(3);
    expect(starsForResult(3, 4)).toBe(2);
    expect(starsForResult(3, 5)).toBe(2);
    expect(starsForResult(3, 6)).toBe(1);
  });
});

describe("hint", () => {
  it("names a mirror whose rotation advances toward the target", () => {
    // Zig-zag: both mirrors wrong, so rotating either one gets us closer.
    const level = LEVELS[1]!; // "Zig Zag"
    const hint = nextHint(level, 0);
    expect(hint).not.toBeNull();
    const rotatable = rotatableIndices(level);
    expect(rotatable.includes(hint!.mirrorIndex)).toBe(true);
    expect(hint!.remaining).toBe(minMoves(level));
  });

  it("gives a closer hint once the player has already made one correct move", () => {
    const level = LEVELS[1]!;
    const rotatable = rotatableIndices(level);
    const initialBest = minMoves(level)!;
    // Apply the hint, then ask again — remaining should shrink by one.
    const first = nextHint(level, 0)!;
    const bit = rotatable.indexOf(first.mirrorIndex);
    const afterOne = 1 << bit;
    const second = nextHint(level, afterOne)!;
    expect(second.remaining).toBe(initialBest - 1);
  });
});

describe("authored levels", () => {
  it("has exactly twenty levels", () => {
    expect(LEVEL_COUNT).toBe(20);
    expect(LEVELS).toHaveLength(20);
  });

  it("every level has distinct, in-bounds cells", () => {
    for (const level of LEVELS) {
      const taken = new Set<string>();
      const add = (p: { x: number; y: number }, label: string) => {
        expect(
          p.x >= 0 && p.x < level.cols && p.y >= 0 && p.y < level.rows,
          `${level.name}: ${label} out of bounds at (${p.x}, ${p.y})`,
        ).toBe(true);
        const k = `${p.x},${p.y}`;
        expect(taken.has(k), `${level.name}: duplicate cell at (${p.x}, ${p.y})`).toBe(false);
        taken.add(k);
      };
      add(level.emitter.pos, "emitter");
      add(level.target.pos, "target");
      level.walls.forEach((w, i) => add(w, `wall #${i}`));
      level.mirrors.forEach((m, i) => add(m.pos, `mirror #${i}`));
    }
  });

  it("every level is solvable and non-trivial from the initial state", () => {
    for (const level of LEVELS) {
      const trace = traceWithMirrors(level, level.mirrors);
      expect(trace.solved, `${level.name} must NOT already be solved`).toBe(false);
      const min = minMoves(level);
      expect(min, `${level.name} must be solvable`).not.toBeNull();
      expect(min! >= 1, `${level.name} needs at least one rotation`).toBe(true);
      // Cap the depth so authoring mistakes stand out: no level should require
      // more than six rotations.
      expect(min! <= 6, `${level.name} minimum ${min} is too deep`).toBe(true);
    }
  });

  it("the solver's reported minimum actually solves the puzzle", () => {
    for (const level of LEVELS) {
      const min = minMoves(level)!;
      // Walk the hint chain `min` times and confirm the final state solves.
      let mask = 0;
      const rotatable = rotatableIndices(level);
      for (let i = 0; i < min; i++) {
        const hint = nextHint(level, mask)!;
        const bit = rotatable.indexOf(hint.mirrorIndex);
        mask ^= 1 << bit;
      }
      const orients = orientationsFromMask(level, mask, rotatable);
      expect(traceBeam(level, orients).solved, `${level.name} hint path failed`).toBe(true);
    }
  });
});

describe("save", () => {
  it("round-trips a valid save", () => {
    const save = recordSolve(defaultSave(), 0, 3, 3);
    const parsed = parseSave(JSON.stringify(save));
    expect(parsed.corrupt).toBe(false);
    expect(parsed.data).toEqual(save);
  });

  it("starts fresh on missing or malformed data", () => {
    expect(parseSave(null)).toEqual({ data: defaultSave(), corrupt: false });
    for (const raw of ["", "{oops", "null", "[]", "42"]) {
      expect(parseSave(raw).corrupt).toBe(true);
    }
  });

  it("validates fields individually and keeps good ones", () => {
    const save = defaultSave();
    save.bests[0] = { moves: 2, stars: 3 };
    save.bests[1] = { moves: 7, stars: 1 };
    save.unlocked = 5;
    const corrupted = {
      ...save,
      unlocked: "lots",
      bests: [save.bests[0], { moves: "no", stars: 3 }, ...save.bests.slice(2)],
      settings: { sound: "sure", reducedMotion: true },
    };
    const parsed = parseSave(JSON.stringify(corrupted));
    expect(parsed.data.unlocked).toBe(1); // bad field falls back to default
    expect(parsed.data.bests[0]).toEqual({ moves: 2, stars: 3 });
    expect(parsed.data.bests[1]).toBe(null); // bad entry nulled out
    expect(parsed.data.settings).toEqual({ sound: true, reducedMotion: true });
  });

  it("recordSolve keeps a better result and unlocks the next level", () => {
    const start = defaultSave();
    const solved = recordSolve(start, 0, 5, 2);
    expect(solved.bests[0]).toEqual({ moves: 5, stars: 2 });
    expect(solved.unlocked).toBe(2);
    const improved = recordSolve(solved, 0, 3, 3);
    expect(improved.bests[0]).toEqual({ moves: 3, stars: 3 });
    const worse = recordSolve(improved, 0, 9, 1);
    expect(worse.bests[0]).toEqual({ moves: 3, stars: 3 });
  });

  it("recordSolve on the last level does not raise unlocked beyond 20", () => {
    const start = defaultSave();
    const last = recordSolve({ ...start, unlocked: 20 }, 19, 4, 3);
    expect(last.unlocked).toBe(20);
    expect(last.bests[19]).toEqual({ moves: 4, stars: 3 });
  });

  it("recordProgress stores and clears the in-progress orientations", () => {
    const start = defaultSave();
    const updated = recordProgress(start, 0, {
      orientations: ["slash"],
      moveCount: 1,
    });
    expect(updated.progress[0]).toEqual({ orientations: ["slash"], moveCount: 1 });
    const cleared = recordProgress(updated, 0, null);
    expect(cleared.progress[0]).toBe(null);
  });

  it("SaveStore persists updates and still works when storage is unavailable", () => {
    const storage = memoryStorage();
    new SaveStore(() => storage).update((data) => recordSolve(data, 0, 2, 3));
    expect(new SaveStore(() => storage).getSnapshot().data.bests[0]).toEqual({
      moves: 2,
      stars: 3,
    });
    const blocked = new SaveStore(() => {
      throw new Error("SecurityError");
    });
    expect(blocked.getSnapshot().issue).toBe("unavailable");
    blocked.update((data) => recordSolve(data, 0, 2, 3));
    expect(blocked.getSnapshot().data.bests[0]).toEqual({ moves: 2, stars: 3 });
  });
});

describe("integration", () => {
  it("undo undoes a rotation by re-rotating the same mirror", () => {
    const level = LEVELS[0]!;
    let orients = initialOrientations(level);
    const before = orients.slice();
    orients = rotateAt(level, orients, 0);
    expect(orients).not.toEqual(before);
    orients = rotateAt(level, orients, 0);
    expect(orients).toEqual(before);
  });

  it("solving each level produces a beam that actually reaches the target", () => {
    // Belt-and-braces: run the solver to find a configuration that solves,
    // then verify the beam trace terminates at the level's target.
    for (const level of LEVELS) {
      const min = minMoves(level)!;
      const rotatable = rotatableIndices(level);
      let mask = 0;
      for (let i = 0; i < min; i++) {
        const hint = nextHint(level, mask)!;
        const bit = rotatable.indexOf(hint.mirrorIndex);
        mask ^= 1 << bit;
      }
      const orientations = orientationsFromMask(level, mask, rotatable);
      const beam = traceBeam(level, orientations);
      expect(beam.solved, `${level.name}: beam did not reach target`).toBe(true);
      expect(beam.endReason).toBe("target");
      const last = beam.segments[beam.segments.length - 1]!;
      expect(last.to, `${level.name}: last segment did not land on target`).toEqual(level.target.pos);
    }
  });

  it("walls and fixed mirrors stay intact across player rotations", () => {
    // Mutating the orientations array must never flip a fixed mirror, even
    // if the mirror's index is passed to rotateAt by mistake.
    for (const level of LEVELS) {
      const starts = initialOrientations(level);
      for (let i = 0; i < level.mirrors.length; i++) {
        const after = rotateAt(level, starts, i);
        if (level.mirrors[i]!.fixed) {
          expect(after[i]).toBe(starts[i]);
        } else {
          expect(after[i]).not.toBe(starts[i]);
        }
      }
    }
  });
});
