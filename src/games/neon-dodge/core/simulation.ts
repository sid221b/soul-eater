import {
  ARENA_AREA,
  ARENA_MAX_ASPECT,
  ARENA_MIN_ASPECT,
  CHAIN,
  DT,
  ORB,
  PLAYER,
  PULSE_KNOCKBACK,
  PULSE_STUN,
  SPAWN,
  TICK_RATE,
  UPGRADE_INTERVAL,
  VICTORY_BONUS_PER_HEALTH,
  WIN_SECONDS,
} from "./config";
import { difficultyAt, pickKind, pickSpawnPoint } from "./director";
import { createEnemy, endDash, isHarmful, startLeaving, updateEnemies } from "./enemies";
import { randomRange } from "./rng";
import type { Arena, EnemyKind, Mode, SimState, Vec } from "./types";
import {
  CACHE_POINTS,
  GHOST_SECONDS,
  UPGRADE_CAPS,
  emptyLevels,
  getStats,
  isCapped,
  rollOffers,
  type UpgradeId,
} from "./upgrades";

/** Builds an arena that fits the given screen shape while keeping the playable area constant. */
export function arenaForAspect(aspect: number): Arena {
  const safe = Number.isFinite(aspect) && aspect > 0 ? aspect : 1.5;
  const clamped = Math.min(ARENA_MAX_ASPECT, Math.max(ARENA_MIN_ASPECT, safe));
  return {
    w: Math.round(Math.sqrt(ARENA_AREA * clamped)),
    h: Math.round(Math.sqrt(ARENA_AREA / clamped)),
  };
}

export function createSim(options: { mode: Mode; arena: Arena; seed: number }): SimState {
  const { mode, arena, seed } = options;
  const x = arena.w / 2;
  const y = arena.h / 2;
  return {
    mode,
    phase: "playing",
    arena,
    tick: 0,
    time: 0,
    rng: seed | 0,
    nextId: 1,
    player: {
      x,
      y,
      px: x,
      py: y,
      vx: 0,
      vy: 0,
      hp: PLAYER.health,
      maxHp: PLAYER.health,
      invuln: 0,
      invulnTotal: 1,
      shieldReady: false,
      shieldCooldown: 0,
      pulseCooldown: 0,
    },
    enemies: [],
    warnings: [],
    orbs: [],
    spawnTimer: 1,
    orbTimer: 0.4,
    introduced: { chaser: false, charger: false, drifter: false },
    score: 0,
    orbsCollected: 0,
    victoryBonus: 0,
    chain: 0,
    chainTimer: 0,
    levels: emptyLevels(),
    offers: [],
    upgradesTaken: 0,
    events: [],
  };
}

/** Advances the game by exactly one fixed tick. Does nothing unless the phase is "playing". */
export function stepSim(state: SimState, input: Vec): void {
  if (state.phase !== "playing") return;
  state.tick++;
  state.time = state.tick / TICK_RATE;

  movePlayer(state, input);
  updateTimers(state);
  updateWarnings(state);
  if (state.mode !== "training") runDirector(state);
  updateEnemies(state);
  updateOrbs(state);
  maybePulse(state);
  resolveCollisions(state);
  resolvePhase(state);
}

function movePlayer(state: SimState, input: Vec): void {
  const { player, arena } = state;
  const stats = getStats(state.levels);
  let ix = Number.isFinite(input.x) ? input.x : 0;
  let iy = Number.isFinite(input.y) ? input.y : 0;
  const length = Math.hypot(ix, iy);
  if (length > 1) {
    ix /= length;
    iy /= length;
  }
  const blend = 1 - Math.exp(-PLAYER.response * DT);
  player.px = player.x;
  player.py = player.y;
  player.vx += (ix * stats.speed - player.vx) * blend;
  player.vy += (iy * stats.speed - player.vy) * blend;
  player.x += player.vx * DT;
  player.y += player.vy * DT;
  const r = stats.hitRadius;
  if (player.x < r || player.x > arena.w - r) {
    player.x = Math.min(arena.w - r, Math.max(r, player.x));
    player.vx = 0;
  }
  if (player.y < r || player.y > arena.h - r) {
    player.y = Math.min(arena.h - r, Math.max(r, player.y));
    player.vy = 0;
  }
}

