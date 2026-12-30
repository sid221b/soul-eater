"use client";

/**
 * Top-level Laser Lab screen: level select, puzzle board, controls, and
 * save-progress plumbing. The SVG board renders the grid, mirrors, emitter,
 * target and beam path from the game state in `useGame`.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LEVELS } from "../core/levels";
import type { BeamResult, Direction, Level, Mirror, Orientation, Pos } from "../core/types";
import { recordProgress, recordSolve, type LevelProgress } from "../core/save";
import { minMoves, starsForResult } from "../core/solver";
import { useGame } from "./useGame";
import { useSave } from "./useSave";
import styles from "./laser-lab.module.css";

const CELL = 60;

/** Cardinal direction to a unit vector in grid coordinates. */
const DIR_VEC: Record<Direction, { x: number; y: number }> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};

function cx(x: number) {
  return x * CELL + CELL / 2;
}
function cy(y: number) {
  return y * CELL + CELL / 2;
}

function Stars({ count }: { count: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <span key={i} data-lit={i <= count}>
          ★
        </span>
      ))}
    </span>
  );
}

function EmitterIcon({ pos, dir }: { pos: Pos; dir: Direction }) {
  const { x, y } = DIR_VEC[dir];
  const angle = Math.atan2(y, x) * (180 / Math.PI);
  return (
    <g transform={`translate(${cx(pos.x)} ${cy(pos.y)}) rotate(${angle})`}>
      <rect
        x={-CELL * 0.36}
        y={-CELL * 0.26}
        width={CELL * 0.72}
        height={CELL * 0.52}
        rx={6}
        className={styles.emitterBody}
      />
      <rect x={CELL * 0.36 - 4} y={-2} width={6} height={4} className={styles.emitterLens} />
      <circle cx={-CELL * 0.14} cy={0} r={4} className={styles.emitterLight} />
    </g>
  );
}

function TargetIcon({ pos, hit }: { pos: Pos; hit: boolean }) {
  return (
    <g transform={`translate(${cx(pos.x)} ${cy(pos.y)})`} className={hit ? styles.targetHit : styles.target}>
      <circle r={CELL * 0.33} className={styles.targetRing} />
      <circle r={CELL * 0.22} className={styles.targetRing} />
      <circle r={CELL * 0.11} className={styles.targetCore} />
    </g>
  );
}

