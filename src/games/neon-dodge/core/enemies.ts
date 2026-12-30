import { CHARGER, CHASER, DRIFTER, DT, LEAVING_TIME, SPAWN } from "./config";
import { difficultyAt } from "./director";
import { randomRange } from "./rng";
import type { Arena, Enemy, SimState, Vec, Warning } from "./types";

const RADIUS = { chaser: CHASER.radius, charger: CHARGER.radius, drifter: DRIFTER.radius };

export function isHarmful(enemy: Enemy): boolean {
  return enemy.entering <= 0 && enemy.leaving <= 0;
}

export function createEnemy(state: SimState, warning: Warning): Enemy {
  const enemy: Enemy = {
    id: warning.id,
    kind: warning.kind,
    x: warning.x,
    y: warning.y,
    px: warning.x,
    py: warning.y,
    vx: 0,
    vy: 0,
    radius: RADIUS[warning.kind],
    angle: Math.atan2(state.player.y - warning.y, state.player.x - warning.x),
    entering: SPAWN.entering,
    life: warning.kind === "chaser" ? CHASER.life : warning.kind === "drifter" ? DRIFTER.life : 60,
    leaving: 0,
    stun: 0,
    kx: 0,
    ky: 0,
    state: "roam",
    stateTime: CHARGER.roamTime,
    stateTotal: CHARGER.roamTime,
    dashesLeft: CHARGER.dashes,
    dirX: 0,
    dirY: 0,
  };
  if (enemy.kind === "drifter") {
    // Head inward at a slant so the path crosses the arena instead of hugging a wall.
    const inward = { top: Math.PI / 2, bottom: -Math.PI / 2, left: 0, right: Math.PI }[warning.edge];
    const slant = randomRange(state, 0.3, 0.95) * (randomRange(state, 0, 1) < 0.5 ? -1 : 1);
    const speed = difficultyAt(state.time).drifterSpeed;
    enemy.vx = Math.cos(inward + slant) * speed;
    enemy.vy = Math.sin(inward + slant) * speed;
  }
  return enemy;
}

export function startLeaving(state: SimState, enemy: Enemy): void {
  if (enemy.leaving > 0) return;
  enemy.leaving = LEAVING_TIME;
  state.events.push({ type: "burnout", kind: enemy.kind, x: enemy.x, y: enemy.y });
}

export function updateEnemies(state: SimState): void {
  for (const enemy of state.enemies) {
    enemy.px = enemy.x;
    enemy.py = enemy.y;
    if (enemy.leaving > 0) {
      enemy.leaving -= DT;
      if (enemy.leaving <= 0) enemy.leaving = -1;
      continue;
    }
    if (enemy.entering > 0) {
      enemy.entering -= DT;
      continue;
    }
    enemy.life -= DT;
    if (enemy.life <= 0) {
      startLeaving(state, enemy);
      continue;
    }
    if (enemy.stun > 0) {
      enemy.stun -= DT;
      const decay = Math.exp(-4 * DT);
      enemy.kx *= decay;
      enemy.ky *= decay;
      enemy.x += enemy.kx * DT;
      enemy.y += enemy.ky * DT;
      clampToArena(enemy, state.arena);
      continue;
    }
    if (enemy.kind === "chaser") updateChaser(state, enemy);
    else if (enemy.kind === "charger") updateCharger(state, enemy);
    else updateDrifter(state, enemy);
  }
  state.enemies = state.enemies.filter((enemy) => enemy.leaving !== -1);
}

function updateChaser(state: SimState, enemy: Enemy): void {
  const speed = difficultyAt(state.time).chaserSpeed;
  const dx = state.player.x - enemy.x;
  const dy = state.player.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  let ax = dx / distance;
  let ay = dy / distance;
  // Push apart so a pack reads as several enemies, not one stacked shape.
  for (const other of state.enemies) {
    if (other === enemy || other.kind !== "chaser" || other.leaving > 0) continue;
    const ox = enemy.x - other.x;
    const oy = enemy.y - other.y;
    const gap = Math.hypot(ox, oy);
    if (gap > 0 && gap < 44) {
      const push = (1 - gap / 44) * 0.9;
      ax += (ox / gap) * push;
      ay += (oy / gap) * push;
    }
  }
  const length = Math.hypot(ax, ay) || 1;
  const blend = 1 - Math.exp(-CHASER.turn * DT);
  enemy.vx += ((ax / length) * speed - enemy.vx) * blend;
  enemy.vy += ((ay / length) * speed - enemy.vy) * blend;
  enemy.x += enemy.vx * DT;
  enemy.y += enemy.vy * DT;
  enemy.angle = Math.atan2(enemy.vy, enemy.vx);
  clampToArena(enemy, state.arena);
}

