import type { UpgradeId, UpgradeLevels } from "./upgrades";

export type EnemyKind = "chaser" | "charger" | "drifter";
export type Mode = "classic" | "endless" | "training";
export type Phase = "playing" | "upgrade" | "won" | "lost";
export type Edge = "top" | "right" | "bottom" | "left";

export interface Arena {
  w: number;
  h: number;
}

export interface Vec {
  x: number;
  y: number;
}

/** Fields shared by everything that moves. `px`/`py` hold the previous tick for interpolation. */
interface Body {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
}

export interface Player extends Body {
  hp: number;
  maxHp: number;
  /** Seconds of invulnerability left, and the duration it started from. */
  invuln: number;
  invulnTotal: number;
  shieldReady: boolean;
  shieldCooldown: number;
  pulseCooldown: number;
}

export interface Enemy extends Body {
  id: number;
  kind: EnemyKind;
  radius: number;
  angle: number;
  /** Harmless while above zero. */
  entering: number;
  life: number;
  /** Above zero while burning out. Harmless during this time. */
  leaving: number;
  stun: number;
  kx: number;
  ky: number;
  /** Charger state machine. Other kinds stay in "roam". */
  state: "roam" | "windup" | "dash" | "recover";
  stateTime: number;
  stateTotal: number;
  dashesLeft: number;
  dirX: number;
  dirY: number;
}

export interface Warning {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  edge: Edge;
  time: number;
}

export interface Orb {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  life: number;
}

export type SimEvent =
  | { type: "orb"; x: number; y: number; value: number; chain: number }
  | { type: "hit"; x: number; y: number; hp: number }
  | { type: "block"; x: number; y: number }
  | { type: "pulse"; x: number; y: number; radius: number }
  | { type: "warning"; kind: EnemyKind; x: number; y: number }
  | { type: "spawn"; kind: EnemyKind; x: number; y: number; warnedFor: number }
  | { type: "burnout"; kind: EnemyKind; x: number; y: number }
  | { type: "windup" }
  | { type: "dash" }
  | { type: "dashEnd" }
  | { type: "shieldReady" }
  | { type: "upgradeReady" }
  | { type: "upgraded"; id: UpgradeId }
  | { type: "won" }
  | { type: "lost" };

export interface SimState {
  mode: Mode;
  phase: Phase;
  arena: Arena;
  tick: number;
  /** Survival time in seconds. Always `tick / TICK_RATE`. */
  time: number;
  rng: number;
  nextId: number;
  player: Player;
  enemies: Enemy[];
  warnings: Warning[];
  orbs: Orb[];
  spawnTimer: number;
  orbTimer: number;
  introduced: Record<EnemyKind, boolean>;
  score: number;
  orbsCollected: number;
  victoryBonus: number;
  chain: number;
  chainTimer: number;
  levels: UpgradeLevels;
  offers: UpgradeId[];
  upgradesTaken: number;
  /** Drained by whoever drives the simulation. */
  events: SimEvent[];
}
