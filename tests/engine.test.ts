import { describe, expect, it } from "vitest";
import { TICK_RATE } from "@/games/neon-dodge/core/config";
import { arenaForAspect, chooseUpgrade, createSim, stepSim } from "@/games/neon-dodge/core/simulation";
import { Tutorial } from "@/games/neon-dodge/core/tutorial";
import { botInput } from "@/games/neon-dodge/core/bot";
import { KeyboardInput, STICK_RADIUS, stickVector } from "@/games/neon-dodge/engine/input";
import { FixedStepper, FrameLoop, type FrameScheduler } from "@/games/neon-dodge/engine/loop";

describe("fixed timestep", () => {
  /** Plays 10 seconds of input at a frame rate and returns the state after exactly 600 ticks. */
  function playAt(frameTimes: (frame: number) => number) {
    const sim = createSim({ mode: "endless", arena: arenaForAspect(1.5), seed: 42 });
    const stepper = new FixedStepper();
    for (let frame = 0; sim.tick < 10 * TICK_RATE; frame++) {
      stepper.advance(frameTimes(frame), () => {
        if (sim.tick >= 10 * TICK_RATE) return false;
        const angle = sim.tick / 50;
        stepSim(sim, { x: Math.cos(angle), y: Math.sin(angle) });
        return true;
      });
    }
    sim.events = [];
    return sim;
  }

  it("gives identical results at 30, 60, 144 and uneven frame rates", () => {
    const reference = playAt(() => 1 / 60);
    expect(playAt(() => 1 / 30)).toEqual(reference);
    expect(playAt(() => 1 / 144)).toEqual(reference);
    expect(playAt((frame) => (frame % 3 === 0 ? 0.041 : 0.007))).toEqual(reference);
  });

  it("advances real time at the same rate whatever the frame rate", () => {
    for (const rate of [24, 30, 60, 75, 144, 240]) {
      const stepper = new FixedStepper();
      let ticks = 0;
      for (let frame = 0; frame < rate * 5; frame++) {
        stepper.advance(1 / rate, () => {
          ticks++;
          return true;
        });
      }
      expect(Math.abs(ticks - 5 * TICK_RATE)).toBeLessThanOrEqual(1);
    }
  });

  it("drops long stalls and discards leftover time when stopped", () => {
    const stepper = new FixedStepper();
    let ticks = 0;
    stepper.advance(30, () => (ticks++, true));
    expect(ticks).toBeLessThanOrEqual(15);
    ticks = 0;
    stepper.advance(0.2, () => (ticks++, false));
    expect(ticks).toBe(1);
  });
});

describe("frame loop", () => {
  it("requests nothing while stopped and ignores time spent paused", () => {
    const pending = new Map<number, (now: number) => void>();
    let next = 1;
    const scheduler: FrameScheduler = {
      request: (callback) => (pending.set(next, callback), next++),
      cancel: (handle) => void pending.delete(handle),
    };
    const flush = (now: number) => {
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) callback(now);
    };
    const frames: number[] = [];
    const loop = new FrameLoop((seconds) => frames.push(seconds), scheduler);
    loop.start();
    loop.start();
    expect(pending.size).toBe(1);
    flush(1000);
    flush(1016);
    loop.stop();
    expect(pending.size).toBe(0);
    loop.start();
    flush(60_000);
    flush(60_016);
    expect(frames).toEqual([0, 0.016, 0, 0.016]);
  });
});

describe("input", () => {
  const press = (target: EventTarget, type: string, code: string, extra = {}) =>
    target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, ...extra }));

  it("clears held keys when the window loses focus or Command is used", () => {
    const target = new EventTarget();
    const keyboard = new KeyboardInput(target, () => true);
    press(target, "keydown", "KeyD");
    expect(keyboard.vector()).toEqual({ x: 1, y: 0 });
    target.dispatchEvent(new Event("blur"));
    expect(keyboard.vector()).toEqual({ x: 0, y: 0 });
    press(target, "keydown", "KeyD");
    press(target, "keyup", "MetaLeft", { key: "Meta" });
    expect(keyboard.vector()).toEqual({ x: 0, y: 0 });
  });

  it("normalizes diagonals and cancels opposite keys", () => {
    const target = new EventTarget();
    const keyboard = new KeyboardInput(target, () => true);
    press(target, "keydown", "KeyW");
    press(target, "keydown", "ArrowUp");
    press(target, "keydown", "KeyD");
    const { x, y } = keyboard.vector();
    expect(Math.hypot(x, y)).toBeCloseTo(1);
    expect(x).toBeCloseTo(-y);
    press(target, "keydown", "KeyA");
    expect(keyboard.vector()).toEqual({ x: 0, y: -1 });
  });

  it("blocks arrow-key scrolling only during play", () => {
    const target = new EventTarget();
    let playing = false;
    new KeyboardInput(target, () => playing);
    expect(press(target, "keydown", "ArrowDown")).toBe(true);
    playing = true;
    expect(press(target, "keydown", "ArrowDown")).toBe(false);
  });

  it("gives the joystick a deadzone and a maximum of 1", () => {
    expect(stickVector(3, 3)).toEqual({ x: 0, y: 0 });
    expect(stickVector(STICK_RADIUS * 4, 0)).toEqual({ x: 1, y: 0 });
    expect(stickVector(0, STICK_RADIUS / 2).y).toBeGreaterThan(0.3);
  });
});

describe("tutorial", () => {
  it("can be completed from start to finish without losing health", () => {
    const sim = createSim({ mode: "training", arena: arenaForAspect(1.5), seed: 5 });
    const tutorial = new Tutorial(sim);
    const seen = new Set<string>();
    for (let i = 0; i < 120 * TICK_RATE && tutorial.step !== "done"; i++) {
      seen.add(tutorial.step);
      if (sim.phase === "upgrade") chooseUpgrade(sim, sim.offers[0]!);
      else stepSim(sim, tutorial.step === "move" ? { x: Math.cos(i / 40), y: Math.sin(i / 40) } : botInput(sim));
      tutorial.update(sim.events.splice(0));
    }
    expect(tutorial.step).toBe("done");
    expect([...seen]).toEqual(["move", "collect", "chaser", "charger", "upgrade"]);
    expect(sim.player.hp).toBe(3);
  });
});
