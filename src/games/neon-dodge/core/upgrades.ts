import { PLAYER } from "./config";
import { random } from "./rng";

export const CAPPED_UPGRADES = [
  "thrusters",
  "magnet",
  "shield",
  "pulse",
  "plating",
  "phase",
  "amplifier",
  "compact",
] as const;

/** Single-use effects. `repair` needs missing health; the rest fill in once upgrades are maxed. */
export const INSTANT_UPGRADES = ["repair", "cache", "sweep", "ghost"] as const;

export type CappedUpgradeId = (typeof CAPPED_UPGRADES)[number];
export type InstantUpgradeId = (typeof INSTANT_UPGRADES)[number];
export type UpgradeId = CappedUpgradeId | InstantUpgradeId;
export type UpgradeLevels = Record<CappedUpgradeId, number>;

export const UPGRADE_CAPS: Record<CappedUpgradeId, number> = {
  thrusters: 4,
  magnet: 4,
  shield: 3,
  pulse: 3,
  plating: 2,
  phase: 3,
  amplifier: 4,
  compact: 2,
};

export const CACHE_POINTS = 300;
export const GHOST_SECONDS = 6;

const SHIELD_RECHARGE = [0, 24, 19, 14];
const PULSE_RECHARGE = [0, 12, 10, 8];
const PULSE_RADIUS = [0, 115, 140, 165];

export interface Stats {
  speed: number;
  pickupRadius: number;
  hitRadius: number;
  invulnerability: number;
  scoreMultiplier: number;
  shieldRecharge: number;
  pulseRecharge: number;
  pulseRadius: number;
}

export function emptyLevels(): UpgradeLevels {
  return {
    thrusters: 0,
    magnet: 0,
    shield: 0,
    pulse: 0,
    plating: 0,
    phase: 0,
    amplifier: 0,
    compact: 0,
  };
}

export function getStats(levels: UpgradeLevels): Stats {
  return {
    speed: PLAYER.speed * (1 + 0.08 * levels.thrusters),
    pickupRadius: PLAYER.pickupRadius * (1 + 0.4 * levels.magnet),
    hitRadius: PLAYER.radius * (1 - 0.12 * levels.compact),
    invulnerability: PLAYER.invulnerability + 0.4 * levels.phase,
    scoreMultiplier: 1 + 0.25 * levels.amplifier,
    shieldRecharge: SHIELD_RECHARGE[levels.shield] ?? 0,
    pulseRecharge: PULSE_RECHARGE[levels.pulse] ?? 0,
    pulseRadius: PULSE_RADIUS[levels.pulse] ?? 0,
  };
}

export function isCapped(id: UpgradeId): id is CappedUpgradeId {
  return (CAPPED_UPGRADES as readonly string[]).includes(id);
}

/** Returns three distinct choices. Maxed upgrades are never offered. */
export function rollOffers(
  owner: { rng: number },
  levels: UpgradeLevels,
  player: { hp: number; maxHp: number },
): UpgradeId[] {
  const pool: UpgradeId[] = CAPPED_UPGRADES.filter((id) => levels[id] < UPGRADE_CAPS[id]);
  if (player.hp < player.maxHp) pool.push("repair");
  shuffle(owner, pool);
  const offers = pool.slice(0, 3);
  for (const id of ["cache", "sweep", "ghost"] as const) {
    if (offers.length >= 3) break;
    offers.push(id);
  }
  return offers;
}

function shuffle<T>(owner: { rng: number }, items: T[]): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random(owner) * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
}

export interface UpgradeCopy {
  name: string;
  effect: string;
}

/** Player-facing text for taking `id` at its next level. */
export function describeUpgrade(id: UpgradeId, levels: UpgradeLevels): UpgradeCopy {
  const next = isCapped(id) ? levels[id] + 1 : 0;
  switch (id) {
    case "thrusters":
      return { name: "Thrusters", effect: "Move 8% faster." };
    case "magnet":
      return { name: "Magnet", effect: "Pick up orbs from 40% farther away." };
    case "shield":
      return next === 1
        ? { name: "Shield", effect: `Blocks one hit, then recharges in ${SHIELD_RECHARGE[1]}s.` }
        : { name: "Shield", effect: `Recharge drops to ${SHIELD_RECHARGE[next]}s.` };
    case "pulse":
      return next === 1
        ? {
            name: "Pulse",
            effect: `Knocks back close enemies by itself. Recharges in ${PULSE_RECHARGE[1]}s.`,
          }
        : { name: "Pulse", effect: `Wider blast. Recharge drops to ${PULSE_RECHARGE[next]}s.` };
    case "plating":
      return { name: "Plating", effect: "One more health point, filled now." };
    case "phase":
      return { name: "Phase", effect: "Stay safe 0.4s longer after a hit." };
    case "amplifier":
      return { name: "Amplifier", effect: "Orbs are worth 25% more points." };
    case "compact":
      return { name: "Compact", effect: "Your ship shrinks by 12%." };
    case "repair":
      return { name: "Repair", effect: "Restore one health point." };
    case "cache":
      return { name: "Score cache", effect: `Gain ${CACHE_POINTS} points now.` };
    case "sweep":
      return { name: "Sweep", effect: "Clear every enemy in the arena." };
    case "ghost":
      return { name: "Ghost", effect: `Nothing can hurt you for ${GHOST_SECONDS}s.` };
  }
}
