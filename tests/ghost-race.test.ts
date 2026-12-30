import { describe, expect, it, vi } from "vitest";
import { courses, floor, spawnX } from "@/games/ghost-race/courses";
import { canClear, generateLevel } from "@/games/ghost-race/infinite";
import { canEquip, outfits } from "@/games/ghost-race/outfits";
import { launchRules, physics, spawn, step } from "@/games/ghost-race/physics";
import { Race } from "@/games/ghost-race/race";
import { decode, defaults, encode, ghostAt, historySize, maxTicks, persist, sampleTicks } from "@/games/ghost-race/replay";

const ridge = courses[0]!;
const edge = ridge.platforms[0]!.end;
const ms = 1000 / physics.hz;

describe("platform physics", () => {
  it("launches grounded runners automatically, but lets airborne runners pass over a spring", () => {
    const course = courses[5]!;
    const pad = course.launchers[0]!;
    const p = { ...spawn(), x: pad.x };
    expect(step(p, course, 1, false, 1)).toBe("spring");
    expect(p.vy).toBe(-launchRules.springImpulse);
    expect(step(p, course, 1, false, 2)).toBe("running");
    expect(p.grounded).toBe(false);
  });

  it("allows exactly one extra jump inside a ring and requires a jump press", () => {
    const course = courses[6]!;
    const ring = course.launchers[0]!;
    const p = { ...spawn(), x: ring.x, y: ring.y + 7, grace: 0, grounded: false };
    expect(step(p, course, 1, false, 1)).toBe("running");
    expect(step(p, course, 1, true, 2)).toBe("ring");
    expect(p.vy).toBe(-physics.impulse);
    expect(step(p, course, 1, true, 3)).toBe("running");
    expect(p.vy).toBeGreaterThan(-physics.impulse);
  });

  it("jumps once, reaches the expected apex and lands without sinking", () => {
    const p = spawn();
    let apex = floor;
    for (let i = 0; i < 95; i++) {
      step(p, ridge, 0, i === 0 || i === 28, i);
      apex = Math.min(apex, p.y);
    }
    expect(floor - apex).toBeCloseTo(40.5, 0);
    expect(p).toMatchObject({ grounded: true, y: floor, vy: 0 });
  });

  it.each([5, physics.grace + 1])("checks coyote time %i ticks off the ledge", (delay) => {
    const p = { ...spawn(), x: edge + physics.halfWidth };
    for (let i = 0; i < delay; i++) step(p, ridge, 0, false, i);
    step(p, ridge, 0, true, delay);
    expect(p.vy < 0).toBe(delay < physics.grace);
  });

  it("consumes a buffered jump on landing, but expires an early press", () => {
    for (const y of [4, 30]) {
      const p = { ...spawn(), grounded: false, grace: 0, y: floor - y };
      for (let i = 0; i < 40; i++) step(p, ridge, 0, i === 0, i);
      expect(p.grounded).toBe(y === 30);
      expect(p.buffer).toBe(0);
    }
  });

  it("blocks both cliff faces, detects spikes and resets below the world", () => {
    const p = { ...spawn(), y: floor + 1, x: edge + physics.halfWidth };
    step(p, ridge, -1, false, 1);
    expect(p.x).toBe(edge + physics.halfWidth);
    p.x = ridge.platforms[1]!.x - physics.halfWidth;
    step(p, ridge, 1, false, 2);
    expect(p.x).toBe(ridge.platforms[1]!.x - physics.halfWidth);
    p.y = physics.abyss;
    expect(step(p, ridge, 0, false, 3)).toBe("fell");
    const spike = ridge.spikes[0]!;
    p.x = spike.x;
    p.y = spike.y;
    expect(step(p, ridge, 0, false, 4)).toBe("hit");
  });
});

