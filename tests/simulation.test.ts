import { describe, expect, it } from "vitest";
import {
  DT,
  INTRO_TIME,
  PLAYER,
  SPAWN,
  TICK_RATE,
  UPGRADE_INTERVAL,
  WIN_SECONDS,
} from "@/games/neon-dodge/core/config";
import { botInput } from "@/games/neon-dodge/core/bot";
import { difficultyAt } from "@/games/neon-dodge/core/director";
import { createEnemy, dashEndPoint } from "@/games/neon-dodge/core/enemies";
import {
  addOrb,
  addWarning,
  arenaForAspect,
  chooseUpgrade,
  createSim,
  offerUpgrades,
  stepSim,
} from "@/games/neon-dodge/core/simulation";
import type { EnemyKind, Mode, SimEvent, SimState, Vec } from "@/games/neon-dodge/core/types";
import {
  CAPPED_UPGRADES,
  UPGRADE_CAPS,
  getStats,
  isCapped,
  rollOffers,
} from "@/games/neon-dodge/core/upgrades";

const STILL: Vec = { x: 0, y: 0 };
const arena = arenaForAspect(1.5);

function sim(mode: Mode = "classic", seed = 1): SimState {
  return createSim({ mode, arena, seed });
}

/** A run with spawning switched off, for testing one rule at a time. */
function quietSim(mode: Mode = "classic"): SimState {
  const state = sim(mode);
  state.spawnTimer = Infinity;
  state.orbTimer = Infinity;
  return state;
}

function placeEnemy(state: SimState, kind: EnemyKind, x: number, y: number) {
  const enemy = createEnemy(state, { id: state.nextId++, kind, x, y, edge: "left", time: 0 });
  enemy.entering = 0;
  state.enemies.push(enemy);
  return enemy;
}

function run(state: SimState, seconds: number, input: Vec = STILL): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
    stepSim(state, input);
    events.push(...state.events.splice(0));
  }
  return events;
}

describe("damage", () => {
  it("removes one health point, then ignores contact until invulnerability ends", () => {
    const state = quietSim();
    const enemy = placeEnemy(state, "drifter", state.player.x, state.player.y);
    enemy.vx = 0;
    enemy.vy = 0;
    const hits = (events: SimEvent[]) => events.filter((event) => event.type === "hit").length;

    expect(hits(run(state, DT))).toBe(1);
    expect(state.player.hp).toBe(2);
    expect(state.player.invuln).toBe(PLAYER.invulnerability);
    expect(hits(run(state, PLAYER.invulnerability - 2 * DT))).toBe(0);
    expect(hits(run(state, 4 * DT))).toBe(1);
    expect(state.player.hp).toBe(1);
  });

  it("counts one hit when several enemies overlap the player", () => {
    const state = quietSim();
    for (let i = 0; i < 5; i++) placeEnemy(state, "chaser", state.player.x + i, state.player.y);
    run(state, 0.5);
    expect(state.player.hp).toBe(2);
  });

  it("ignores enemies that are appearing or burning out", () => {
    const state = quietSim();
    placeEnemy(state, "chaser", state.player.x, state.player.y).entering = 0.4;
    placeEnemy(state, "chaser", state.player.x, state.player.y).leaving = 0.4;
    run(state, 0.3);
    expect(state.player.hp).toBe(3);
  });

  it("ends the run at zero health and then stops simulating", () => {
    const state = quietSim();
    state.player.hp = 1;
    placeEnemy(state, "chaser", state.player.x, state.player.y);
    run(state, 0.1);
    expect(state.phase).toBe("lost");
    const { tick } = state;
    run(state, 1);
    expect(state.tick).toBe(tick);
  });

  it("lets a shield absorb one hit and recharge", () => {
    const state = quietSim("endless");
    state.levels.shield = 1;
    state.player.shieldReady = true;
    const enemy = placeEnemy(state, "chaser", state.player.x, state.player.y);
    run(state, DT);
    expect(state.player.hp).toBe(3);
    expect(state.player.shieldReady).toBe(false);
    enemy.leaving = 0.1;
    run(state, 10);
    expect(state.player.shieldReady).toBe(false);
    state.tick = 1;
    run(state, getStats(state.levels).shieldRecharge - 9.9);
    expect(state.player.shieldReady).toBe(true);
  });
});