function updateTimers(state: SimState): void {
  const { player } = state;
  player.invuln = Math.max(0, player.invuln - DT);
  player.pulseCooldown = Math.max(0, player.pulseCooldown - DT);
  if (state.levels.shield > 0 && !player.shieldReady) {
    player.shieldCooldown = Math.max(0, player.shieldCooldown - DT);
    if (player.shieldCooldown === 0) {
      player.shieldReady = true;
      state.events.push({ type: "shieldReady" });
    }
  }
  if (state.chainTimer > 0) {
    state.chainTimer = Math.max(0, state.chainTimer - DT);
    if (state.chainTimer === 0) state.chain = 0;
  }
}

/** Places an edge marker. The enemy follows once the marker's time runs out. */
export function addWarning(state: SimState, kind: EnemyKind): void {
  const point = pickSpawnPoint(state);
  state.warnings.push({ id: state.nextId++, kind, ...point, time: SPAWN.warning });
  state.introduced[kind] = true;
  state.events.push({ type: "warning", kind, x: point.x, y: point.y });
}

function updateWarnings(state: SimState): void {
  const { player } = state;
  for (const warning of state.warnings) {
    warning.time -= DT;
    if (warning.time > 0) continue;
    if (Math.hypot(warning.x - player.x, warning.y - player.y) < SPAWN.safeDistance) {
      // The player is standing on the marker. Move it and give a full new warning.
      Object.assign(warning, pickSpawnPoint(state), { time: SPAWN.warning });
      state.events.push({ type: "warning", kind: warning.kind, x: warning.x, y: warning.y });
      continue;
    }
    state.enemies.push(createEnemy(state, warning));
    state.events.push({
      type: "spawn",
      kind: warning.kind,
      x: warning.x,
      y: warning.y,
      warnedFor: SPAWN.warning,
    });
  }
  state.warnings = state.warnings.filter((warning) => warning.time > 0);
}

function runDirector(state: SimState): void {
  const difficulty = difficultyAt(state.time);
  state.spawnTimer -= DT;
  if (state.spawnTimer <= 0) {
    if (state.enemies.length + state.warnings.length < difficulty.cap) {
      addWarning(state, pickKind(state));
      state.spawnTimer = difficulty.spawnInterval;
    } else {
      state.spawnTimer = 0.25;
    }
  }
  state.orbTimer -= DT;
  if (state.orbTimer <= 0) {
    if (state.orbs.length < ORB.max) addOrb(state);
    state.orbTimer = ORB.interval;
  }
}

export function addOrb(state: SimState): void {
  const { arena, player } = state;
  let x = 0;
  let y = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    x = randomRange(state, ORB.wallMargin, arena.w - ORB.wallMargin);
    y = randomRange(state, ORB.wallMargin, arena.h - ORB.wallMargin);
    if (Math.hypot(x - player.x, y - player.y) >= ORB.minPlayerDistance) break;
  }
  state.orbs.push({ id: state.nextId++, x, y, px: x, py: y, life: ORB.life });
}

function updateOrbs(state: SimState): void {
  const { player } = state;
  const stats = getStats(state.levels);
  const reach = stats.pickupRadius;
  for (const orb of state.orbs) {
    orb.px = orb.x;
    orb.py = orb.y;
    // Training orbs wait for the player.
    if (state.mode !== "training") orb.life -= DT;
    const dx = player.x - orb.x;
    const dy = player.y - orb.y;
    const distance = Math.hypot(dx, dy);
    if (distance < reach) {
      state.chain = Math.min(CHAIN.max, state.chain + 1);
      state.chainTimer = CHAIN.window;
      const value = Math.round(ORB.value * state.chain * stats.scoreMultiplier);
      state.score += value;
      state.orbsCollected++;
      orb.life = 0;
      state.events.push({ type: "orb", x: orb.x, y: orb.y, value, chain: state.chain });
    }
  }
  state.orbs = state.orbs.filter((orb) => orb.life > 0);
}

