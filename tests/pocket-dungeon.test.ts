import { describe, expect, it } from "vitest";
import { buildFloor, MIN_SPAWN_DISTANCE, problems, TEMPLATES } from "@/games/pocket-dungeon/floors";
import {
  CELLS, DIRS, distances, ENEMIES, FLOORS, neighbors, SIZE, step, type Enemy, type EnemyKind, type Item,
} from "@/games/pocket-dungeon/model";
import {
  act, choose, enemyAt, forecast, newRun, stats, threats, UPGRADE_IDS, type Action, type Run, type UpgradeId,
} from "@/games/pocket-dungeon/rules";
import { EMPTY_SAVE, record, restore } from "@/games/pocket-dungeon/save";
import { fit, pick, turnToward, view } from "@/games/pocket-dungeon/scene/camera";
import { project } from "@/games/pocket-dungeon/scene/math";
import { enemy as enemyModels, gate, hero, item as itemModels, Kit, trinket } from "@/games/pocket-dungeon/scene/models";
import type { Mesh } from "@/games/pocket-dungeon/scene/renderer";
import { STRIDE } from "@/games/pocket-dungeon/scene/sculpt";
import { sculptTerrain, tileAt } from "@/games/pocket-dungeon/scene/terrain";
import { schedule, SOUNDS } from "@/games/pocket-dungeon/sound";
import { timeline } from "@/games/pocket-dungeon/timeline";

const at = (x: number, y: number) => y * SIZE + x;
const ITEM: Record<string, Item["kind"]> = { k: "key", p: "potion", t: "treasure" };
const ENEMY: Record<string, EnemyKind> = { s: "slime", b: "skeleton", G: "sentinel" };

/** Builds a run from a sketch. Rows and columns that are left out become walls. */
function scene(rows: string[], changes: Partial<Run> = {}): Run {
  const run = newRun(1);
  const cells = Array.from({ length: CELLS }, (_, i) => rows[Math.floor(i / SIZE)]?.[i % SIZE] ?? "#");
  const find = (mark: string) => cells.indexOf(mark);
  const enemies: Enemy[] = cells.flatMap((c, pos) => ENEMY[c]
    ? [{ id: pos + 1, kind: ENEMY[c], pos, hp: ENEMIES[ENEMY[c]].hp, ready: ENEMY[c] !== "slime" }] : []);
  const items = cells.flatMap((c, pos) => ITEM[c] ? [{ kind: ITEM[c], pos }] : []);
  return {
    ...run,
    map: { template: 0, walls: cells.map(c => c === "#"), player: find("@"), exit: find("X"), enemies, items },
    ...changes,
  };
}

const text = (run: Run) => run.log[0]!.parts.map(part => part.text).join(" ");
const play = (run: Run, ...actions: Action[]) => actions.reduce((now, action) => act(now, action).run, run);
const only = (run: Run) => run.map.enemies[0]!;