describe("movement", () => {
  it("moves no faster diagonally than straight", () => {
    const straight = quietSim();
    const diagonal = quietSim();
    run(straight, 0.8, { x: 1, y: 0 });
    run(diagonal, 0.8, { x: 1, y: 1 });
    const speed = (state: SimState) => Math.hypot(state.player.vx, state.player.vy);
    expect(speed(diagonal)).toBeCloseTo(speed(straight), 5);
  });

  it("keeps the player inside the arena", () => {
    for (const input of [{ x: 1, y: 1 }, { x: -1, y: -1 }]) {
      const state = quietSim();
      run(state, 6, input);
      expect(state.player.x).toBeGreaterThanOrEqual(PLAYER.radius);
      expect(state.player.y).toBeGreaterThanOrEqual(PLAYER.radius);
      expect(state.player.x).toBeLessThanOrEqual(arena.w - PLAYER.radius);
      expect(state.player.y).toBeLessThanOrEqual(arena.h - PLAYER.radius);
    }
  });

  it("gives every screen shape the same playable area", () => {
    for (const aspect of [0.4, 0.6, 1, 1.5, 3, Number.NaN]) {
      const { w, h } = arenaForAspect(aspect);
      expect(Math.abs(w * h - 690_000) / 690_000).toBeLessThan(0.005);
    }
  });
});

describe("enemies", () => {
  it("has chasers close in on the player", () => {
    const state = quietSim();
    const enemy = placeEnemy(state, "chaser", 40, 40);
    const gap = () => Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y);
    const before = gap();
    run(state, 2);
    expect(gap()).toBeLessThan(before - 100);
  });

  it("keeps chasers slower than the player for the whole run", () => {
    expect(difficultyAt(WIN_SECONDS).chaserSpeed).toBeLessThan(PLAYER.speed * 0.6);
    expect(difficultyAt(100_000).chaserSpeed).toBeLessThan(PLAYER.speed * 0.7);
  });

  it("has chargers dash exactly where they telegraphed", () => {
    const state = quietSim();
    const enemy = placeEnemy(state, "charger", 60, 300);
    while (enemy.state !== "windup") stepSim(state, { x: 0, y: 1 });
    const target = dashEndPoint(enemy, arena);
    const windupTicks = enemy.stateTime * TICK_RATE;
    let ticks = 0;
    while (enemy.state === "windup") {
      stepSim(state, { x: 0, y: 1 });
      ticks++;
    }
    expect(ticks).toBeGreaterThanOrEqual(Math.floor(windupTicks));
    while (enemy.state === "dash") stepSim(state, { x: 0, y: 1 });
    expect(Math.hypot(enemy.x - target.x, enemy.y - target.y)).toBeLessThan(12);
  });

  it("has drifters bounce at constant speed and stay inside", () => {
    const state = quietSim();
    const enemy = placeEnemy(state, "drifter", 40, 40);
    state.player.invuln = Infinity;
    const speed = Math.hypot(enemy.vx, enemy.vy);
    for (let i = 0; i < 15 * TICK_RATE; i++) {
      stepSim(state, STILL);
      expect(Math.hypot(enemy.vx, enemy.vy)).toBeCloseTo(speed, 6);
      expect(enemy.x).toBeGreaterThanOrEqual(enemy.radius);
      expect(enemy.x).toBeLessThanOrEqual(arena.w - enemy.radius);
    }
  });

  it("introduces types one at a time", () => {
    const state = sim("endless", 7);
    const first: Partial<Record<EnemyKind, number>> = {};
    while (state.time < 60) {
      state.player.invuln = 1;
      stepSim(state, STILL);
      for (const event of state.events.splice(0)) {
        if (event.type === "warning") first[event.kind] ??= state.time;
      }
      if (state.phase === "upgrade") chooseUpgrade(state, state.offers[0]!);
    }
    expect(first.chaser).toBeLessThan(2);
    for (const kind of ["drifter", "charger"] as const) {
      expect(first[kind]).toBeGreaterThanOrEqual(INTRO_TIME[kind]);
      expect(first[kind]).toBeLessThan(INTRO_TIME[kind] + 6);
    }
  });
});

