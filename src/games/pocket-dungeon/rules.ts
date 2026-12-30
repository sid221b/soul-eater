import { buildFloor, shuffle, stream } from "./floors";
import {
  DIRS, distances, ENEMIES, FLOORS, neighbors, step, type Dir, type Enemy, type Floor,
} from "./model";

export type UpgradeId = "heart" | "edge" | "charm" | "buckler" | "brew";
export const UPGRADE_IDS: UpgradeId[] = ["heart", "edge", "charm", "buckler", "brew"];

export type Action = Dir | "wait" | "potion" | "charm";
export type Phase = "play" | "upgrade" | "won" | "dead";
export type Tone = "good" | "hit" | "hurt" | "plain";

export interface LogTurn {
  turn: number;
  parts: { text: string; tone: Tone }[];
}

/** A whole run. It is plain JSON, and is saved exactly as it is. */
export interface Run {
  seed: number;
  floor: number;
  turn: number;
  phase: Phase;
  map: Floor;
  hp: number;
  hasKey: boolean;
  potions: number;
  charms: number;
  /** Buckler blocks left on this floor. */
  guard: number;
  gems: number;
  upgrades: UpgradeId[];
  /** The three choices on the table, only while `phase` is "upgrade". */
  offers: UpgradeId[];
  log: LogTurn[];
}

export type Cue =
  | "step" | "wait" | "bump" | "locked" | "refuse"
  | "key" | "pack" | "gems" | "drink" | "charm"
  | "hit" | "defeat" | "slimeMove" | "skeletonMove" | "slimeHit" | "skeletonHit" | "sentinelHit" | "block"
  | "start" | "clear" | "upgrade" | "won" | "dead" | "tap";

/** Something for the board to animate or play, in the order it happened. Never saved. */
export type Effect =
  | { type: "sound"; cue: Cue }
  | { type: "strike"; by: "player" | number; dir: Dir }
  | { type: "float"; at: number; text: string; tone: Tone };

export interface Result {
  run: Run;
  effects: Effect[];
  /** Why nothing happened, for an action that used no turn. */
  notice?: string;
}

export const LOG_LIMIT = 24;
export const CHARM_HEAL = 6;
export const CHARM_USES = 2;

/** Derived from the upgrades taken, so a save can never disagree with itself. */
export function stats({ upgrades }: Pick<Run, "upgrades">) {
  const count = (id: UpgradeId) => upgrades.filter(taken => taken === id).length;
  return {
    maxHp: 12 + 4 * count("heart"),
    attack: 2 + count("edge"),
    potionHeal: 5 + 3 * count("brew"),
    guard: count("buckler"),
  };
}

export function gemValue(floor: number) {
  return 5 * floor;
}

export function newRun(seed: number): Run {
  return {
    seed, floor: 1, turn: 0, phase: "play", map: buildFloor(seed, 1),
    hp: 12, hasKey: false, potions: 0, charms: 0, guard: 0, gems: 0,
    upgrades: [], offers: [],
    log: [{ turn: 0, parts: [{ text: "You enter the dungeon. Find the key.", tone: "plain" }] }],
  };
}

export function enemyAt(run: Run, pos: number) {
  return run.map.enemies.find(enemy => enemy.pos === pos);
}

/** Health lost to every enemy that can strike `pos` right now, after buckler blocks. */
function incoming(run: Run, pos: number, defeated?: number): number {
  let { guard } = run;
  let taken = 0;
  for (const enemy of run.map.enemies) {
    if (!enemy.ready || enemy.id === defeated || !neighbors(enemy.pos).includes(pos)) continue;
    if (guard > 0) guard--;
    else taken += ENEMIES[enemy.kind].damage;
  }
  return taken;
}

/**
 * Every tile an enemy will strike, and what ending your action there would cost. It is exact,
 * because an enemy only attacks from where it already stands. Zero means a buckler block.
 */
export function threats(run: Run): Map<number, number> {
  const tiles = run.map.enemies.filter(enemy => enemy.ready).flatMap(enemy => neighbors(enemy.pos));
  return new Map(tiles.filter(pos => !run.map.walls[pos]).map(pos => [pos, incoming(run, pos)]));
}