// Drive real inputs at full speed; don't teleport across gaps or skip the timer.
function run(race: Race, index: number, wait = 0, finalStar = true) {
  race.start(index);
  race.advance(0);
  const jumps = [
    ...race.course.platforms.slice(0, -1)
      .filter(p => !race.course.launchers.some(l => l.kind === "spring" && l.x >= p.x && l.x < p.end))
      .map(p => p.end - 17),
    ...race.course.launchers.filter(l => l.kind === "ring").map(l => l.x),
    ...race.course.spikes.map(s => s.x - 32),
    ...(finalStar ? [race.course.finish - 59] : []),
  ].sort((a, b) => a - b);
  for (let i = 1; i < wait + 45 * physics.hz; i++) {
    if (race.phase === "running" && race.ticks >= wait) race.press(1, "right");
    if (race.player.x >= (jumps[0] ?? Infinity)) {
      race.press(2, "jump");
      race.release(2);
      jumps.shift();
    }
    race.advance(i * ms);
    if (race.phase === "ready" || race.phase === "results") break;
  }
  expect(race.phase, `${race.course.name}: ${race.failure}, next jump at ${jumps[0]}`).toBe("results");
}

describe("Infinite mode", () => {
  it("recreates each seed independently and rejects broken layouts", () => {
    const first = generateLevel(11);
    expect(() => generateLevel(10)).toThrow(RangeError);
    expect(() => generateLevel(NaN)).toThrow(RangeError);
    expect(generateLevel(12).platforms).not.toEqual(first.platforms);
    expect(generateLevel(11)).toEqual(first);
    expect(canClear({ ...first, platforms: first.platforms.slice(0, 1) })).toBe(false);
    for (const level of [11, 14, 15, 16, 20, 39, 40, 120, 1001, 1234567]) {
      const layout = generateLevel(level);
      expect(canClear(layout)).toBe(true);
      expect(layout.infinite!.moons.length > 0).toBe(level % 5 === 0);
      expect(layout.infinite!.tier).toBe(Math.min(6, Math.floor((level - 11) / 5) + 1));
    }
  });

  it("applies low gravity only when jumping off a blue strip and restores gravity on landing", () => {
    const trial = generateLevel(15);
    const ledge = trial.infinite!.moons[0]!;
    const player = { ...spawn(), x: ledge.end - 17, y: ledge.y, vx: physics.speed };
    step(player, trial, 1, true, 1);
    expect(player.moon).toBe(true);
    for (let tick = 2; tick <= 175 && !player.grounded; tick++) step(player, trial, 1, false, tick);
    expect(player.grounded).toBe(true);
    expect(player.x).toBeGreaterThan(ledge.end + 116);
    expect(player.moon).toBe(false);
  });

  it("upgrades old completions, gates new levels, and keeps a bounded, replayable history", () => {
    const campaign = new Race(defaults());
    campaign.start(10);
    expect(campaign.phase).toBe("select");
    for (let i = 0; i < courses.length; i++) run(campaign, i);
    const old = JSON.parse(encode(campaign.save));
    old.unlocked = 10;
    delete old.recent;
    const race = new Race(decode(JSON.stringify(old)));
    expect(race.save.unlocked).toBe(11);
    race.start(11);
    expect(race.phase).toBe("select");
    expect(canEquip(outfits.length + 1, race.save.stars, race.save.unlocked)).toBe(false);
    for (let i = 10; i < 20; i++) {
      run(race, i);
      expect(race.pickups.size).toBe(3);
      expect(race.save.unlocked).toBe(i + 2);
      expect(race.save.recent.length).toBeLessThanOrEqual(historySize);
    }
    expect(canEquip(outfits.length + 1, race.save.stars, race.save.unlocked)).toBe(true);
    race.save.outfit = outfits.length + 1;
    const loaded = new Race(decode(encode(race.save)));
    expect(loaded.save).toEqual(race.save);
    expect(loaded.save.bests).toEqual(campaign.save.bests);
    expect(loaded.save.recent.map(record => record.index)).toEqual([19, 18, 17, 16, 15]);
    loaded.start(19);
    loaded.advance(0);
    for (let i = 1; i <= 10; i++) loaded.advance(250 * i);
    expect(loaded.view().ghost).not.toBeNull();
    const before = loaded.best!;
    loaded.restart();
    expect(loaded.course).toEqual(race.course);
    run(loaded, 19, 60);
    expect(loaded.best!.ghost).toBe(before.ghost);
    expect(loaded.save.unlocked).toBe(21);
    run(loaded, 20);
    expect(loaded.save.unlocked).toBe(22);
    const malformed = JSON.parse(encode(loaded.save));
    malformed.recent[0].version = "old";
    malformed.recent[1].ghost = [1];
    const repaired = decode(JSON.stringify(malformed));
    expect(repaired.recent[0]!.ghost).toBeNull();
    expect(repaired.recent[1]!.ghost).toBeNull();
    expect(repaired.recent[2]!.ghost).not.toBeNull();
  });
});