describe("turn order", () => {
  it("moves the player one orthogonal tile and never wraps around an edge", () => {
    const run = scene(["...", ".@.", "..."]);
    expect(DIRS.map(dir => act(run, dir).run.map.player)).toEqual([at(1, 0), at(2, 1), at(1, 2), at(0, 1)]);
    expect(step(at(8, 3), "right")).toBe(-1);
    expect(step(at(0, 3), "left")).toBe(-1);
    expect(step(at(4, 0), "up")).toBe(-1);
    expect(step(at(4, 8), "down")).toBe(-1);
  });

  it("uses no turn for walls, board edges, the locked gate or an unusable heal", () => {
    const run = scene(["@X.", "#.b"], { potions: 1, charms: 1 });
    for (const action of ["up", "left", "down", "right", "potion", "charm"] as const) {
      const result = act(run, action);
      expect(result.run).toBe(run);
      expect(result.notice).toBeTruthy();
    }
    const empty = { ...run, potions: 0, charms: 0, hp: 5 };
    expect(act(empty, "potion").run).toBe(empty);
    expect(act(empty, "charm").run).toBe(empty);
  });

  it("resolves the player first, then each enemy exactly once in list order", () => {
    const run = scene(["b@b", "#.#", "#G#"], { hp: 12 });
    const { run: next, effects } = act(run, "wait");
    expect(next.turn).toBe(1);
    expect(next.hp).toBe(6);
    expect(effects.flatMap(e => e.type === "strike" ? [e.by] : [])).toEqual(run.map.enemies.slice(0, 2).map(e => e.id));
  });

  it("does not let a defeated enemy act, and stops acting once the player falls", () => {
    const weak = scene(["@b"]);
    only(weak).hp = 2;
    const won = act(weak, "right").run;
    expect(won.map.enemies).toEqual([]);
    expect(won.hp).toBe(12);
    expect(won.map.player).toBe(weak.map.player);

    const doomed = act(scene(["b@b"], { hp: 1 }), "wait");
    expect(doomed.run.phase).toBe("dead");
    expect(doomed.run.hp).toBe(0);
    expect(doomed.effects.filter(e => e.type === "strike")).toHaveLength(1);
    expect(act(doomed.run, "wait").run).toBe(doomed.run);
  });

  it("never mutates the run it was given", () => {
    const run = scene(["@pb.", "..s."], { hp: 6 });
    const before = structuredClone(run);
    for (const action of ["right", "down", "wait"] as const) act(run, action);
    expect(run).toEqual(before);
  });
});

describe("enemies", () => {
  it("slimes rest, then move, then rest", () => {
    let run = scene(["@......s"]);
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) seen.push(only(run = play(run, "wait")).pos);
    expect(seen).toEqual([7, 6, 6, 5, 5, 4]);
  });

  it("slimes also attack only every other turn", () => {
    let run = scene(["@s"]);
    const hp: number[] = [];
    for (let i = 0; i < 4; i++) hp.push((run = play(run, "wait")).hp);
    expect(hp).toEqual([12, 11, 11, 10]);
  });

  it("skeletons take the shortest way around walls every turn, then attack without moving", () => {
    let run = scene(["@#b", ".#.", "..."]);
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) seen.push(only(run = play(run, "wait")).pos);
    expect(seen).toEqual([at(2, 1), at(2, 2), at(1, 2), at(0, 2), at(0, 1), at(0, 1)]);
    expect(run.hp).toBe(9);
  });

  it("sentinels never move and attack only orthogonal neighbors", () => {
    const run = scene(["...", ".G.", "@.."]);
    const diagonal = play(run, "wait", "wait");
    expect(diagonal.hp).toBe(12);
    expect(only(diagonal).pos).toBe(at(1, 1));
    expect(play(diagonal, "right").hp).toBe(8);
  });

  it("enemies never share a tile, enter the player or stand on the gate", () => {
    let run = scene(["@.bb", "#X#s"], { hp: 12 });
    for (let i = 0; i < 5; i++) {
      run = play(run, "wait");
      const bodies = [run.map.player, run.map.exit, ...run.map.enemies.map(e => e.pos)];
      expect(new Set(bodies).size).toBe(bodies.length);
    }
  });
});

