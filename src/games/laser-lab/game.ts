import { levels } from "./levels";
import { trace } from "./optics";

export const storageKey = "laser-lab:v1";

export interface Progress {
  current: number;
  // Contiguous personal bests: completing level N unlocks N + 1.
  best: number[];
  // Cell histories encode the orientations, move counts and undo stacks together.
  runs: Record<number, number[]>;
  sound: boolean;
  glow: boolean;
}

export const initial: Progress = { current: 0, best: [], runs: {}, sound: true, glow: true };

export function stars(moves: number, minimum: number) {
  return moves <= minimum ? 3 : moves <= minimum + 2 ? 2 : 1;
}

export function position(game: Progress) {
  const level = levels[game.current]!;
  const history = game.runs[game.current] ?? [];
  const mask = history.reduce((mask, cell) => mask ^ level.board.bits[cell]!, 0);
  const beam = trace(level.board, mask);
  return { ...level, mask, beam, moves: history.length, won: beam.end === "target" };
}

export function selectLevel(game: Progress, current: number): Progress {
  if (!levels[current] || current > game.best.length || current === game.current) return game;
  const runs = { ...game.runs };
  if (position(game).won) delete runs[game.current];
  return { ...game, current, runs };
}

export function play(game: Progress, action: number | "undo" | "reset"): Progress {
  const { current } = game;
  const history = game.runs[current] ?? [];
  const runs = { ...game.runs };
  if (action === "reset") delete runs[current];
  else if (action === "undo") runs[current] = history.slice(0, -1);
  else {
    if (!levels[current]!.board.bits[action] || position(game).won) return game;
    runs[current] = [...history, action];
  }

  const next = { ...game, runs };
  const { won, moves } = position(next);
  if (won && moves < (game.best[current] ?? Infinity)) {
    next.best = [...game.best];
    next.best[current] = moves;
  }
  return next;
}

export function restore(raw: string | null): Progress {
  if (!raw) return initial;
  try {
    const data = JSON.parse(raw);
    const best: number[] = [];
    const runs: Progress["runs"] = {};
    for (const [i, level] of levels.entries()) {
      const history = data.runs?.[i];
      if (Array.isArray(history) && history.every(cell => Number.isInteger(cell) && level.board.bits[cell])) {
        runs[i] = history;
      }
      const score = data.best?.[i];
      if (!Number.isSafeInteger(score) || score < level.minimum) break;
      best.push(score);
    }
    const current = Number.isInteger(data.current) && levels[data.current] && data.current <= best.length
      ? data.current : 0;
    return { current, best, runs, sound: data.sound !== false, glow: data.glow !== false };
  } catch {
    return initial;
  }
}
