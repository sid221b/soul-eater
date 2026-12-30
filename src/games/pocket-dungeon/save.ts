import { TEMPLATES } from "./floors";
import { CELLS, distances, ENEMIES, FLOORS, neighbors } from "./model";
import { LOG_LIMIT, stats, UPGRADE_IDS, type Run } from "./rules";

export const SAVE_KEY = "pocket-dungeon:v1";

export interface SaveFile {
  /** The run to continue. Finished runs are cleared. */
  run: Run | null;
  wins: number;
  bestGems: number;
  tutorialSeen: boolean;
  sound: boolean;
}

export const EMPTY_SAVE: SaveFile = { run: null, wins: 0, bestGems: 0, tutorialSeen: false, sound: true };

const natural = (n: unknown, max = Number.MAX_SAFE_INTEGER): n is number =>
  Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= max;

/** Rejects anything the rules could not have produced, so a bad save can't strand a player. */
function validRun(run: Run): boolean {
  const { map } = run;
  const tile = (pos: unknown): pos is number => natural(pos, CELLS - 1) && map.walls[pos] === false;
  if (!natural(run.seed, 2 ** 32 - 1) || !natural(run.floor, FLOORS) || run.floor < 1 || !natural(run.turn)) return false;
  if (run.phase !== "play" && run.phase !== "upgrade") return false;
  if (run.upgrades.length !== run.floor - 1 || !run.upgrades.every(id => UPGRADE_IDS.includes(id))) return false;
  const choosing = run.phase === "upgrade";
  if (run.offers.length !== (choosing ? 3 : 0) || new Set(run.offers).size !== run.offers.length ||
      !run.offers.every(id => UPGRADE_IDS.includes(id)) || (choosing && run.floor === FLOORS)) return false;

  const { maxHp, guard } = stats(run);
  if (!natural(run.hp, maxHp) || run.hp < 1 || typeof run.hasKey !== "boolean" || !natural(run.potions) ||
      !natural(run.charms) || !natural(run.guard, guard) || !natural(run.gems)) return false;

  if (!natural(map.template, TEMPLATES.length - 1) || map.walls.length !== CELLS ||
      !map.walls.every(wall => typeof wall === "boolean") || !tile(map.exit) || !tile(map.player)) return false;
  if ((map.player === map.exit) !== choosing) return false;
  if (!map.enemies.every(e => Object.hasOwn(ENEMIES, e.kind) && tile(e.pos) && natural(e.id) &&
      natural(e.hp, ENEMIES[e.kind].hp) && e.hp > 0 && typeof e.ready === "boolean" &&
      (e.ready || e.kind === "slime"))) return false;
  if (!map.items.every(i => ["key", "potion", "treasure"].includes(i.kind) && tile(i.pos))) return false;
  const bodies = [map.player, map.exit, ...map.enemies.map(e => e.pos)].slice(choosing ? 1 : 0);
  if (new Set(bodies).size !== bodies.length || new Set(map.enemies.map(e => e.id)).size !== map.enemies.length ||
      new Set(map.items.map(i => i.pos)).size !== map.items.length) return false;

  // Without a key to find, or a way to the gate, the floor could never be finished.
  const keys = map.items.filter(i => i.kind === "key");
  if (keys.length !== (run.hasKey ? 0 : 1)) return false;
  const walk = distances(map.player, pos => map.walls[pos]! || pos === map.exit);
  if (keys.some(({ pos }) => walk[pos] === -1) || !neighbors(map.exit).some(pos => walk[pos] !== -1)) return false;

  return run.log.length <= LOG_LIMIT && run.log.every(({ turn, parts }) => natural(turn) && parts.length > 0 &&
    parts.every(part => typeof part.text === "string" && ["good", "hit", "hurt", "plain"].includes(part.tone)));
}

/** Reads a save. A damaged run is dropped and reported, while records are kept. */
export function restore(raw: string | null): { save: SaveFile; damaged: boolean } {
  if (!raw) return { save: EMPTY_SAVE, damaged: false };
  let data: Partial<SaveFile> | null;
  try {
    data = JSON.parse(raw);
  } catch {
    return { save: EMPTY_SAVE, damaged: true };
  }
  if (typeof data !== "object" || data === null) return { save: EMPTY_SAVE, damaged: true };
  let run: Run | null = null;
  try {
    if (data.run && validRun(data.run)) run = data.run;
  } catch {
    // Missing nested fields throw above. Treat them like any other invalid run.
  }
  return {
    save: {
      run,
      wins: natural(data.wins) ? data.wins : 0,
      bestGems: natural(data.bestGems) ? data.bestGems : 0,
      tutorialSeen: data.tutorialSeen === true,
      sound: data.sound !== false, // Earlier v1 saves predate this setting.
    },
    damaged: Boolean(data.run) && !run,
  };
}

/** Files the current run, or clears it and updates the records once it is over. */
export function record(save: SaveFile, run: Run): SaveFile {
  if (run.phase === "play" || run.phase === "upgrade") return { ...save, run };
  return {
    ...save,
    run: null,
    wins: save.wins + Number(run.phase === "won"),
    bestGems: Math.max(save.bestGems, run.gems),
  };
}