describe("combat", () => {
  it("attacks by moving into an enemy and stays in place", () => {
    const run = play(scene(["@b"]), "right");
    expect(run.map.player).toBe(0);
    expect(only(run).hp).toBe(3);
    expect(run.hp).toBe(9);
    expect(text(run)).toBe("You hit the Skeleton for 2. The Skeleton hits you for 3.");
  });

  it("forecasts exactly what attacking does, including other attackers and a buckler", () => {
    for (const upgrades of [[], ["edge"], ["buckler"], ["edge", "edge", "buckler"]] as UpgradeId[][]) {
      const run = scene(["#s#", "b@G", "#b#"], { upgrades, guard: stats({ upgrades }).guard });
      run.map.enemies[0]!.ready = true;
      for (const dir of DIRS) {
        const enemy = enemyAt(run, step(run.map.player, dir))!;
        const plan = forecast(run, enemy);
        const next = act(run, dir).run;
        expect(run.hp - next.hp).toBe(plan.taken);
        expect(next.map.enemies.find(e => e.id === enemy.id)?.hp ?? 0).toBe(plan.left);
      }
    }
  });

  it("marks threatened tiles exactly", () => {
    for (const guard of [0, 1, 2]) {
      const run = scene([".....", ".G.b.", "..@.."], { guard });
      const marks = threats(run);
      expect(marks.get(at(2, 1))).toBe([7, 3, 0][guard]);
      for (const action of [...DIRS, "wait"] as const) {
        const { run: next, notice } = act(run, action);
        if (!notice) expect(run.hp - next.hp).toBe(marks.get(next.map.player) ?? 0);
      }
    }
    expect(threats(scene(["@s"])).size).toBe(0);
  });

  it("blocks one hit per buckler, and refills on the next floor", () => {
    const run = scene(["@b"], { upgrades: ["buckler"], guard: 1 });
    expect(play(run, "wait")).toMatchObject({ hp: 12, guard: 0 });
    expect(play(run, "wait", "wait").hp).toBe(9);
  });

  it("potions use a turn and the charm does not", () => {
    const run = scene(["@b"], { hp: 5, potions: 1, charms: 1 });
    expect(play(run, "potion")).toMatchObject({ hp: 7, potions: 0, turn: 1 });
    expect(play(run, "charm")).toMatchObject({ hp: 11, charms: 0, turn: 0 });
    expect(play({ ...run, hp: 11 }, "charm").hp).toBe(12);
  });
});

describe("key, exit and progression", () => {
  it("opens the gate only with the key, and enemies do not act after leaving", () => {
    const run = scene(["@kX", "b.."]);
    const held = play(run, "right");
    expect(held).toMatchObject({ hasKey: true, phase: "play" });
    expect(held.map.items).toEqual([]);
    const left = play(held, "right");
    expect(left).toMatchObject({ phase: "upgrade", hp: held.hp, turn: 2, floor: 1 });
    expect(new Set(left.offers).size).toBe(3);
    expect(act(left, "wait").run).toBe(left);
  });

  it("collects potions and treasure", () => {
    expect(play(scene(["@pt"], { floor: 3 }), "right", "right")).toMatchObject({ potions: 1, gems: 15 });
  });

  it("applies every upgrade and starts a clean floor", () => {
    for (const id of UPGRADE_IDS) {
      const run = scene(["@X"], { phase: "upgrade", offers: [id], hp: 7, hasKey: true });
      const next = choose(run, id);
      expect(next).toMatchObject({ floor: 2, phase: "play", hasKey: false, offers: [], upgrades: [id] });
      expect(next.map).toEqual(buildFloor(run.seed, 2));
      expect([next.hp, stats(next).maxHp, stats(next).attack, next.charms, next.guard, stats(next).potionHeal]).toEqual({
        heart: [11, 16, 2, 0, 0, 5], edge: [7, 12, 3, 0, 0, 5], charm: [7, 12, 2, 2, 0, 5],
        buckler: [7, 12, 2, 0, 1, 5], brew: [7, 12, 2, 0, 0, 8],
      }[id]);
    }
  });

  it("ignores an upgrade that was not offered", () => {
    const run = scene(["@X"], { phase: "upgrade", offers: ["edge"] });
    expect(choose(run, "heart")).toBe(run);
    expect(choose(scene(["@X"]), "edge").floor).toBe(1);
  });

  it("wins on leaving the last floor", () => {
    expect(play(scene(["@X"], { floor: FLOORS, hasKey: true }), "right").phase).toBe("won");
  });
});

