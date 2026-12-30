/** Shared types, tuning tables and grid helpers. Nothing here touches the DOM. */

export const SIZE = 9;
export const CELLS = SIZE * SIZE;
export const FLOORS = 5;

export type Dir = "up" | "down" | "left" | "right";
export const DIRS: Dir[] = ["up", "right", "down", "left"];
export const VECTORS: Record<Dir, readonly [number, number]> = {
  up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0],
};

export type EnemyKind = "slime" | "skeleton" | "sentinel";
export type ItemKind = "key" | "potion" | "treasure";

export interface Enemy {
  id: number;
  kind: EnemyKind;
  pos: number;
  hp: number;
  /** True when it will act after the next player action. Only slimes are ever false. */
  ready: boolean;
}

export interface Item {
  kind: ItemKind;
  pos: number;
}

/** Everything that is replaced when the player goes down a floor. */
export interface Floor {
  template: number;
  walls: boolean[];
  exit: number;
  player: number;
  enemies: Enemy[];
  items: Item[];
}

export const ENEMIES: Record<EnemyKind, { name: string; hp: number; damage: number; behavior: string }> = {
  slime: { name: "Slime", hp: 3, damage: 1, behavior: "Moves or attacks every other turn, and rests in between." },
  skeleton: { name: "Skeleton", hp: 5, damage: 3, behavior: "Chases you every turn. Attacks once it is beside you." },
  sentinel: { name: "Sentinel", hp: 6, damage: 4, behavior: "Never moves. Attacks every turn you end beside it." },
};

/** Tile in the given direction, or -1 past the edge of the board. */
export function step(pos: number, dir: Dir): number {
  const [dx, dy] = VECTORS[dir];
  const x = pos % SIZE + dx;
  const y = Math.floor(pos / SIZE) + dy;
  return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x;
}

export function neighbors(pos: number): number[] {
  return DIRS.map(dir => step(pos, dir)).filter(to => to >= 0);
}

/** Walking distance from `from` to every tile, or -1 where `blocked` tiles cut it off. */
export function distances(from: number, blocked: (pos: number) => boolean): number[] {
  const result = Array<number>(CELLS).fill(-1);
  result[from] = 0;
  const queue = [from];
  for (const pos of queue) {
    for (const next of neighbors(pos)) {
      if (result[next] !== -1 || blocked(next)) continue;
      result[next] = result[pos]! + 1;
      queue.push(next);
    }
  }
  return result;
}