/** The pulse fires by itself when an enemy gets close, so it needs no extra control. */
function maybePulse(state: SimState): void {
  const { player } = state;
  if (state.levels.pulse === 0 || player.pulseCooldown > 0) return;
  const stats = getStats(state.levels);
  const trigger = stats.pulseRadius * 0.55;
  const threatened = state.enemies.some(
    (enemy) =>
      isHarmful(enemy) &&
      enemy.stun <= 0 &&
      Math.hypot(enemy.x - player.x, enemy.y - player.y) - enemy.radius < trigger,
  );
  if (!threatened) return;
  player.pulseCooldown = stats.pulseRecharge;
  for (const enemy of state.enemies) {
    if (!isHarmful(enemy)) continue;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance - enemy.radius > stats.pulseRadius) continue;
    const ux = dx / distance;
    const uy = dy / distance;
    enemy.stun = PULSE_STUN;
    enemy.kx = ux * PULSE_KNOCKBACK;
    enemy.ky = uy * PULSE_KNOCKBACK;
    if (enemy.kind === "drifter") {
      const speed = Math.hypot(enemy.vx, enemy.vy);
      enemy.vx = ux * speed;
      enemy.vy = uy * speed;
    } else if (enemy.kind === "charger" && enemy.state === "dash") {
      endDash(state, enemy);
    } else if (enemy.kind === "charger" && enemy.state === "windup") {
      // Its aim is no longer valid from the new position, so it has to line up again.
      enemy.state = "roam";
      enemy.stateTime = 0.4;
    }
  }
  state.events.push({ type: "pulse", x: player.x, y: player.y, radius: stats.pulseRadius });
}

function resolveCollisions(state: SimState): void {
  const { player } = state;
  if (player.invuln > 0) return;
  const stats = getStats(state.levels);
  const touching = state.enemies.some(
    (enemy) =>
      isHarmful(enemy) &&
      Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.radius + stats.hitRadius,
  );
  if (!touching) return;
  if (player.shieldReady) {
    player.shieldReady = false;
    player.shieldCooldown = stats.shieldRecharge;
    grantInvulnerability(state, PLAYER.blockInvulnerability);
    state.events.push({ type: "block", x: player.x, y: player.y });
    return;
  }
  if (state.mode !== "training") player.hp = Math.max(0, player.hp - 1);
  grantInvulnerability(state, stats.invulnerability);
  state.events.push({ type: "hit", x: player.x, y: player.y, hp: player.hp });
}

function grantInvulnerability(state: SimState, seconds: number): void {
  state.player.invuln = seconds;
  state.player.invulnTotal = seconds;
}

function resolvePhase(state: SimState): void {
  if (state.player.hp <= 0) {
    state.phase = "lost";
    state.events.push({ type: "lost" });
    return;
  }
  if (state.mode === "training") return;
  if (state.mode === "classic" && state.tick >= WIN_SECONDS * TICK_RATE) {
    state.victoryBonus = state.player.hp * VICTORY_BONUS_PER_HEALTH;
    state.score += state.victoryBonus;
    state.phase = "won";
    state.events.push({ type: "won" });
    return;
  }
  if (state.tick % (UPGRADE_INTERVAL * TICK_RATE) === 0) offerUpgrades(state);
}

export function offerUpgrades(state: SimState): void {
  state.offers = rollOffers(state, state.levels, state.player);
  state.phase = "upgrade";
  state.events.push({ type: "upgradeReady" });
}

/** Applies one of the current offers and resumes play. Returns false if the choice is invalid. */
export function chooseUpgrade(state: SimState, id: UpgradeId): boolean {
  if (state.phase !== "upgrade" || !state.offers.includes(id)) return false;
  const { player } = state;
  if (isCapped(id)) {
    if (state.levels[id] >= UPGRADE_CAPS[id]) return false;
    state.levels[id]++;
    if (id === "shield") {
      player.shieldReady = true;
      player.shieldCooldown = 0;
    } else if (id === "pulse") {
      player.pulseCooldown = 0;
    } else if (id === "plating") {
      player.maxHp++;
      player.hp++;
    }
  } else if (id === "repair") {
    player.hp = Math.min(player.maxHp, player.hp + 1);
  } else if (id === "cache") {
    state.score += CACHE_POINTS;
  } else if (id === "sweep") {
    for (const enemy of state.enemies) startLeaving(state, enemy);
    state.warnings = [];
  } else {
    grantInvulnerability(state, GHOST_SECONDS);
  }
  state.upgradesTaken++;
  state.offers = [];
  state.phase = "playing";
  state.events.push({ type: "upgraded", id });
  return true;
}
