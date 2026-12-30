import { PLAYER, TICK_RATE } from "./config";
import { dashEndPoint } from "./enemies";
import { chooseUpgrade, createSim, stepSim } from "./simulation";
import type { Arena, SimState, Vec } from "./types";

const DIRECTIONS: Vec[] = [{ x: 0, y: 0 }];
for (let i = 0; i < 16; i++) {
  const angle = (i / 16) * Math.PI * 2;
  DIRECTIONS.push({ x: Math.cos(angle), y: Math.sin(angle) });
}

const WARM_UP_SECONDS = 50;

/** A self-playing run, already far enough in that the arena is busy. */
export function createDemoSim(arena: Arena, seed: number): SimState {
  const state = createSim({ mode: "endless", arena, seed });
  while (state.time < WARM_UP_SECONDS) {
    stepSim(state, botInput(state));
    if (state.phase === "upgrade") chooseUpgrade(state, state.offers[0]!);
    // A demo never ends during warm-up.
    state.player.hp = state.player.maxHp;
    if (state.phase === "lost") state.phase = "playing";
  }
  state.events = [];
  return state;
}

/** Steers the demo ship behind the title screen. Also used to sanity-check difficulty in tests. */
export function botInput(state: SimState): Vec {
  let best = DIRECTIONS[0]!;
  let bestScore = -Infinity;
  for (const direction of DIRECTIONS) {
    const score = scoreDirection(state, direction);
    if (score > bestScore) {
      bestScore = score;
      best = direction;
    }
  }
  return best;
}

function scoreDirection(state: SimState, direction: Vec): number {
  const { player, arena } = state;
  let score = 0;
  for (const ahead of [0.15, 0.35, 0.6]) {
    const x = clamp(player.x + direction.x * PLAYER.speed * ahead, 14, arena.w - 14);
    const y = clamp(player.y + direction.y * PLAYER.speed * ahead, 14, arena.h - 14);
    for (const enemy of state.enemies) {
      if (enemy.leaving > 0) continue;
      const ex = enemy.x + (enemy.kind === "charger" ? 0 : enemy.vx * ahead);
      const ey = enemy.y + (enemy.kind === "charger" ? 0 : enemy.vy * ahead);
      let gap = Math.hypot(ex - x, ey - y);
      if (enemy.state === "windup" || enemy.state === "dash") {
        gap = Math.min(gap, segmentDistance(x, y, enemy, dashEndPoint(enemy, arena)));
      }
      gap -= enemy.radius + PLAYER.radius;
      if (gap < 90) score -= ((90 - gap) / 90) ** 2 * 6;
      if (gap < 8) score -= 12;
    }
    for (const warning of state.warnings) {
      const gap = Math.hypot(warning.x - x, warning.y - y);
      if (gap < 120) score -= (120 - gap) / 60;
    }
    const wall = Math.min(x, y, arena.w - x, arena.h - y);
    if (wall < 40) score -= (40 - wall) / 40;
  }
  let nearest = Infinity;
  for (const orb of state.orbs) {
    const ox = player.x + direction.x * 60 - orb.x;
    const oy = player.y + direction.y * 60 - orb.y;
    nearest = Math.min(nearest, Math.hypot(ox, oy));
  }
  if (nearest < Infinity) score -= nearest / 90;
  return score;
}

function segmentDistance(x: number, y: number, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy || 1;
  const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / lengthSquared, 0, 1);
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