describe("race clock and inputs", () => {
  it("gates levels and completes all ten in order with all stars and viable times", () => {
    const race = new Race(defaults());
    race.select(9);
    race.start();
    race.restart();
    expect(race.phase).toBe("select");
    expect(courses).toHaveLength(10);
    courses.forEach((_, i) => {
      run(race, i);
      expect(race.pickups.size, race.course.name).toBe(3);
      expect(race.save.stars[i]).toBe(3);
      expect(race.ticks / physics.hz).toBeGreaterThanOrEqual(15);
      expect(race.ticks / physics.hz).toBeLessThan(40);
    });
    race.save.outfit = 5;
    expect(decode(encode(race.save))).toEqual(race.save);
    expect(decode(encode({ ...defaults(), outfit: 5 })).outfit).toBe(0);
    expect(decode(encode({ ...defaults(), outfit: 1 })).outfit).toBe(1);
  });

  it("resets buffered and held input, position and recording after death or R", () => {
    const race = new Race(defaults());
    race.restart();
    race.advance(0);
    race.press("D", "right");
    for (let i = 1; i <= 240; i++) race.advance(i * ms);
    expect(race.phase).toBe("ready");
    expect(race.failure).toBe("fell");
    expect(race.ticks).toBe(0);
    expect(race.player).toEqual(spawn());
    race.press(5, "jump");
    race.restart();
    expect(race.failure).toBeNull();
    race.advance(5000);
    race.advance(5100);
    expect(race.player).toEqual(spawn());
    expect(race.best).toBeNull();
  });

  it("only resets after the third gap if the player hits the spikes, even with a ghost", () => {
    const race = new Race(defaults());
    run(race, 0);
    const best = race.best;
    const spike = ridge.spikes[0]!;
    for (const jumpSpikes of [false, true]) {
      race.restart();
      race.advance(0);
      race.press(1, "right");
      const jumps = ridge.platforms.slice(0, 3).map(p => p.end - 17);
      if (jumpSpikes) jumps.push(spike.x - 32);
      let landed = false;
      for (let i = 1; i <= 650; i++) {
        if (race.player.x >= (jumps[0] ?? Infinity)) {
          race.press(2, "jump");
          race.release(2);
          jumps.shift();
        }
        race.advance(i * ms);
        if (race.phase === "ready") break;
        if (!landed && race.player.x > ridge.platforms[3]!.x && race.player.grounded) {
          landed = true;
          expect(race.view().ghost).not.toBeNull();
          expect(race.failure).toBeNull();
        }
      }
      expect(landed).toBe(true);
      expect(race.best).toBe(best);
      if (jumpSpikes) {
        expect(race.phase).toBe("running");
        expect(race.player.x).toBeGreaterThan(spike.x + spike.width);
        expect(race.failure).toBeNull();
      } else {
        expect(race.phase).toBe("ready");
        expect(race.failure).toBe("hit");
      }
    }
  });

  it("tracks simultaneous pointers independently, including duplicate bindings", () => {
    const race = new Race(defaults());
    race.restart();
    race.advance(0);
    race.press(1, "right");
    race.press(2, "right");
    race.release(1);
    race.press(3, "jump");
    race.release(3);
    race.advance(50);
    expect(race.player.x).toBeGreaterThan(spawnX);
    expect(race.player.y).toBeLessThan(floor);
  });

  it("synchronizes both actors across countdown, pause and 30–240 Hz rendering", () => {
    const race = new Race(defaults());
    run(race, 0);
    for (const fps of [30, 60, 90, 120, 144, 240]) {
      race.start();
      race.press(1, "right");
      for (let i = 0; i <= fps * 2; i++) race.advance(1000 * i / fps);
      expect(race.ticks).toBe(0);
      expect(race.view().ghost).toBeNull();
      race.pause(true);
      race.advance(12000);
      race.pause(false);
      race.press(1, "right");
      for (let i = 0; i <= fps; i++) race.advance(13000 + 1000 * i / fps);
      expect(race.ticks).toBe(90);
      const before = race.view();
      expect(before.ghost!.x).toBeCloseTo(before.player.x, 1);
      race.pause(true);
      race.advance(50000);
      expect(race.view()).toEqual(before);
      race.pause(false);
      race.advance(55000);
      race.advance(55050);
      expect(race.ticks).toBe(96);
    }
  });
});

