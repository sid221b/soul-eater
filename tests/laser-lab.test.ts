import { describe, expect, it } from "vitest";
import { initial, play, position, restore, selectLevel, stars } from "@/games/laser-lab/game";
import { levels } from "@/games/laser-lab/levels";
import { angle, parseBoard, solve, trace } from "@/games/laser-lab/optics";

describe("laser optics", () => {
  it.each([
    [".T. >/. ...", "right to up"],
    ["... ./< .T.", "left to down"],
    ["... ./T .^.", "up to right"],
    [".v. T/. ...", "down to left"],
    ["... >\\. .T.", "right to down"],
    [".T. .\\< ...", "left to up"],
    ["... T\\. .^.", "up to left"],
    [".v. .\\T ...", "down to right"],
  ])("reflects %s (%s)", (layout) => {
    const board = parseBoard(layout);
    expect(trace(board, 0).end).toBe("target");
    expect(trace(board, 1).end).toBe("exit");
  });

  it("stops on the surface of a wall and at the center of a target", () => {
    const blocked = parseBoard(">.#T");
    expect(trace(blocked, 0)).toMatchObject({ end: "wall", points: [[0.5, 0.5], [2, 0.5]] });
    expect(solve(blocked, 0)).toBeNull();
    expect(trace(parseBoard(">.T.#"), 0)).toMatchObject({
      end: "target", points: [[0.5, 0.5], [2.5, 0.5]],
    });
  });

  it("terminates on a repeated direction, not just a crossed cell", () => {
    const loop = parseBoard("/>\\T .... \\./.");
    expect(trace(loop, 0).end).toBe("loop");
    const crossing = parseBoard("..T. >..\\ ..\\/");
    expect(trace(crossing, 0).end).toBe("target");
  });

  it("reflects off locked mirrors without allowing their angles to change", () => {
    const board = parseBoard(">B. TA.");
    expect(board.mirrorCount).toBe(0);
    expect(angle(board, 1, 4)).toBe("/");
    expect(angle(board, 1, 1)).toBe("\\");
    expect(trace(board, 0).end).toBe("target");
  });

  it.each(["...", ">..", ">TT", "><T", ">T ..#", ">XT"])("rejects invalid layout %s", layout => {
    expect(() => parseBoard(layout)).toThrow();
  });
});

describe("authored puzzles", () => {
  it("has twenty distinct boards", () => {
    expect(new Set(levels.map(level => level.board.tiles.join(""))).size).toBe(20);
  });

  it.each(levels)("$name requires $minimum rotations", ({ board, minimum }) => {
    expect(trace(board, 0).end).not.toBe("target");
    // Exhaustively check every board, independent of the hint solver. Each
    // differing mirror costs exactly one rotation from the initial state.
    let best = Infinity;
    for (let mask = 0; mask < 2 ** board.mirrorCount; mask++) {
      if (trace(board, mask).end === "target") {
        const flips = board.bits.filter(bit => bit & mask).length;
        best = Math.min(best, flips);
      }
    }
    expect(best).toBe(minimum);
    expect(solve(board, 0)).toHaveLength(best);

    // Start off the authored path and request a fresh hint after each flip.
    let mask = (1 << board.mirrorCount) - 1;
    let remaining = solve(board, mask)!.length;
    while (remaining > 0) {
      const [cell] = solve(board, mask)!;
      expect(trace(board, mask).mirrors).toContain(cell);
      mask ^= board.bits[cell!]!;
      expect(solve(board, mask)).toHaveLength(--remaining);
    }
    expect(trace(board, mask).end).toBe("target");
  });
});

describe("progress", () => {
  it("counts only legal rotations and undoes the exact last change", () => {
    const game = { ...initial, current: 10 };
    const { board } = position(game);
    expect(play(game, board.tiles.indexOf("B"))).toBe(game);
    expect(play(game, board.source)).toBe(game);
    const cell = board.bits.indexOf(1);
    const once = play(game, cell);
    const twice = play(once, cell);
    expect(position(once)).toMatchObject({ mask: 1, moves: 1 });
    expect(position(twice)).toMatchObject({ mask: 0, moves: 2 });
    expect(play(twice, "undo")).toEqual(once);
    expect(play(twice, "reset")).toEqual(game);
  });

  it("can undo a winning move without revoking the record or unlock", () => {
    const { board } = position(initial);
    const won = play(initial, solve(board, 0)![0]!);
    const undone = play(restore(JSON.stringify(won)), "undo");
    expect(position(undone)).toEqual(position(initial));
    expect(undone.best).toEqual([1]);
    expect(selectLevel(undone, 1).current).toBe(1);
  });

  it("preserves unfinished runs, settings, best results and undo across reloads", () => {
    expect(selectLevel(initial, 1)).toBe(initial);
    const { board } = position(initial);
    const winning = solve(board, 0)![0]!;
    const other = board.bits.findIndex((bit, i) => bit && i !== winning);
    const won = play(initial, winning);
    expect(won.best).toEqual([1]);
    const replay = play(play(play(play(won, "reset"), other), other), winning);
    expect(position(replay)).toMatchObject({ won: true, moves: 3 });
    expect(replay.best).toEqual([1]);
    const first = play(play(replay, "reset"), other);
    const second = play(selectLevel(first, 1), levels[1]!.board.bits.indexOf(2));
    const saved = { ...second, sound: false, glow: false };
    const loaded = restore(JSON.stringify(saved));
    expect(loaded).toEqual(saved);
    expect(position(loaded)).toMatchObject({ mask: 2, moves: 1 });
    expect(position(play(loaded, "undo"))).toMatchObject({ mask: 0, moves: 0 });
    expect(position(selectLevel(loaded, 0))).toEqual(position(first));
  });

  it("awards stars relative to par, and unlocks through the final puzzle", () => {
    expect([4, 5, 6, 7].map(moves => stars(moves, 4))).toEqual([3, 2, 2, 1]);
    let game = initial;
    for (const [i, { board }] of levels.entries()) {
      game = selectLevel(game, i);
      for (const cell of solve(board, 0)!) game = play(game, cell);
      expect(position(game).won).toBe(true);
      game = restore(JSON.stringify(game));
    }
    expect(game.best).toEqual(levels.map(level => level.minimum));
    expect(selectLevel(game, levels.length)).toBe(game);
  });

  it("ignores malformed data, locked levels and illegal saved rotations", () => {
    expect(restore("{")).toEqual(initial);
    expect(restore('{"current":3,"best":[0],"runs":{"0":[-1,0]}}')).toEqual(initial);
  });
});