function setChargerState(enemy: Enemy, next: Enemy["state"], duration: number): void {
  enemy.state = next;
  enemy.stateTime = duration;
  enemy.stateTotal = duration;
}

function updateCharger(state: SimState, enemy: Enemy): void {
  const dx = state.player.x - enemy.x;
  const dy = state.player.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  enemy.stateTime -= DT;

  if (enemy.state === "roam") {
    enemy.x += (dx / distance) * CHARGER.roamSpeed * DT;
    enemy.y += (dy / distance) * CHARGER.roamSpeed * DT;
    enemy.angle = Math.atan2(dy, dx);
    if (enemy.stateTime <= 0) {
      // The direction locks here and never changes, so the telegraph is always truthful.
      enemy.dirX = dx / distance;
      enemy.dirY = dy / distance;
      setChargerState(enemy, "windup", difficultyAt(state.time).windup);
      state.events.push({ type: "windup" });
    }
  } else if (enemy.state === "windup") {
    if (enemy.stateTime <= 0) {
      setChargerState(enemy, "dash", CHARGER.dashTime);
      state.events.push({ type: "dash" });
    }
  } else if (enemy.state === "dash") {
    enemy.x += enemy.dirX * CHARGER.dashSpeed * DT;
    enemy.y += enemy.dirY * CHARGER.dashSpeed * DT;
    if (clampToArena(enemy, state.arena) || enemy.stateTime <= 0) endDash(state, enemy);
  } else if (enemy.stateTime <= 0) {
    if (enemy.dashesLeft <= 0) startLeaving(state, enemy);
    else setChargerState(enemy, "roam", CHARGER.roamTime);
  }
}

export function endDash(state: SimState, enemy: Enemy): void {
  enemy.dashesLeft--;
  setChargerState(enemy, "recover", CHARGER.recoverTime);
  state.events.push({ type: "dashEnd" });
}

function updateDrifter(state: SimState, enemy: Enemy): void {
  enemy.x += enemy.vx * DT;
  enemy.y += enemy.vy * DT;
  enemy.angle += DT * 0.9;
  const { w, h } = state.arena;
  const r = enemy.radius;
  if (enemy.x < r || enemy.x > w - r) {
    enemy.x = enemy.x < r ? r : w - r;
    enemy.vx = enemy.x === r ? Math.abs(enemy.vx) : -Math.abs(enemy.vx);
  }
  if (enemy.y < r || enemy.y > h - r) {
    enemy.y = enemy.y < r ? r : h - r;
    enemy.vy = enemy.y === r ? Math.abs(enemy.vy) : -Math.abs(enemy.vy);
  }
}

/** Keeps an enemy inside the walls. Returns true if it had to be moved. */
function clampToArena(enemy: Enemy, arena: Arena): boolean {
  const r = enemy.radius;
  const x = Math.min(arena.w - r, Math.max(r, enemy.x));
  const y = Math.min(arena.h - r, Math.max(r, enemy.y));
  const moved = x !== enemy.x || y !== enemy.y;
  enemy.x = x;
  enemy.y = y;
  return moved;
}

/** Where a charger's current windup will end. Used to draw the telegraph. */
export function dashEndPoint(enemy: Enemy, arena: Arena): Vec {
  const r = enemy.radius;
  let travel = CHARGER.dashSpeed * CHARGER.dashTime;
  if (enemy.dirX > 0) travel = Math.min(travel, (arena.w - r - enemy.x) / enemy.dirX);
  if (enemy.dirX < 0) travel = Math.min(travel, (r - enemy.x) / enemy.dirX);
  if (enemy.dirY > 0) travel = Math.min(travel, (arena.h - r - enemy.y) / enemy.dirY);
  if (enemy.dirY < 0) travel = Math.min(travel, (r - enemy.y) / enemy.dirY);
  travel = Math.max(0, travel);
  return { x: enemy.x + enemy.dirX * travel, y: enemy.y + enemy.dirY * travel };
}