/** What attacking this enemy now would do, including every hit you would take in return. */
export function forecast(run: Run, enemy: Enemy) {
  const { attack } = stats(run);
  const left = Math.max(0, enemy.hp - attack);
  return {
    damage: Math.min(attack, enemy.hp), left, hits: Math.ceil(enemy.hp / attack),
    taken: incoming(run, run.map.player, left ? undefined : enemy.id),
  };
}

/** The next tile on the shortest open path to the player, or null to stay put. */
function pursue(run: Run, enemy: Enemy): number | null {
  const { walls, exit, player, enemies } = run.map;
  const occupied = new Set(enemies.filter(e => e.id !== enemy.id).map(e => e.pos));
  const solid = (pos: number) => walls[pos]! || pos === exit;
  let field = distances(player, pos => solid(pos) || occupied.has(pos));
  // Queue behind other enemies when they fill the only corridor.
  if (field[enemy.pos] === -1) field = distances(player, solid);
  const here = field[enemy.pos]!;
  return neighbors(enemy.pos).find(pos =>
    !occupied.has(pos) && field[pos] !== -1 && field[pos]! < here) ?? null;
}

function directionTo(from: number, to: number): Dir {
  return DIRS.find(dir => step(from, dir) === to)!;
}

/** Applies one player action. A valid action gives every enemy exactly one turn, in list order. */
export function act(current: Run, action: Action): Result {
  const refuse = (notice: string, cue: Cue = "refuse"): Result =>
    ({ run: current, effects: [{ type: "sound", cue }], notice });
  if (current.phase !== "play") return { run: current, effects: [] };

  const run = structuredClone(current);
  const { map } = run;
  const { maxHp, attack, potionHeal } = stats(run);
  const effects: Effect[] = [];
  const parts: LogTurn["parts"] = [];
  const say = (text: string, tone: Tone = "plain") => parts.push({ text, tone });
  const float = (at: number, text: string, tone: Tone) => effects.push({ type: "float", at, text, tone });
  const play = (cue: Cue) => effects.push({ type: "sound", cue });
  const finish = (): Result => {
    if (parts.length) run.log = [{ turn: run.turn, parts }, ...run.log].slice(0, LOG_LIMIT);
    return { run, effects };
  };
  const heal = (amount: number, source: string) => {
    const gained = Math.min(amount, maxHp - run.hp);
    run.hp += gained;
    say(`${source} heals ${gained}.`, "good");
    float(map.player, `+${gained}`, "good");
  };

  if (action === "charm") {
    if (!run.charms) return refuse("You have no charm uses left.");
    if (run.hp === maxHp) return refuse("You are already at full health.");
    run.charms--;
    play("charm");
    heal(CHARM_HEAL, "The charm");
    return finish(); // The charm is free: no turn passes and no enemy acts.
  }

  if (action === "potion") {
    if (!run.potions) return refuse("You have no potions.");
    if (run.hp === maxHp) return refuse("You are already at full health.");
    run.potions--;
    play("drink");
    run.turn++;
    heal(potionHeal, "The potion");
  } else if (action === "wait") {
    run.turn++;
    play("wait");
    say("You wait.");
  } else {
    const to = step(map.player, action);
    if (to === -1 || map.walls[to]) return refuse("A wall. No turn used.", "bump");
    if (to === map.exit && !run.hasKey) return refuse("The gate is locked. Find the key first.", "locked");
    run.turn++;
    const target = enemyAt(run, to);
    if (target) {
      const { name } = ENEMIES[target.kind];
      const dealt = Math.min(attack, target.hp);
      target.hp -= dealt;
      play(target.hp ? "hit" : "defeat");
      effects.push({ type: "strike", by: "player", dir: action });
      float(to, `−${dealt}`, "hit");
      say(target.hp ? `You hit the ${name} for ${dealt}.` : `You defeat the ${name}.`, "hit");
      if (!target.hp) map.enemies = map.enemies.filter(enemy => enemy.id !== target.id);
    } else {
      map.player = to;
      play("step");
      const item = map.items.find(({ pos }) => pos === to);
      if (item) {
        map.items = map.items.filter(other => other !== item);
        if (item.kind === "key") {
          run.hasKey = true;
          play("key");
          say("You take the key. The gate opens.", "good");
          float(to, "Key", "good");
        } else if (item.kind === "potion") {
          run.potions++;
          play("pack");
          say("You pack a potion.", "good");
          float(to, "Potion", "good");
        } else {
          const value = gemValue(run.floor);
          run.gems += value;
          play("gems");
          say(`You find ${value} gems.`, "good");
          float(to, `+${value}`, "good");
        }
      }
      if (to === map.exit) {
        if (run.floor === FLOORS) {
          run.phase = "won";
          play("won");
          say("You escape the dungeon!", "good");
        } else {
          run.phase = "upgrade";
          play("clear");
          run.offers = shuffle(UPGRADE_IDS, stream(run.seed, 100 + run.floor)).slice(0, 3);
          say(`Floor ${run.floor} cleared.`, "good");
        }
        return finish();
      }
    }
  }

  for (const enemy of map.enemies) {
    if (!enemy.ready) {
      enemy.ready = true;
      continue;
    }
    if (enemy.kind === "slime") enemy.ready = false;
    if (neighbors(enemy.pos).includes(map.player)) {
      const { name, damage } = ENEMIES[enemy.kind];
      effects.push({ type: "strike", by: enemy.id, dir: directionTo(enemy.pos, map.player) });
      if (run.guard > 0) {
        run.guard--;
        play("block");
        say(`Your buckler blocks the ${name}.`, "good");
        float(map.player, "Block", "good");
        continue;
      }
      run.hp = Math.max(0, run.hp - damage);
      play(`${enemy.kind}Hit`);
      say(`The ${name} hits you for ${damage}.`, "hurt");
      float(map.player, `−${damage}`, "hurt");
      if (!run.hp) {
        run.phase = "dead";
        play("dead");
        say("You fall.", "hurt");
        break;
      }
    } else if (enemy.kind !== "sentinel") {
      const to = pursue(run, enemy);
      if (to === null) continue;
      enemy.pos = to;
      play(`${enemy.kind}Move`);
    }
  }
  return finish();
}