describe("replay storage", () => {
  it("keeps a faster ghost when a slower run earns more stars", () => {
    const race = new Race(defaults());
    run(race, 0, 0, false);
    const first = race.best;
    expect(race.save.stars[0]).toBe(2);
    run(race, 0, 50);
    expect(race.best).toBe(first);
    expect(race.save.stars[0]).toBe(3);
    race.restart();
    expect(race.pickups.size).toBe(0);
    expect(race.save.stars[0]).toBe(3);
  });

  it("opens level six for returning players who completed the original campaign", () => {
    const race = new Race(defaults());
    for (let i = 0; i < 5; i++) run(race, i);
    const old = JSON.parse(encode(race.save));
    old.unlocked = 5;
    delete old.stars;
    const loaded = decode(JSON.stringify(old));
    expect(loaded.unlocked).toBe(6);
    expect(loaded.bests[4]).toEqual(race.best);
    expect(loaded.stars[4]).toBe(0);
  });

  it("only replaces a PB on improvement and interpolates through the last sample", () => {
    const race = new Race(defaults());
    run(race, 0, 10);
    const first = race.best!;
    run(race, 0, 20);
    expect(race.best).toBe(first);
    run(race, 0);
    expect(race.best!.ticks).toBeLessThan(first.ticks);
    const best = race.best!;
    expect(ghostAt(best, 20.5)!.x).toBeGreaterThan(ghostAt(best, 20)!.x);
    expect(ghostAt(best, best.ticks)!.x).toBeCloseTo(race.player.x, 1);
    expect(ghostAt(best, best.ticks + 1)).toBeNull();
    expect(best.ghost).toHaveLength(Math.ceil(best.ticks / sampleTicks) + 1);
    run(race, 0);
    expect(race.best).toBe(best);
  });

  it("keeps the time but drops the trajectory for a very long first finish", () => {
    const race = new Race(defaults());
    run(race, 0, maxTicks);
    expect(race.best).toEqual({ ticks: race.ticks, ghost: null });
    expect(race.save.unlocked).toBe(2);
  });

  it("replays a non-interactive ghost and toggles it without rewinding", () => {
    const race = new Race(defaults());
    run(race, 0);
    race.start();
    for (let i = 0; i <= 12; i++) race.advance(250 * i);
    expect(race.view().ghost!.x).toBeGreaterThan(spawnX);
    race.save.showGhost = false;
    race.advance(3100);
    expect(race.view().ghost).toBeNull();
    expect(decode(encode(race.save)).showGhost).toBe(false);
    race.save.showGhost = true;
    expect(race.view().ghost).toEqual(ghostAt(race.best, race.ticks - 1));
    expect(race.player.x).toBe(spawnX);
  });

  it("falls back to times and settings when storage cannot fit the replay", () => {
    const race = new Race(defaults());
    run(race, 0);
    race.save.sound = false;
    let raw = "";
    vi.stubGlobal("localStorage", {
      setItem(_: string, value: string) {
        if (value.length > 2000) throw new Error("Quota exceeded");
        raw = value;
      },
    });
    try {
      expect(persist(race.save)).toContain("Storage low");
      expect(decode(raw)).toMatchObject({ sound: false, unlocked: 2 });
      expect(decode(raw).bests[0]).toEqual({ ticks: race.ticks, ghost: null });
      expect(race.best!.ghost).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("ignores corrupt, oversized and incompatible ghosts without restoring an attempt", () => {
    const race = new Race(defaults());
    run(race, 0);
    for (const edit of [{ version: "old" }, { ghost: [null] }, { ticks: maxTicks + 1 }]) {
      const data = JSON.parse(encode(race.save));
      Object.assign(data.records.ridge, edit);
      const fresh = new Race(decode(JSON.stringify(data)));
      expect(fresh.phase).toBe("select");
      expect(fresh.best!.ghost).toBeNull();
      expect(fresh.save.unlocked).toBe(2);
    }
    expect(decode("{")).toEqual(defaults());
    expect(decode(" ".repeat(1200001) + '{"sound":false}')).toEqual(defaults());
  });
});
