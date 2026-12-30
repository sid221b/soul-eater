import { courses } from "./courses";
import { generateLevel } from "./infinite";
import { physics, spawn, step, touchesStar, type Pose } from "./physics";
import { bestAt, canPlay, complete, ghostAt, maxTicks, sample, sampleTicks, type Save } from "./replay";

type Phase = "select" | "countdown" | "ready" | "running" | "results";
export type Action = "left" | "right" | "jump";
export type Cue = "jump" | "reset" | "count" | "go" | "finish" | "star" | "spring" | "ring";
const beat = physics.hz * 0.75;

export function time(ticks: number) {
  const ms = Math.round(1000 * ticks / physics.hz);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(ms / 60000))}:${two(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, "0")}`;
}

export class Race {
  index = 0;
  phase: Phase = "select";
  paused = false;
  ticks = 0;
  failure: "hit" | "fell" | null = null;
  previousBest: number | null = null;
  pickups = new Map<number, number>();
  launch: { x: number; y: number; tick: number; kind: "spring" | "ring" } | null = null;
  player = spawn();
  private previous: Pose = this.player;
  private samples = [sample(this.player)];
  private countdown = 0;
  private fraction = 0;
  private lastTime: number | null = null;
  private held = new Map<string | number, Action>();
  private jump = false;

  constructor(public save: Save, private cue: (event: Cue) => void = () => {}) {}

  course = courses[0]!;
  get theme() { return this.course.infinite?.theme ?? this.index; }
  get count() { return Math.ceil(this.countdown / beat); }
  get best() { return bestAt(this.save, this.index); }

  private choose(index: number) {
    if (this.index === index) return;
    this.course = courses[index] ?? generateLevel(index + 1);
    this.index = index;
  }

  select(index = this.index) {
    // Locked courses can be previewed, never raced.
    if (!courses[index] && !canPlay(this.save, index)) return;
    this.choose(index);
    this.reset("select");
  }

  start(index = this.index) {
    if (!canPlay(this.save, index)) return;
    this.choose(index);
    this.reset("countdown");
    this.cue("count");
  }

  restart() {
    if (!canPlay(this.save, this.index)) return;
    this.reset("ready");
    this.cue("reset");
  }

  private reset(phase: Phase) {
    this.phase = phase;
    this.failure = null;
    this.pickups.clear();
    this.launch = null;
    this.paused = false;
    this.ticks = this.fraction = 0;
    this.lastTime = this.previousBest = null;
    this.countdown = phase === "countdown" ? beat * 3 : 0;
    this.player = spawn();
    this.previous = this.player;
    this.samples = [sample(this.player)];
    this.clearInput();
  }

  pause(value: boolean) {
    if (this.phase === "select" || this.phase === "results") return;
    this.paused = value;
    this.lastTime = null;
    this.clearInput();
  }

  private clearInput() {
    this.held.clear();
    this.jump = false;
    this.player.buffer = 0;
  }

  press(id: string | number, action: Action) {
    if (this.paused || this.held.has(id) || this.phase === "select" || this.phase === "results") return;
    this.held.set(id, action);
    if (action === "jump" && this.countdown <= physics.buffer) this.jump = true;
  }

  release(id: string | number) {
    this.held.delete(id);
  }

  advance(now: number) {
    if (this.paused || this.phase === "select" || this.phase === "results") return;
    const elapsed = now - (this.lastTime ?? now);
    this.lastTime = now;
    this.fraction += Math.max(0, Math.min(250, elapsed)) * physics.hz / 1000;
    while (this.fraction >= 1 - 1e-9) {
      this.fraction = Math.max(0, this.fraction - 1);
      if (this.phase === "countdown") {
        if (--this.countdown === 0) {
          this.phase = "running";
          this.cue("go");
        } else if (this.countdown % beat === 0) this.cue("count");
        continue;
      }
      if (!this.simulate()) break;
    }
  }

  private simulate() {
    let left = false, right = false;
    for (const action of this.held.values()) {
      if (action === "left") left = true;
      if (action === "right") right = true;
    }
    const axis = Number(right) - Number(left);
    if (this.phase === "ready") {
      if (!axis && !this.jump) return true;
      this.failure = null;
    }
    this.phase = "running";
    this.previous = { ...this.player };
    const outcome = step(this.player, this.course, axis, this.jump, ++this.ticks);
    this.jump = false;
    if (outcome === "hit" || outcome === "fell") {
      this.restart();
      this.failure = outcome;
      return false;
    }
    if (outcome === "spring" || outcome === "ring") {
      this.launch = { x: this.player.x, y: this.player.y, tick: this.ticks, kind: outcome };
      this.cue(outcome);
    } else if (this.player.vy <= -physics.impulse + physics.gravity / physics.hz && this.previous.frame !== 3) {
      this.cue("jump");
    }
    this.course.stars.forEach((star, i) => {
      if (!this.pickups.has(i) && touchesStar(this.player, star)) {
        this.pickups.set(i, this.ticks);
        this.cue("star");
      }
    });
    if (this.ticks <= maxTicks && (this.ticks % sampleTicks === 0 || outcome === "finished")) {
      this.samples.push(sample(this.player));
    }
    if (outcome === "finished") {
      this.previousBest = this.best?.ticks ?? null;
      this.save = complete(this.save, this.index, this.course, this.ticks, this.samples, this.pickups.size);
      this.phase = "results";
      this.clearInput();
      this.cue("finish");
      return false;
    }
    return true;
  }

  // Both actors are drawn at the same fractional simulation tick.
  view() {
    const t = this.phase === "running" ? this.fraction : 1;
    const player = {
      ...this.player,
      x: this.previous.x + (this.player.x - this.previous.x) * t,
      y: this.previous.y + (this.player.y - this.previous.y) * t,
    };
    const ghost = this.save.showGhost && this.phase === "running"
      ? ghostAt(this.best, Math.max(0, this.ticks - 1 + t)) : null;
    return { player, ghost };
  }
}
