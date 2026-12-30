import { INTRO_TIME, SPAWN, WIN_SECONDS } from "./config";
import { random } from "./rng";
import type { Arena, Edge, EnemyKind, SimState, Vec } from "./types";

export interface Difficulty {
  spawnInterval: number;
  /** Maximum enemies plus pending warnings. */
  cap: number;
  chaserSpeed: number;
  drifterSpeed: number;
  windup: number;
}

/** Ramps over the three-minute run, then keeps climbing slowly toward fixed limits in endless. */
export function difficultyAt(time: number): Difficulty {
  const t = Math.min(time / WIN_SECONDS, 1);
  const extra = Math.max(0, time - WIN_SECONDS);
  return {
    spawnInterval: Math.max(0.6, 2.2 - 1.25 * t - extra * 0.0015),
    cap: Math.min(SPAWN.hardCap, Math.floor(4 + time / 12)),
    chaserSpeed: Math.min(175, 95 + 45 * t + extra * 0.12),
    drifterSpeed: Math.min(230, 135 + 50 * t + extra * 0.15),
    windup: Math.max(0.6, 0.95 - 0.17 * t - extra * 0.0006),
  };
}

/** A type's first appearance is guaranteed when it unlocks; after that the mix is weighted. */
export function pickKind(state: SimState): EnemyKind {
  for (const kind of ["chaser", "drifter", "charger"] as const) {
    if (state.time >= INTRO_TIME[kind] && !state.introduced[kind]) return kind;
  }
  const weights: [EnemyKind, number][] = [
    ["chaser", 1],
    ["drifter", state.introduced.drifter ? 0.9 : 0],
    ["charger", state.introduced.charger ? 0.7 : 0],
  ];
  let roll = random(state) * weights.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, weight] of weights) {
    roll -= weight;
    if (roll < 0) return kind;
  }
  return "chaser";
}

const EDGE_INSET = 18;

function edgePoint(arena: Arena, edge: Edge, along: number): Vec {
  const x = EDGE_INSET + along * (arena.w - EDGE_INSET * 2);
  const y = EDGE_INSET + along * (arena.h - EDGE_INSET * 2);
  switch (edge) {
    case "top":
      return { x, y: EDGE_INSET };
    case "bottom":
      return { x, y: arena.h - EDGE_INSET };
    case "left":
      return { x: EDGE_INSET, y };
    case "right":
      return { x: arena.w - EDGE_INSET, y };
  }
}

const EDGES: readonly Edge[] = ["top", "right", "bottom", "left"];

/** Picks an edge position at a safe distance from the player, avoiding other markers. */
export function pickSpawnPoint(state: SimState): Vec & { edge: Edge } {
  const { player, arena } = state;
  let farthest = { x: 0, y: 0, edge: "top" as Edge };
  let farthestDistance = -1;
  for (let attempt = 0; attempt < 12; attempt++) {
    const edge = EDGES[Math.floor(random(state) * 4)]!;
    const point = edgePoint(arena, edge, random(state));
    const distance = Math.hypot(point.x - player.x, point.y - player.y);
    const crowded = state.warnings.some((w) => Math.hypot(w.x - point.x, w.y - point.y) < 70);
    if (distance >= SPAWN.minDistance && !crowded) return { ...point, edge };
    if (distance > farthestDistance) {
      farthest = { ...point, edge };
      farthestDistance = distance;
    }
  }
  if (farthestDistance >= SPAWN.minDistance) return farthest;
  // The far corner is always beyond minDistance, because the arena is over twice that wide.
  const edge: Edge = player.y > arena.h / 2 ? "top" : "bottom";
  return { ...edgePoint(arena, edge, player.x > arena.w / 2 ? 0 : 1), edge };
}