describe("floors", () => {
  const seeds = Array.from({ length: 600 }, (_, i) => Math.imul(i, 0x9e3779b1) >>> 0);

  it("are 9×9 and mark one spawn, one exit and at least one key spot", () => {
    for (const { rows } of TEMPLATES) {
      expect(rows.map(row => row.length)).toEqual(Array(SIZE).fill(SIZE));
      const count = (mark: string) => [...rows.join("")].filter(tile => tile === mark).length;
      expect([count("S"), count("X")]).toEqual([1, 1]);
      expect(count("K")).toBeGreaterThan(0);
    }
  });

  it("are connected, fair and free of overlaps for every seed", () => {
    const used = new Set<number>();
    for (const seed of seeds) {
      for (let number = 1; number <= FLOORS; number++) {
        const floor = buildFloor(seed, number);
        used.add(floor.template);
        expect(problems(floor)).toEqual([]);
        // Checked again here without the generator's own validator.
        const { walls, player, exit, enemies, items } = floor;
        const walk = distances(player, pos => walls[pos]! || pos === exit);
        expect(walk[items.find(i => i.kind === "key")!.pos]).toBeGreaterThan(0);
        expect(neighbors(exit).some(pos => walk[pos]! >= 0)).toBe(true);
        for (const enemy of enemies) expect(walk[enemy.pos]).toBeGreaterThanOrEqual(MIN_SPAWN_DISTANCE[enemy.kind]);
        const all = [player, exit, ...enemies.map(e => e.pos), ...items.map(i => i.pos)];
        expect(new Set(all).size).toBe(all.length);
        expect(all.some(pos => walls[pos])).toBe(false);
      }
    }
    expect(used.size).toBe(TEMPLATES.length);
  });

  it("repeat for a seed, vary between seeds and use five different rooms in most runs", () => {
    expect(buildFloor(77, 3)).toEqual(buildFloor(77, 3));
    expect(new Set(seeds.map(seed => JSON.stringify(buildFloor(seed, 1)))).size).toBeGreaterThan(550);
    const varied = seeds.filter(seed => new Set([1, 2, 3, 4, 5].map(n => buildFloor(seed, n).template)).size === 5);
    expect(varied.length).toBeGreaterThan(seeds.length * 0.8);
  });

  it("reports broken floors", () => {
    expect(problems(scene(["@....#k", "......#", ".....X#"]).map)).toContain("sealed area");
    expect(problems(scene(["@....G.k", "########"]).map)).toContain("key not safely reachable");
    expect(problems(scene(["@b...k.X"]).map)).toContain("enemy too close to spawn");
    const crowded = scene(["@.....k.X"]).map;
    crowded.items.push({ kind: "potion", pos: crowded.player });
    expect(problems(crowded)).toContain("overlap");
  });
});

/** A plain, careful player: strike first, step around danger, drink when low. */
function bot(run: Run): Action {
  const { player, walls, exit, items, enemies } = run.map;
  const { maxHp, potionHeal } = stats(run);
  const danger = threats(run);
  if (run.charms && maxHp - run.hp >= 6) return "charm";
  if (run.potions && run.hp <= 5 && (maxHp - run.hp >= potionHeal || run.hp <= 3)) return "potion";
  const near = DIRS.filter(dir => { const e = enemyAt(run, step(player, dir)); return e && e.kind !== "sentinel"; });
  if (near.length) return near.sort((a, b) => enemyAt(run, step(player, a))!.hp - enemyAt(run, step(player, b))!.hp)[0]!;
  const hunters = enemies.filter(e => e.kind !== "sentinel");
  const away = distances(player, pos => walls[pos]! || pos === exit);
  // Impatient now and then, so an enemy stuck behind a sentinel can't stall the run.
  if (run.turn % 6 && hunters.some(e => away[e.pos] === 2 && e.ready) && !danger.has(player)) return "wait";

  const statues = enemies.filter(e => e.kind === "sentinel").flatMap(e => [e.pos, ...neighbors(e.pos)]);
  const open = distances(player, pos => walls[pos]! || pos === exit || statues.includes(pos));
  const wanted = items.filter(i => open[i.pos] !== -1).map(i => i.pos);
  const goals = wanted.length ? wanted : [exit];
  let best: { dir: Action; score: number } = { dir: "wait", score: Infinity };
  for (const goal of goals) {
    const field = distances(goal, pos => walls[pos]! || statues.includes(pos) || (pos === exit && goal !== exit));
    for (const dir of DIRS) {
      const to = step(player, dir);
      if (to < 0 || field[to] === -1 || walls[to]) continue;
      const score = field[to]! + (run.turn % 7 ? (danger.get(to) ?? 0) * 3 : 0);
      if (score < best.score) best = { dir, score };
    }
  }
  return best.dir;
}

