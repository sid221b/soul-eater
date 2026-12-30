/** Tuning values for Neon Dodge. Distances are world units, durations are seconds. */

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const WIN_SECONDS = 180;
export const UPGRADE_INTERVAL = 20;

/** Every arena has the same area, whatever its shape, so phones and desktops play alike. */
export const ARENA_AREA = 690_000;
export const ARENA_MIN_ASPECT = 0.6;
export const ARENA_MAX_ASPECT = 1.75;

export const PLAYER = {
  radius: 13,
  speed: 265,
  /** How quickly velocity approaches the requested velocity (per second). */
  response: 14,
  health: 3,
  invulnerability: 1.6,
  blockInvulnerability: 0.9,
  pickupRadius: 30,
} as const;

export const CHAIN = { window: 3.2, max: 5 } as const;

export const ORB = {
  radius: 8,
  value: 10,
  life: 9,
  fadeWarning: 2.5,
  interval: 1.5,
  max: 5,
  wallMargin: 48,
  minPlayerDistance: 120,
} as const;

export const VICTORY_BONUS_PER_HEALTH = 150;

export const SPAWN = {
  /** How long the edge marker is visible before an enemy appears. */
  warning: 1.1,
  /** After appearing, enemies are harmless for this long. */
  entering: 0.4,
  /** Markers are never placed closer to the player than this. */
  minDistance: 200,
  /** If the player is closer than this when the marker expires, the spawn relocates. */
  safeDistance: 115,
  hardCap: 26,
} as const;

/** Survival time at which each enemy type joins. */
export const INTRO_TIME = { chaser: 0, drifter: 18, charger: 42 } as const;

export const LEAVING_TIME = 0.5;

export const CHASER = { radius: 13, life: 16, turn: 3.2 } as const;
export const DRIFTER = { radius: 16, life: 20 } as const;
export const CHARGER = {
  radius: 14,
  roamSpeed: 72,
  roamTime: 0.9,
  dashSpeed: 620,
  dashTime: 0.55,
  recoverTime: 0.9,
  dashes: 3,
} as const;

export const PULSE_KNOCKBACK = 460;
export const PULSE_STUN = 1.1;