describe("spawn safety", () => {
  it("always warns first, at the edge, away from the player, and under the cap", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const state = createSim({
        mode: "endless",
        arena: arenaForAspect(seed % 2 ? 0.6 : 1.75),
        seed,
      });
      const { w, h } = state.arena;
      let input = STILL;
      const warnedAt = new Map<string, number>();
      while (state.time < 240) {
        if (state.tick % 40 === 0) {
          const angle = (seed * 97 + state.tick * 13) % 628;
          input = { x: Math.cos(angle / 100), y: Math.sin(angle / 100) };
        }
        state.player.invuln = 1;
        stepSim(state, input);
        const { player } = state;
        for (const event of state.events.splice(0)) {
          if (event.type !== "warning" && event.type !== "spawn") continue;
          const key = `${event.x}:${event.y}`;
          const distance = Math.hypot(event.x - player.x, event.y - player.y);
          if (event.type === "warning") {
            warnedAt.set(key, state.time);
            expect(Math.min(event.x, event.y, w - event.x, h - event.y)).toBeLessThan(20);
            expect(distance).toBeGreaterThanOrEqual(SPAWN.minDistance);
          } else {
            expect(state.time - warnedAt.get(key)!).toBeGreaterThanOrEqual(SPAWN.warning - 2 * DT);
            expect(distance).toBeGreaterThanOrEqual(SPAWN.safeDistance);
          }
        }
        const population = state.enemies.length + state.warnings.length;
        expect(population).toBeLessThanOrEqual(difficultyAt(state.time).cap);
        if (state.phase === "upgrade") chooseUpgrade(state, state.offers[0]!);
      }
    }
  });

  it("moves the spawn when the player stands on its marker", () => {
    const state = quietSim("training");
    addWarning(state, "chaser");
    const { x, y } = state.warnings[0]!;
    run(state, SPAWN.warning - 0.1);
    state.player.x = x;
    state.player.y = y;
    run(state, 0.2);
    expect(state.enemies).toHaveLength(0);
    expect(state.warnings[0]!.time).toBeGreaterThan(SPAWN.warning - 0.2);
  });

  it("spawns faster over time and never passes the hard cap", () => {
    expect(difficultyAt(0).spawnInterval).toBeGreaterThan(difficultyAt(90).spawnInterval);
    expect(difficultyAt(90).spawnInterval).toBeGreaterThan(difficultyAt(180).spawnInterval);
    expect(difficultyAt(1e6).cap).toBe(SPAWN.hardCap);
    expect(difficultyAt(1e6).spawnInterval).toBeGreaterThan(0);
  });
});

describe("orbs", () => {
  it("scores orbs and builds a chain that expires", () => {
    const state = quietSim();
    const collect = () => {
      addOrb(state);
      Object.assign(state.orbs[0]!, { x: state.player.x, y: state.player.y });
      run(state, DT);
    };
    collect();
    expect(state.score).toBe(10);
    collect();
    expect(state.score).toBe(30);
    run(state, 4);
    collect();
    expect(state.score).toBe(40);
  });
});

