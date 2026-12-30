import { describe, expect, it } from "vitest";
import {
  adjacent, gameOver, legal, MAX_LEVEL, newGarden, objective, play, SIZE, TRACKS, undo,
} from "@/games/merge-garden/game";
import { restore } from "@/games/merge-garden/save";

function pair(level: number) {
  const game = newGarden(42);
  game.current.board = Array(SIZE * SIZE).fill(0);
  game.current.board[12] = game.current.board[13] = level;
  game.current.discovered = Math.max(3, level);
  return game;
}

describe("garden turns", () => {
  it("allows exactly four directions and does not wrap rows or leave the board", () => {
    const neighbors = (from: number) => Array.from({ length: 35 }, (_, i) => i - 5)
      .filter(to => adjacent(from, to));
    expect(neighbors(12)).toEqual([7, 11, 13, 17]);
    expect(neighbors(4)).toEqual([3, 9]);
    expect(neighbors(20)).toEqual([15, 21]);
    expect(neighbors(-1)).toEqual([]);
    expect(adjacent(1.5, 2.5)).toBe(false);
  });

  it("rejects empty sources, self, diagonals, distance, row wrap and mismatches without consuming undo or RNG", () => {
    const game = play(newGarden(42), 8, 9)!.game;
    const before = structuredClone(game);
    for (const [from, to] of [[1, 0], [0, 0], [0, 6], [0, 2], [4, 5], [5, 6], [0, -1]] as const) {
      expect(play(game, from, to)).toBeNull();
    }
    expect(game).toEqual(before);
  });

  it("moves without points and spawns one seedling, including a possible refill of the source", () => {
    const game = pair(2);
    const result = play(game, 12, 7)!;
    const expected = Array(25).fill(0);
    expected[7] = expected[13] = 2;
    expected[result.spawned] = 1;
    expect(result.game.current.board).toEqual(expected);
    expect(result.game.current.rng).toBe(1083814273);
    expect(result.game.current.goals).toEqual(game.current.goals);
    expect(result.game.current.score).toBe(0);
    game.current.board.fill(2);
    game.current.board[7] = 0;
    expect(play(game, 12, 7)!.spawned).toBe(12);
  });

  it("merges into the destination at each level and increases the base award", () => {
    let previous = 0;
    for (let level = 1; level < MAX_LEVEL; level++) {
      const { game, points, spawned, bonus } = play(pair(level), 12, 13)!;
      expect(game.current.board.filter(Boolean)).toHaveLength(2);
      expect(game.current.board[13]).toBe(level + 1);
      expect(game.current.board[spawned]).toBe(1);
      expect(game.current.score).toBe(points + bonus);
      expect(game.current.best).toBe(game.current.score);
      expect(points).toBeGreaterThan(previous);
      previous = points;
    }
  });

  it("permits maximum trees to move, never to merge", () => {
    const game = pair(MAX_LEVEL);
    expect(play(game, 12, 13)).toBeNull();
    expect(legal(game.current.board, 13, 14)).toBe(true);
  });

  it("checks actual moves on a full board, including the final row and column", () => {
    const game = newGarden(3);
    const board = Array.from({ length: 25 }, (_, i) => (i % 2) + 1);
    game.current.board = board;
    expect(gameOver(board)).toBe(true);
    board[24] = 2;
    expect(gameOver(board)).toBe(false);
    const result = play(game, 24, 19)!;
    expect(result.spawned).toBe(24);
    expect(result.game.current.board[19]).toBe(3);
    expect(gameOver(result.game.current.board)).toBe(true);
    board.fill(MAX_LEVEL);
    expect(gameOver(board)).toBe(true);
    board[0] = 0;
    expect(gameOver(board)).toBe(false);
  });
});

describe("garden goals and persistence", () => {
  it("awards and replaces all three goals on the same turn, without counting bonuses as merges", () => {
    const game = pair(3);
    game.current.goals.merge.progress = 9;
    game.current.goals.points.progress = 60;
    const turn = play(game, 12, 13)!;
    expect(turn.bonus).toBe(150);
    expect(turn.game.current.score).toBe(190);
    expect(turn.game.current.discovered).toBe(4);
    for (const track of TRACKS) {
      expect(turn.game.current.goals[track]).toEqual({ tier: 1, progress: 0 });
      for (let tier = 1; tier <= 15; tier++) {
        const current = objective(track, tier);
        const previous = objective(track, tier - 1);
        expect(current.level).toBeLessThanOrEqual(MAX_LEVEL);
        expect(current.level > previous.level || current.target > previous.target).toBe(true);
      }
    }
    expect(undo(turn.game)).toEqual(game);
  });

  it("carries collection, best, settings and unfinished goals into a fresh garden", () => {
    const { game } = play(pair(3), 12, 13)!;
    game.settings.numbers = false;
    const fresh = newGarden(99, game);
    expect(fresh.current).toEqual({
      ...game.current, board: newGarden(99).current.board, score: 0, rng: 99,
    });
    expect(fresh.current.goals.points.progress).toBe(40);
    expect(fresh.settings.numbers).toBe(false);
    expect(fresh.undo).toBeNull();
  });

  it("keeps the board and undo history when loading a save from before sound effects", () => {
    const game = play(pair(3), 12, 13)!.game;
    const legacy = JSON.stringify({ ...game, settings: { motion: true, numbers: true } });
    expect(restore(legacy)).toStrictEqual(game);
    expect(game.settings.sound).toBe(true);
  });

  it("restores every field, undoes only one turn and exactly replays the random spawn", () => {
    const first = play(newGarden(0xffffffff), 0, 5)!.game;
    const turn = play(first, 8, 9)!;
    turn.game.settings = { numbers: false, motion: false, sound: false };
    const saved = JSON.stringify(turn.game);
    const loaded = restore(saved)!;
    expect(loaded).toStrictEqual(turn.game);
    expect(JSON.stringify(loaded)).toBe(saved);
    const back = undo(loaded);
    expect(back).toEqual({ ...first, undo: null, settings: loaded.settings });
    expect(undo(back)).toBe(back);
    expect(play(back, 8, 9)).toEqual(turn);
  });

  it("rejects broken current or undo snapshots and invalid generator or goal states", () => {
    const game = play(pair(2), 12, 13)!.game;
    expect(restore("{")).toBeNull();
    expect(restore(null)).toBeNull();
    for (const damage of [{ rng: 2 ** 32 }, { board: [0] }, { board: Array(25).fill(9) }, { goals: {} }]) {
      for (const key of ["current", "undo"] as const) {
        expect(restore(JSON.stringify({ ...game, [key]: { ...game[key], ...damage } }))).toBeNull();
      }
    }
  });
});