function botRun(seed: number): Run {
  let run = newRun(seed);
  for (let i = 0; i < 900 && (run.phase === "play" || run.phase === "upgrade"); i++) {
    if (run.phase === "upgrade") {
      const pick = (["edge", "heart", "buckler", "charm", "brew"] as const).find(id => run.offers.includes(id))!;
      run = choose(run, pick);
    } else {
      run = act(run, bot(run)).run;
    }
  }
  return run;
}

describe("whole runs", () => {
  it("can be finished by careful play, but are not free", () => {
    const runs = Array.from({ length: 150 }, (_, seed) => botRun(seed));
    const wins = runs.filter(run => run.phase === "won").length;
    expect(runs.every(run => run.phase === "won" || run.phase === "dead")).toBe(true);
    expect(wins).toBeGreaterThan(75);
    expect(wins).toBeLessThan(135);
  }, 20_000);
});

describe("sound", () => {
  const cues = (run: Run, action: Action) => act(run, action).effects.flatMap(e => e.type === "sound" ? [e.cue] : []);

  it("gives every action a sound that matches what happened", () => {
    const near = scene(["#@X", "k.p", "ts."], { hp: 5, potions: 1, charms: 1 });
    expect(cues(near, "down")).toEqual(["step"]);
    expect(cues(near, "wait")).toEqual(["wait"]);
    expect(cues(near, "potion")).toEqual(["drink"]);
    expect(cues(near, "charm")).toEqual(["charm"]);
    expect(cues(near, "left")).toEqual(["bump"]);
    expect(cues(near, "up")).toEqual(["bump"]);
    expect(cues(near, "right")).toEqual(["locked"]);
    expect(cues({ ...near, potions: 0 }, "potion")).toEqual(["refuse"]);
    expect(cues({ ...near, charms: 0 }, "charm")).toEqual(["refuse"]);
    expect(cues({ ...near, hasKey: true }, "right")).toEqual(["step", "clear"]);
    expect(cues({ ...near, hasKey: true, floor: FLOORS }, "right")).toEqual(["step", "won"]);

    const center = scene(["#t#", "k@p", "#s#"]);
    expect(cues(center, "left")).toEqual(["step", "key"]);
    expect(cues(center, "right")).toEqual(["step", "pack"]);
    expect(cues(center, "up")).toEqual(["step", "gems"]);
    expect(cues(center, "down")).toEqual(["hit"]);
    expect(cues({ ...center, upgrades: ["edge"] }, "down")).toEqual(["defeat"]);
  });

  it("gives enemies their own move, attack and block sounds, and none while they rest", () => {
    expect(cues(scene(["@..s"]), "wait")).toEqual(["wait"]);
    expect(cues(play(scene(["@..s"]), "wait"), "wait")).toEqual(["wait", "slimeMove"]);
    expect(cues(scene(["@..b"]), "wait")).toEqual(["wait", "skeletonMove"]);
    expect(cues(scene(["@..G"]), "wait")).toEqual(["wait"]);
    expect(cues(play(scene(["@s"]), "wait"), "wait")).toEqual(["wait", "slimeHit"]);
    expect(cues(scene(["@b"]), "wait")).toEqual(["wait", "skeletonHit"]);
    expect(cues(scene(["@G"]), "wait")).toEqual(["wait", "sentinelHit"]);
    expect(cues(scene(["@b"], { guard: 1 }), "wait")).toEqual(["wait", "block"]);
    expect(cues(scene(["@b"], { hp: 1 }), "wait")).toEqual(["wait", "skeletonHit", "dead"]);
  });

  it("plays you first, then separate hits, with one set of footsteps per enemy kind", () => {
    const crowd = schedule(act(scene(["b@b......", "#.#......", "#b..b...b"]), "down").effects);
    expect(crowd.filter(({ cue }) => cue === "skeletonMove")).toHaveLength(1);
    expect(crowd[0]).toEqual({ cue: "step", at: 0 });
    const hits = schedule(act(scene(["b@b", "#b#"], { hp: 9 }), "wait").effects);
    expect(hits.map(({ cue }) => cue)).toEqual(["wait", "skeletonHit", "skeletonHit", "skeletonHit", "dead"]);
    const times = hits.map(({ at }) => at);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
  });

  it("has a short, audible recipe for every cue", () => {
    for (const layers of Object.values(SOUNDS)) {
      expect(layers.length).toBeGreaterThan(0);
      for (const { from, to = from, length, gain } of layers) {
        expect(Math.min(from, to)).toBeGreaterThan(20);
        expect(length).toBeGreaterThan(0.02);
        expect(gain > 0 && gain < 1).toBe(true);
      }
    }
  });
});

