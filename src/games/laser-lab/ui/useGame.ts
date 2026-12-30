"use client";

/**
 * React state for a single Laser Lab puzzle.
 *
 * Owns the mirror orientations, the undo stack of player rotations, and
 * the derived beam trace. Rotating a mirror recomputes the beam immediately
 * so the SVG update happens in the same render.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  canRotate,
  initialOrientations,
  rotateAt,
  traceBeam,
} from "../core/engine";
import type { BeamResult, Level, Orientation, Pos } from "../core/types";
import { minMoves, nextHint, type Hint } from "../core/solver";
import type { LevelProgress } from "../core/save";

export interface GameState {
  level: Level;
  orientations: Orientation[];
  moveCount: number;
  canUndo: boolean;
  beam: BeamResult;
  solved: boolean;
  min: number | null;
  hint: Hint | null;
  rotate: (mirrorIndex: number) => void;
  undo: () => void;
  reset: () => void;
  requestHint: () => void;
  hintTarget: number | null;
  hintSuggestsReset: boolean;
  selected: Pos;
  moveSelection: (dx: number, dy: number) => void;
  setSelected: (pos: Pos) => void;
}

/**
 * Build the initial orientations array from either a saved in-progress
 * record or the level's declared starting orientations.
 */
function initialFrom(level: Level, progress: LevelProgress | null): Orientation[] {
  if (progress && progress.orientations.length === level.mirrors.length) {
    // Honor fixed mirrors in case a save predates a fix mirror edit.
    return level.mirrors.map((m, i) => (m.fixed ? m.orientation : progress.orientations[i]!));
  }
  return initialOrientations(level);
}

export interface UseGameOptions {
  level: Level;
  progress: LevelProgress | null;
  onProgressChange?: (progress: LevelProgress | null) => void;
  onSolve?: (moveCount: number) => void;
}

export function useGame({ level, progress, onProgressChange, onSolve }: UseGameOptions): GameState {
  // Replace state when the level changes.
  const [orientations, setOrientations] = useState<Orientation[]>(() => initialFrom(level, progress));
  const [history, setHistory] = useState<number[]>(() => (progress?.moveCount ? [] : []));
  const [moveCount, setMoveCount] = useState<number>(progress?.moveCount ?? 0);
  const [hintTarget, setHintTarget] = useState<number | null>(null);
  const [selected, setSelected] = useState<Pos>(() => ({ ...level.emitter.pos }));

  // Reset state when a new level is picked up.
  useEffect(() => {
    setOrientations(initialFrom(level, progress));
    setHistory([]);
    setMoveCount(progress?.moveCount ?? 0);
    setHintTarget(null);
    setSelected({ ...level.emitter.pos });
    // Intentionally depend only on level.id and progress: a new level or a
    // deliberate reset (progress set to null) triggers the reinitialization.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level.id]);

  const beam = useMemo(() => traceBeam(level, orientations), [level, orientations]);
  const min = useMemo(() => minMoves(level), [level]);
  const hint = useMemo<Hint | null>(() => {
    const rotatable: number[] = [];
    level.mirrors.forEach((m, i) => {
      if (!m.fixed) rotatable.push(i);
    });
    let mask = 0;
    rotatable.forEach((idx, bit) => {
      if (orientations[idx] !== level.mirrors[idx]!.orientation) {
        mask |= 1 << bit;
      }
    });
    return nextHint(level, mask);
  }, [level, orientations]);
  const solved = beam.solved;
  // Suggest a reset when staying on the current path costs more than two
  // extra rotations compared to solving from scratch — the hint is still
  // available from here, but the puzzle is faster from the reset state.
  const hintSuggestsReset =
    min !== null && hint !== null && hint.remaining + moveCount > min + 2;

  const rotate = useCallback(
    (mirrorIndex: number) => {
      if (solved) return;
      if (!canRotate(level, mirrorIndex)) return;
      const next = rotateAt(level, orientations, mirrorIndex);
      setOrientations(next);
      setHistory((h) => [...h, mirrorIndex]);
      const newCount = moveCount + 1;
      setMoveCount(newCount);
      setHintTarget(null);
      const trace = traceBeam(level, next);
      if (trace.solved) {
        onSolve?.(newCount);
        onProgressChange?.(null);
      } else {
        onProgressChange?.({ orientations: next, moveCount: newCount });
      }
    },
    [level, orientations, moveCount, solved, onSolve, onProgressChange],
  );

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const last = history[history.length - 1]!;
    const next = rotateAt(level, orientations, last);
    setOrientations(next);
    setHistory((h) => h.slice(0, -1));
    const newCount = Math.max(0, moveCount - 1);
    setMoveCount(newCount);
    setHintTarget(null);
    if (newCount === 0) {
      onProgressChange?.(null);
    } else {
      onProgressChange?.({ orientations: next, moveCount: newCount });
    }
  }, [history, level, orientations, moveCount, onProgressChange]);

  const reset = useCallback(() => {
    const next = initialOrientations(level);
    setOrientations(next);
    setHistory([]);
    setMoveCount(0);
    setHintTarget(null);
    onProgressChange?.(null);
  }, [level, onProgressChange]);

  const requestHint = useCallback(() => {
    if (!hint) {
      setHintTarget(null);
      return;
    }
    setHintTarget(hint.mirrorIndex);
    const mirror = level.mirrors[hint.mirrorIndex];
    if (mirror) setSelected({ ...mirror.pos });
  }, [hint, level]);

  const moveSelection = useCallback(
    (dx: number, dy: number) => {
      setSelected((cur) => {
        const nx = Math.min(level.cols - 1, Math.max(0, cur.x + dx));
        const ny = Math.min(level.rows - 1, Math.max(0, cur.y + dy));
        return { x: nx, y: ny };
      });
    },
    [level.cols, level.rows],
  );

  return {
    level,
    orientations,
    moveCount,
    canUndo: history.length > 0,
    beam,
    solved,
    min,
    hint,
    rotate,
    undo,
    reset,
    requestHint,
    hintTarget,
    hintSuggestsReset,
    selected,
    moveSelection,
    setSelected,
  };
}
