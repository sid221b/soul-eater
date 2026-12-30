export type Direction = "^" | ">" | "v" | "<";
export type Diagonal = "/" | "\\";
export type Tile = "." | "#" | "T" | Direction | Diagonal | "A" | "B";

export interface Board {
  width: number;
  height: number;
  tiles: Tile[];
  source: number;
  direction: Direction;
  // One bit per movable mirror. A set bit means rotated from its authored angle.
  bits: number[];
  mirrorCount: number;
}

export const step: Record<Direction, [number, number]> = {
  "^": [0, -1], ">": [1, 0], v: [0, 1], "<": [-1, 0],
};

const reflection: Record<Diagonal, Record<Direction, Direction>> = {
  "/": { "^": ">", ">": "^", v: "<", "<": "v" },
  "\\": { "^": "<", ">": "v", v: ">", "<": "^" },
};

export function parseBoard(layout: string): Board {
  const rows = layout.trim().split(/\s+/);
  const width = rows[0]!.length;
  const cells = rows.join("");
  if (!width || rows.some(row => row.length !== width) || /[^.#T^>v</\\AB]/.test(cells)
    || cells.match(/[<>^v]/g)?.length !== 1 || cells.match(/T/g)?.length !== 1) {
    throw new Error(`Invalid laser board: ${layout}`);
  }
  const tiles = [...cells] as Tile[];
  const source = tiles.findIndex(tile => tile in step);
  let mirrorCount = 0;
  const bits = tiles.map(tile => tile === "/" || tile === "\\" ? 1 << mirrorCount++ : 0);
  if (mirrorCount > 30) throw new Error("Too many movable mirrors");
  return { width, height: rows.length, tiles, source, direction: tiles[source] as Direction, bits, mirrorCount };
}

export function angle(board: Board, mask: number, cell: number): Diagonal | null {
  const tile = board.tiles[cell];
  if (tile === "A") return "/";
  if (tile === "B") return "\\";
  if (tile !== "/" && tile !== "\\") return null;
  if (!(mask & board.bits[cell]!)) return tile;
  return tile === "/" ? "\\" : "/";
}

export interface Beam {
  end: "target" | "wall" | "exit" | "loop";
  points: [number, number][];
  mirrors: number[];
}

export function trace(board: Board, mask: number): Beam {
  const { width, height, source, tiles } = board;
  let x = source % width + 0.5;
  let y = Math.floor(source / width) + 0.5;
  let direction = board.direction;
  const points: Beam["points"] = [[x, y]];
  const mirrors: number[] = [];
  const visited = new Set<string>();

  while (true) {
    const key = `${x},${y},${direction}`;
    if (visited.has(key)) {
      points.push([x, y]);
      return { points, mirrors, end: "loop" };
    }
    visited.add(key);
    const [dx, dy] = step[direction];
    x += dx;
    y += dy;
    const cell = Math.floor(y) * width + Math.floor(x);
    const outside = x < 0 || x >= width || y < 0 || y >= height;
    if (outside || tiles[cell] === "#") {
      points.push([x - dx / 2, y - dy / 2]);
      return { points, mirrors, end: outside ? "exit" : "wall" };
    }
    if (tiles[cell] === "T") {
      points.push([x, y]);
      return { points, mirrors, end: "target" };
    }
    const diagonal = angle(board, mask, cell);
    if (diagonal) {
      points.push([x, y]);
      mirrors.push(cell);
      direction = reflection[diagonal][direction];
    }
  }
}

// A solution must flip at least one mirror on the current path. Flips commute,
// so one of those flips can always come first on a shortest solution.
export function solve(board: Board, start: number): number[] | null {
  const queue = [{ mask: start, moves: [] as number[] }];
  const seen = new Set([start]);
  for (const state of queue) {
    const beam = trace(board, state.mask);
    if (beam.end === "target") return state.moves;
    for (const cell of beam.mirrors) {
      const mask = state.mask ^ board.bits[cell]!;
      if (seen.has(mask)) continue;
      seen.add(mask);
      queue.push({ mask, moves: [...state.moves, cell] });
    }
  }
  return null;
}