describe("3D scene", () => {
  const cameras = [1.25, 1, 1.6].flatMap(aspect => {
    const lens = fit(aspect, 0.88, 0.05);
    return [-0.05, 0, 0.05].map(yaw => view(lens, yaw, 0.88));
  });

  it("keeps the whole board in the picture at any shape", () => {
    for (const camera of cameras) for (const x of [-5, 5]) for (const z of [-5, 5]) for (const y of [-1.1, 1.1]) {
      const [sx, sy] = project(camera.matrix, [x, y, z]);
      expect(Math.max(Math.abs(sx), Math.abs(sy))).toBeLessThan(1);
    }
  });

  it("finds the tile under the pointer for every tile", () => {
    for (const camera of cameras) for (let pos = 0; pos < CELLS; pos++) {
      const [x, z] = tileAt(pos);
      for (const [dx, dz] of [[0, 0], [0.45, 0.45], [-0.45, -0.45]] as const) {
        const [sx, sy] = project(camera.matrix, [x + dx, 0, z + dz]);
        expect(pick(camera, sx, sy, () => 0)).toBe(pos);
      }
    }
    expect(pick(cameras[0]!, 0.99, 0.99, () => 0)).toBeNull();
  });

  it("picks a character by its head and a wall by its top, not the tile behind", () => {
    const camera = cameras[1]!;
    const above = (pos: number, height: number) => {
      const [x, z] = tileAt(pos);
      const [sx, sy] = project(camera.matrix, [x, height, z]);
      return [sx, sy] as const;
    };
    expect(pick(camera, ...above(at(4, 4), 1), pos => pos === at(4, 4) ? 1.16 : 0)).toBe(at(4, 4));
    expect(pick(camera, ...above(at(4, 4), 1), () => 0)).toBe(at(4, 3));
    expect(pick(camera, ...above(at(2, 6), 0.46), pos => pos === at(2, 6) ? 0.46 : 0)).toBe(at(2, 6));
  });

  it("sculpts every model and floor from finite, unit-normal vertices", () => {
    const built: number[][] = [];
    const kit = new Kit(data => { built.push(data); return {} as Mesh; });
    hero(kit);
    gate(kit);
    for (const make of [...Object.values(enemyModels), ...Object.values(itemModels), ...Object.values(trinket)]) make(kit);
    for (let floor = 1; floor <= FLOORS; floor++) {
      const { walls, player } = buildFloor(9, floor);
      built.push(sculptTerrain(walls, player, floor, 9));
    }
    expect(built.length).toBeGreaterThan(25);
    for (const data of built) {
      expect(data.length % (STRIDE * 3)).toBe(0);
      expect(data.every(Number.isFinite)).toBe(true);
      for (let i = 0; i < data.length; i += STRIDE * 97) expect(Math.hypot(data[i + 3]!, data[i + 4]!, data[i + 5]!)).toBeCloseTo(1, 3);
    }
  });

  it("times each hit and its number to the matching sound", () => {
    const { effects } = act(scene(["#b#", "b@b", "#.#"], { guard: 1 }), "up");
    const { strikes, floats } = timeline(effects);
    const heard = schedule(effects).filter(({ cue }) => cue === "block" || cue.endsWith("Hit"));
    expect(strikes[0]).toEqual({ by: "player", dir: "up", at: 0 });
    expect(strikes.slice(1).map(({ at }) => at)).toEqual(heard.map(({ at }) => at));
    expect(floats.map(({ text }) => text)).toEqual(["−2", "Block", "−3", "−3"]);
    const times = floats.map(({ at }) => at);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
  });

  it("turns characters the short way around", () => {
    expect(turnToward(3, -3, 1)).toBeCloseTo(2 * Math.PI - 3);
    expect(turnToward(0, 1, 0.5)).toBeCloseTo(0.5);
  });
});