describe("upgrades", () => {
  it("pauses the simulation every 20 seconds until a choice is made", () => {
    const state = quietSim();
    run(state, UPGRADE_INTERVAL + 5);
    expect(state.phase).toBe("upgrade");
    expect(state.time).toBe(UPGRADE_INTERVAL);
    expect(new Set(state.offers).size).toBe(3);

    const notOffered = CAPPED_UPGRADES.find((id) => !state.offers.includes(id))!;
    expect(chooseUpgrade(state, notOffered)).toBe(false);
    expect(chooseUpgrade(state, state.offers[1]!)).toBe(true);
    expect(chooseUpgrade(state, "cache")).toBe(false);
    run(state, 1);
    expect(state.time).toBeCloseTo(UPGRADE_INTERVAL + 1);
  });

  it("never exceeds caps and always offers three distinct choices", () => {
    for (let seed = 0; seed < 40; seed++) {
      const state = sim("endless", seed);
      for (let round = 0; round < 45; round++) {
        offerUpgrades(state);
        expect(state.offers).toHaveLength(3);
        expect(new Set(state.offers).size).toBe(3);
        for (const id of state.offers) {
          if (isCapped(id)) expect(state.levels[id]).toBeLessThan(UPGRADE_CAPS[id]);
        }
        chooseUpgrade(state, state.offers.find(isCapped) ?? state.offers[0]!);
      }
      expect(state.levels).toEqual(UPGRADE_CAPS);
      expect(state.player.maxHp).toBe(PLAYER.health + UPGRADE_CAPS.plating);
    }
  });

  it("offers repair only when health is missing", () => {
    const levels = { ...UPGRADE_CAPS };
    expect(rollOffers({ rng: 1 }, levels, { hp: 5, maxHp: 5 })).not.toContain("repair");
    expect(rollOffers({ rng: 1 }, levels, { hp: 4, maxHp: 5 })).toContain("repair");
  });

  it("has the pulse push enemies away without help", () => {
    const state = quietSim();
    state.levels.pulse = 1;
    const enemy = placeEnemy(state, "chaser", state.player.x + 60, state.player.y);
    const events = run(state, 0.5);
    expect(events.filter((event) => event.type === "pulse")).toHaveLength(1);
    expect(enemy.x - state.player.x).toBeGreaterThan(110);
    expect(state.player.hp).toBe(3);
  });
});

describe("winning", () => {
  function survive(mode: Mode, seconds: number): SimState {
    const state = sim(mode, 3);
    while (state.time < seconds && state.phase !== "won") {
      state.player.invuln = 1;
      stepSim(state, STILL);
      if (state.phase === "upgrade") chooseUpgrade(state, state.offers[0]!);
    }
    return state;
  }

  it("wins the classic run at exactly three minutes", () => {
    const state = survive("classic", 999);
    expect(state.phase).toBe("won");
    expect(state.time).toBe(WIN_SECONDS);
    expect(state.upgradesTaken).toBe(8);
    expect(state.victoryBonus).toBe(state.player.hp * 150);
  });

  it("keeps going past three minutes in endless", () => {
    const state = survive("endless", 200);
    expect(state.phase).toBe("playing");
  });
});

describe("difficulty", () => {
  it("is survivable by careful play but not by standing still", { timeout: 30_000 }, () => {
    const play = (seed: number, input: (state: SimState) => Vec) => {
      const state = sim("classic", seed);
      while (state.phase === "playing" || state.phase === "upgrade") {
        if (state.phase === "upgrade") chooseUpgrade(state, state.offers[0]!);
        else stepSim(state, input(state));
        state.events.length = 0;
      }
      return state;
    };
    const seeds = Array.from({ length: 8 }, (_, i) => i + 1);
    const bot = seeds.map((seed) => play(seed, botInput));
    const idle = seeds.map((seed) => play(seed, () => STILL));
    const wins = bot.filter((state) => state.phase === "won").length;
    expect(wins).toBeGreaterThanOrEqual(6);
    expect(idle.every((state) => state.phase === "lost")).toBe(true);
  });
});
