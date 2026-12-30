import { useEffect, useRef, useState } from "react";
import { Artwork } from "./Artwork";
import { angle, type Board as Grid, type Beam } from "./optics";
import styles from "./lab.module.css";

const arrows: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function description(board: Grid, mask: number, cell: number) {
  const tile = board.tiles[cell]!;
  const mirror = angle(board, mask, cell);
  if (mirror) {
    const type = board.bits[cell] ? "Mirror" : "Fixed mirror";
    return `${type}, ${mirror === "/" ? "slash" : "backslash"}`;
  }
  if (tile === "#") return "Wall";
  if (tile === ".") return "Empty";
  if (tile === "T") return "Target";
  return `Emitter facing ${{ ">": "right", "<": "left", "^": "up", v: "down" }[board.direction]}`;
}

export function Board({ board, beam, mask, glow, hint, rotate }: {
  board: Grid; beam: Beam; mask: number; glow: boolean;
  hint: number | null; rotate: (cell: number) => void;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState(board.bits.findIndex(Boolean));
  const { width, height } = board;

  useEffect(() => {
    if (hint !== null) grid.current?.querySelectorAll("button")[hint]?.focus({ preventScroll: true });
  }, [hint]);

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      const delta = arrows[event.key];
      if (!delta || event.metaKey || event.altKey || event.ctrlKey || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      const x = cursor % width + delta[0];
      const y = Math.floor(cursor / width) + delta[1];
      const inside = x >= 0 && x < width && y >= 0 && y < height;
      const next = inside && grid.current?.contains(document.activeElement) ? y * width + x : cursor;
      grid.current?.querySelectorAll("button")[next]?.focus();
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [width, height, cursor]);

  return (
    <div className={styles.frame}>
      <div className={styles.field}>
        <Artwork board={board} mask={mask} beam={beam} glow={glow} />
        <div ref={grid} className={styles.cells} role="group" aria-label="Laser board. Arrow keys to move, Enter or Space to rotate."
          style={{ gridTemplateColumns: `repeat(${width}, 1fr)`, gridTemplateRows: `repeat(${height}, 1fr)` }}>
          {board.tiles.map((_, cell) => {
            const name = description(board, mask, cell);
            const movable = !!board.bits[cell] && beam.end !== "target";
            return (
              <button key={cell} type="button" tabIndex={cursor === cell ? 0 : -1}
                aria-disabled={!movable} data-hint={hint === cell}
                aria-label={`Row ${Math.floor(cell / width) + 1}, column ${cell % width + 1}. ${name}${hint === cell ? ". Rotate this mirror" : ""}`}
                onFocus={() => setCursor(cell)}
                onClick={() => { if (movable) rotate(cell); }} />
            );
          })}
        </div>
      </div>
    </div>
  );
}