/** Takes one of the offered upgrades and goes down to the next floor. */
export function choose(current: Run, id: UpgradeId): Run {
  if (current.phase !== "upgrade" || !current.offers.includes(id)) return current;
  const run = structuredClone(current);
  run.upgrades.push(id);
  run.offers = [];
  run.phase = "play";
  run.floor++;
  run.hasKey = false;
  run.map = buildFloor(run.seed, run.floor);
  const { maxHp, guard } = stats(run);
  if (id === "heart") run.hp = Math.min(maxHp, run.hp + 4);
  if (id === "charm") run.charms += CHARM_USES;
  run.guard = guard;
  run.log = [
    { turn: run.turn, parts: [{ text: `You go down to floor ${run.floor}.`, tone: "plain" as const }] },
    ...run.log,
  ].slice(0, LOG_LIMIT);
  return run;
}

export function upgradeInfo(run: Run, id: UpgradeId): { name: string; text: string; change: string } {
  const { maxHp, attack, potionHeal, guard } = stats(run);
  switch (id) {
    case "heart": return {
      name: "Stout Heart", text: "Raise maximum health by 4 and heal 4 now.", change: `Max health ${maxHp} → ${maxHp + 4}`,
    };
    case "edge": return {
      name: "Keen Edge", text: "Every hit you land does 1 more damage.", change: `Attack ${attack} → ${attack + 1}`,
    };
    case "charm": return {
      name: "Mending Charm", text: `Heals ${CHARM_HEAL} without using a turn. Two uses, then it is spent.`,
      change: `Charm uses ${run.charms} → ${run.charms + CHARM_USES}`,
    };
    case "buckler": return {
      name: "Buckler", text: "Blocks the first hit on every floor, whatever its damage.", change: `Blocks per floor ${guard} → ${guard + 1}`,
    };
    case "brew": return {
      name: "Strong Brew", text: "Every potion you drink heals 3 more.", change: `Potion heal ${potionHeal} → ${potionHeal + 3}`,
    };
  }
}