function MirrorIcon({
  mirror,
  orientation,
  highlighted,
  selected,
  onClick,
  tabIndex,
  onFocus,
}: {
  mirror: Mirror;
  orientation: Orientation;
  highlighted: boolean;
  selected: boolean;
  onClick: () => void;
  tabIndex: number;
  onFocus: () => void;
}) {
  const pad = CELL * 0.18;
  const { x, y } = mirror.pos;
  const x1 = x * CELL + pad;
  const y1 = y * CELL + pad;
  const x2 = (x + 1) * CELL - pad;
  const y2 = (y + 1) * CELL - pad;
  const [a, b] =
    orientation === "slash"
      ? // bottom-left to top-right
        [
          { x: x1, y: y2 },
          { x: x2, y: y1 },
        ]
      : // top-left to bottom-right
        [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ];
  const label = `${mirror.fixed ? "Fixed" : "Rotatable"} mirror at column ${x + 1}, row ${
    y + 1
  }, oriented ${orientation === "slash" ? "forward slash" : "back slash"}. ${
    mirror.fixed ? "" : "Press Enter to rotate."
  }`;
  return (
    <g
      role={mirror.fixed ? "img" : "button"}
      tabIndex={tabIndex}
      aria-label={label}
      onClick={mirror.fixed ? undefined : onClick}
      onFocus={onFocus}
      onKeyDown={(e) => {
        if (mirror.fixed) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={`${styles.mirror} ${mirror.fixed ? styles.mirrorFixed : styles.mirrorRotatable} ${
        selected ? styles.mirrorSelected : ""
      } ${highlighted ? styles.mirrorHint : ""}`}
      style={{ cursor: mirror.fixed ? "default" : "pointer" }}
    >
      <rect
        x={x * CELL + 3}
        y={y * CELL + 3}
        width={CELL - 6}
        height={CELL - 6}
        rx={8}
        className={styles.mirrorSocket}
      />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={styles.mirrorSurface} strokeLinecap="round" />
      {mirror.fixed && (
        <circle
          cx={(x + 1) * CELL - 10}
          cy={y * CELL + 10}
          r={5}
          className={styles.mirrorFixedBadge}
        />
      )}
    </g>
  );
}

function BeamPath({ beam }: { beam: BeamResult }) {
  if (beam.segments.length === 0) return null;
  // Build a single polyline for the whole trace.
  const points: string[] = [];
  const first = beam.segments[0]!;
  points.push(`${cx(first.from.x)},${cy(first.from.y)}`);
  for (const seg of beam.segments) {
    points.push(`${cx(seg.to.x)},${cy(seg.to.y)}`);
  }
  const pointString = points.join(" ");
  return (
    <>
      <polyline points={pointString} className={styles.beamGlow} />
      <polyline points={pointString} className={styles.beamCore} />
    </>
  );
}

function Board({
  level,
  orientations,
  beam,
  hintTarget,
  selected,
  onRotate,
  onSelect,
}: {
  level: Level;
  orientations: Orientation[];
  beam: BeamResult;
  hintTarget: number | null;
  selected: Pos;
  onRotate: (i: number) => void;
  onSelect: (pos: Pos) => void;
}) {
  const width = level.cols * CELL;
  const height = level.rows * CELL;
  const wallSet = useMemo(() => new Set(level.walls.map((w) => `${w.x},${w.y}`)), [level.walls]);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={styles.board}
      role="application"
      aria-label={`Laser Lab level ${level.id}: ${level.name}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern id="laserGridPattern" width={CELL} height={CELL} patternUnits="userSpaceOnUse">
          <path d={`M ${CELL} 0 L 0 0 L 0 ${CELL}`} fill="none" className={styles.gridLine} />
        </pattern>
        <filter id="beamBlur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <rect width={width} height={height} className={styles.boardBg} />
      <rect width={width} height={height} fill="url(#laserGridPattern)" />

      {/* Walls */}
      {level.walls.map((w, i) => (
        <rect
          key={i}
          x={w.x * CELL + 3}
          y={w.y * CELL + 3}
          width={CELL - 6}
          height={CELL - 6}
          rx={4}
          className={styles.wall}
        />
      ))}

      {/* Selection highlight */}
      {!wallSet.has(`${selected.x},${selected.y}`) && (
        <rect
          x={selected.x * CELL + 1}
          y={selected.y * CELL + 1}
          width={CELL - 2}
          height={CELL - 2}
          rx={6}
          className={styles.selection}
        />
      )}

      {/* Beam (behind mirrors but above walls) */}
      <BeamPath beam={beam} />

      {/* Emitter */}
      <EmitterIcon pos={level.emitter.pos} dir={level.emitter.dir} />

      {/* Target */}
      <TargetIcon pos={level.target.pos} hit={beam.solved} />

      {/* Mirrors */}
      {level.mirrors.map((m, i) => (
        <MirrorIcon
          key={i}
          mirror={m}
          orientation={orientations[i]!}
          highlighted={hintTarget === i}
          selected={selected.x === m.pos.x && selected.y === m.pos.y}
          onClick={() => onRotate(i)}
          tabIndex={-1}
          onFocus={() => onSelect(m.pos)}
        />
      ))}
    </svg>
  );
}

/** Pre-render a tiny board for the level-select cards. */
function MiniBoard({ level }: { level: Level }) {
  const w = level.cols;
  const h = level.rows;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={styles.mini} aria-hidden="true">
      <rect width={w} height={h} className={styles.miniBg} />
      {level.walls.map((wall, i) => (
        <rect key={i} x={wall.x + 0.1} y={wall.y + 0.1} width={0.8} height={0.8} className={styles.miniWall} />
      ))}
      {level.mirrors.map((m, i) => (
        <line
          key={i}
          x1={m.orientation === "slash" ? m.pos.x + 0.15 : m.pos.x + 0.15}
          y1={m.orientation === "slash" ? m.pos.y + 0.85 : m.pos.y + 0.15}
          x2={m.orientation === "slash" ? m.pos.x + 0.85 : m.pos.x + 0.85}
          y2={m.orientation === "slash" ? m.pos.y + 0.15 : m.pos.y + 0.85}
          className={m.fixed ? styles.miniMirrorFixed : styles.miniMirror}
          strokeLinecap="round"
        />
      ))}
      <circle cx={level.emitter.pos.x + 0.5} cy={level.emitter.pos.y + 0.5} r={0.22} className={styles.miniEmitter} />
      <circle cx={level.target.pos.x + 0.5} cy={level.target.pos.y + 0.5} r={0.3} className={styles.miniTarget} />
    </svg>
  );
}

export function LaserLab() {
  const { save, issue, update } = useSave();
  const [index, setIndex] = useState<number | null>(null);

  const handleProgressChange = useCallback(
    (progress: LevelProgress | null) => {
      if (index === null) return;
      update((s) => recordProgress(s, index, progress));
    },
    [index, update],
  );

  const handleSolve = useCallback(
    (moves: number) => {
      if (index === null) return;
      const min = minMovesCache(LEVELS[index]!);
      const stars = starsForResult(min, moves);
      // `starsForResult` only returns 0 when `moves` is impossible — a solve
      // always lands in the 1/2/3 range, but guard explicitly for the type.
      if (stars === 0) return;
      update((s) => recordSolve(s, index, moves, stars));
    },
    [index, update],
  );

  if (index === null) {
    return (
      <LevelSelect
        save={save}
        issue={issue}
        onOpen={(i) => setIndex(i)}
        onReset={() =>
          update((s) => ({
            ...s,
            bests: s.bests.map(() => null),
            progress: s.progress.map(() => null),
            unlocked: 1,
          }))
        }
      />
    );
  }

  const level = LEVELS[index]!;
  return (
    <PuzzleScreen
      key={level.id}
      level={level}
      progress={save.progress[index] ?? null}
      best={save.bests[index] ?? null}
      onProgressChange={handleProgressChange}
      onSolve={handleSolve}
      onNext={index + 1 < LEVELS.length && index + 1 < save.unlocked ? () => setIndex(index + 1) : undefined}
      onBack={() => setIndex(null)}
    />
  );
}

/** Memoize per-level solver results since the levels array is static. */
const _minCache = new Map<number, number>();
function minMovesCache(level: Level): number {
  const cached = _minCache.get(level.id);
  if (cached !== undefined) return cached;
  const m = minMoves(level) ?? 0;
  _minCache.set(level.id, m);
  return m;
}

function LevelSelect({
  save,
  issue,
  onOpen,
  onReset,
}: {
  save: import("../core/save").Save;
  issue: import("../core/save").SaveIssue;
  onOpen: (index: number) => void;
  onReset: () => void;
}) {
  const totalStars = save.bests.reduce((sum, b) => sum + (b?.stars ?? 0), 0);
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/#games" className={styles.back}>
          ← All games
        </Link>
        <h1 className={styles.title}>
          <span className={styles.titleMark}>⌬</span> Laser Lab
        </h1>
        <div className={styles.headerSpacer}>
          <span className={styles.totalStars} title="Total stars earned">
            ★ {totalStars} / {LEVELS.length * 3}
          </span>
        </div>
      </header>

      {issue === "corrupt" && (
        <p role="status" className={styles.notice}>
          Saved data was unreadable. Progress has been reset — your settings are preserved.
        </p>
      )}
      {issue === "unavailable" && (
        <p role="status" className={styles.notice}>
          Browser storage is blocked, so progress will not be saved between sessions.
        </p>
      )}

      <p className={styles.intro}>
        Rotate the diagonal mirrors to guide the laser beam from the emitter to the target. Fixed
        mirrors (◆) cannot be turned. Earn three stars by solving each lab in the minimum number
        of rotations.
      </p>

      <ul className={styles.grid}>
        {LEVELS.map((level, i) => {
          const locked = i >= save.unlocked;
          const best = save.bests[i];
          return (
            <li key={level.id} className={styles.card}>
              <button
                type="button"
                className={styles.cardButton}
                disabled={locked}
                onClick={() => onOpen(i)}
                aria-label={
                  locked
                    ? `${level.name} locked. Finish the previous level to unlock.`
                    : `Open ${level.name}`
                }
              >
                <div className={styles.cardArt}>
                  <MiniBoard level={level} />
                  <b className={styles.cardNumber}>{String(level.id).padStart(2, "0")}</b>
                  {locked && <i className={styles.cardLock}>🔒</i>}
                  {best && <Stars count={best.stars} />}
                </div>
                <div className={styles.cardInfo}>
                  <strong>{level.name}</strong>
                  <span>
                    {best ? `Best · ${best.moves} moves` : locked ? "Locked" : "Not solved"}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <footer className={styles.footer}>
        <button type="button" onClick={onReset} className={styles.resetAll}>
          Reset all progress
        </button>
        <p>Progress is stored in this browser only. Clearing browser data erases it.</p>
      </footer>
    </main>
  );
}

function PuzzleScreen({
  level,
  progress,
  best,
  onProgressChange,
  onSolve,
  onNext,
  onBack,
}: {
  level: Level;
  progress: LevelProgress | null;
  best: import("../core/save").LevelBest | null;
  onProgressChange: (progress: LevelProgress | null) => void;
  onSolve: (moves: number) => void;
  onNext: (() => void) | undefined;
  onBack: () => void;
}) {
  const game = useGame({ level, progress, onProgressChange, onSolve });
  const [showSolved, setShowSolved] = useState(false);

  useEffect(() => {
    if (game.solved) setShowSolved(true);
  }, [game.solved]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (showSolved) return;
      if (e.target instanceof HTMLElement && ["BUTTON", "A"].includes(e.target.tagName)) {
        // Let focused buttons handle their own Enter/Space.
        if (e.key === "Enter" || e.key === " ") return;
      }
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          game.moveSelection(0, -1);
          return;
        case "ArrowDown":
          e.preventDefault();
          game.moveSelection(0, 1);
          return;
        case "ArrowLeft":
          e.preventDefault();
          game.moveSelection(-1, 0);
          return;
        case "ArrowRight":
          e.preventDefault();
          game.moveSelection(1, 0);
          return;
        case "Enter":
        case " ": {
          const idx = level.mirrors.findIndex(
            (m) => m.pos.x === game.selected.x && m.pos.y === game.selected.y,
          );
          if (idx >= 0) {
            e.preventDefault();
            game.rotate(idx);
          }
          return;
        }
        case "r":
        case "R":
          e.preventDefault();
          game.reset();
          return;
        case "z":
        case "Z":
          e.preventDefault();
          game.undo();
          return;
        case "h":
        case "H":
          e.preventDefault();
          game.requestHint();
          return;
        case "Escape":
          e.preventDefault();
          onBack();
          return;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, level, onBack, showSolved]);

  const endLabel: Record<BeamResult["endReason"], string> = {
    target: "Beam reaches the target",
    bounds: "Beam exits the grid",
    wall: "Beam blocked by a wall",
    loop: "Beam caught in a loop",
    emitter: "Beam returns to the emitter",
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" onClick={onBack} className={styles.back} aria-label="Back to levels">
          ← Levels
        </button>
        <h1 className={styles.title}>
          <small>{String(level.id).padStart(2, "0")}</small> {level.name}
        </h1>
        <div className={styles.headerSpacer}>
          <span className={styles.min}>Par {game.min ?? "?"}</span>
        </div>
      </header>

      <div className={styles.hud}>
        <div className={styles.statusCol}>
          <span className={styles.moves} aria-live="polite">
            Moves <strong>{game.moveCount}</strong>
          </span>
          <span className={styles.beamStatus} aria-live="polite">
            {endLabel[game.beam.endReason]}
          </span>
        </div>
        <div className={styles.bestCol}>
          {best ? (
            <>
              <Stars count={best.stars} />
              <span>Best · {best.moves}</span>
            </>
          ) : (
            <span className={styles.nobest}>No record yet</span>
          )}
        </div>
      </div>

      <div className={styles.stage}>
        <Board
          level={level}
          orientations={game.orientations}
          beam={game.beam}
          hintTarget={game.hintTarget}
          selected={game.selected}
          onRotate={game.rotate}
          onSelect={game.setSelected}
        />
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          onClick={game.reset}
          className={styles.controlButton}
          aria-label="Reset level (R)"
        >
          <span aria-hidden="true">↺</span> Reset
        </button>
        <button
          type="button"
          onClick={game.undo}
          disabled={!game.canUndo}
          className={styles.controlButton}
          aria-label="Undo (Z)"
        >
          <span aria-hidden="true">↶</span> Undo
        </button>
        <button
          type="button"
          onClick={game.requestHint}
          className={styles.controlButton}
          aria-label="Hint (H)"
        >
          <span aria-hidden="true">💡</span> Hint
        </button>
      </div>

      {game.hintTarget !== null && (
        <p role="status" className={styles.hintNotice}>
          {game.hintSuggestsReset
            ? "You've gone off the best path. Consider resetting, or rotate the highlighted mirror."
            : "Try rotating the highlighted mirror next."}
        </p>
      )}

      <p className={styles.keys} aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd>
          <kbd>←</kbd>
          <kbd>→</kbd> Move
        </span>
        <span>
          <kbd>Enter</kbd> / <kbd>Space</kbd> Rotate
        </span>
        <span>
          <kbd>Z</kbd> Undo
        </span>
        <span>
          <kbd>R</kbd> Reset
        </span>
        <span>
          <kbd>H</kbd> Hint
        </span>
        <span>
          <kbd>Esc</kbd> Levels
        </span>
      </p>

      {showSolved && (
        <div className={styles.overlay} role="dialog" aria-label="Level complete">
          <div className={styles.overlayPanel}>
            <small>
              {String(level.id).padStart(2, "0")} · {level.name}
            </small>
            <h2>Beam acquired</h2>
            <Stars count={starsForResult(game.min ?? 0, game.moveCount)} />
            <p>
              Solved in <strong>{game.moveCount}</strong> move{game.moveCount === 1 ? "" : "s"}
              {game.min !== null && ` · par ${game.min}`}
            </p>
            <div className={styles.overlayActions}>
              {onNext && (
                <button
                  type="button"
                  className={styles.primary}
                  onClick={() => {
                    setShowSolved(false);
                    onNext();
                  }}
                >
                  Next level →
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowSolved(false);
                  game.reset();
                }}
              >
                Replay
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSolved(false);
                  onBack();
                }}
              >
                Level select
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