describe("saving", () => {
  it("turns sound on for saves made before the setting existed, and keeps a mute", () => {
    const { sound, ...old } = record(EMPTY_SAVE, newRun(5));
    expect(sound).toBe(true);
    expect(restore(JSON.stringify(old))).toEqual({ damaged: false, save: { ...old, sound: true } });
    expect(restore(JSON.stringify({ ...old, sound: false })).save.sound).toBe(false);
  });

  const wrap = (run: Run) => JSON.stringify(record(EMPTY_SAVE, run));

  it("restores the exact run after every turn, and it plays on identically", () => {
    for (const seed of [3, 11, 42]) {
      let live = newRun(seed);
      let loaded = live;
      for (let i = 0; i < 400 && (live.phase === "play" || live.phase === "upgrade"); i++) {
        const result = restore(wrap(loaded));
        expect(result.damaged).toBe(false);
        expect(result.save.run).toStrictEqual(live);
        const advance = (run: Run) => run.phase === "upgrade" ? choose(run, run.offers[0]!) : act(run, bot(run)).run;
        live = advance(live);
        loaded = advance(result.save.run!);
      }
      expect(loaded).toEqual(live);
      expect(live.floor).toBeGreaterThan(1);
    }
  });

  it("clears finished runs and keeps the best records", () => {
    const won = record({ ...EMPTY_SAVE, bestGems: 20 }, { ...newRun(1), phase: "won", gems: 35 });
    expect(won).toMatchObject({ run: null, wins: 1, bestGems: 35 });
    expect(record(won, { ...newRun(1), phase: "dead", gems: 5 })).toMatchObject({ run: null, wins: 1, bestGems: 35 });
  });

  it("drops damaged runs without losing records", () => {
    const good = newRun(5);
    const { map } = good;
    const damage: unknown[] = [
      { hp: 0 }, { hp: 99 }, { floor: 6 }, { floor: 2 }, { seed: -1 }, { phase: "won" }, { hasKey: true },
      { potions: -1 }, { guard: 1 }, { offers: ["edge"] }, { log: null }, { map: null }, { upgrades: ["laser"] },
      { map: { ...map, player: 81 } }, { map: { ...map, player: map.walls.indexOf(true) } },
      { map: { ...map, walls: map.walls.slice(1) } }, { map: { ...map, items: [] } },
      { map: { ...map, enemies: [...map.enemies, map.enemies[0]] } },
      { map: { ...map, enemies: [{ ...map.enemies[0], kind: "toString" }] } },
      { map: { ...map, enemies: [{ ...map.enemies[0], pos: map.player }] } },
    ];
    expect(restore(wrap(good)).save.run).toEqual(good);
    for (const change of damage) {
      const raw = JSON.stringify({ run: { ...good, ...(change as object) }, wins: 2, bestGems: 40, tutorialSeen: true, sound: false });
      expect(restore(raw), JSON.stringify(change).slice(0, 80)).toEqual({
        damaged: true, save: { run: null, wins: 2, bestGems: 40, tutorialSeen: true, sound: false },
      });
    }
    expect(restore("{")).toEqual({ damaged: true, save: EMPTY_SAVE });
    expect(restore("null").save).toEqual(EMPTY_SAVE);
    expect(restore(null)).toEqual({ damaged: false, save: EMPTY_SAVE });
  });
});
