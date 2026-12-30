import { step, VECTORS, type EnemyKind, type ItemKind } from "../model";
import type { Cue, Effect, Run } from "../rules";
import { CONTACT, ENEMY_START, timeline } from "../timeline";
import { fit, pick, turnToward, view, type Lens, type View } from "./camera";
import { clamp, identity, mix, project, scale, type Vec3 } from "./math";
import { flatten } from "./flatten";
import { enemy as enemyModels, gate, hero, HOVER, item as itemModels, Kit, type Figure, type Gate } from "./models";
import { Renderer, Sprites, type Light, type Mesh, type Node, type Solid } from "./renderer";
import { sculptTerrain, THEMES, tileAt, TORCHES, WALL_HEIGHT } from "./terrain";

const PITCH = 0.88;
const HERO = 0;

/** How high the label sits, and how tall the tap target is. */
const TALL: Record<"hero" | EnemyKind, number> = { hero: 1.16, slime: 0.56, skeleton: 1.18, sentinel: 1.3 };
/** Characters are drawn a little larger than life so they lead the picture. */
const BULK: Record<"hero" | EnemyKind, number> = { hero: 1.3, slime: 1.12, skeleton: 1.28, sentinel: 1.14 };
const MOVE: Record<"hero" | EnemyKind, { time: number; hop: number }> = {
  hero: { time: 0.19, hop: 0.2 }, slime: { time: 0.26, hop: 0.42 }, skeleton: { time: 0.22, hop: 0.07 }, sentinel: { time: 0, hop: 0 },
};
const REMAINS: Record<EnemyKind, Vec3> = { slime: [0.7, 0.4, 1], skeleton: [0.96, 0.9, 0.78], sentinel: [0.5, 0.56, 0.68] };

// Sprite colors are display colors. They skip the lighting that solids get.
const SPARK: Vec3 = [1, 0.86, 0.5];
const BLOOD: Vec3 = [1, 0.32, 0.2];
const LEAF: Vec3 = [0.35, 1, 0.65];
const ROSE: Vec3 = [1, 0.5, 0.8];
const SKY: Vec3 = [0.4, 0.88, 1];
const SUNNY: Vec3 = [1, 0.82, 0.3];
const WHITE: Vec3 = [1, 1, 1];
const DUST: Vec3 = [0.62, 0.6, 0.55];

interface Actor {
  id: number;
  kind: "hero" | EnemyKind;
  figure: Figure;
  pos: number;
  from: [number, number];
  to: [number, number];
  movedAt: number;
  yaw: number;
  facing: number;
  actedAt: number;
  strike: { x: number; z: number; at: number } | null;
  hurtAt: number;
  goneAt: number;
  ready: boolean;
  /** 0 when awake, 1 when resting. Eases between them. */
  rest: number;
}

interface Pickup {
  kind: ItemKind;
  model: Node;
  pos: number;
  takenAt: number;
  height: number;
  size: number;
}

interface Particle {
  at: Vec3;
  speed: Vec3;
  color: Vec3;
  size: number;
  age: number;
  life: number;
  gravity: number;
  glow: boolean;
}

export interface Picture {
  run: Run;
  effects: Effect[];
  beat: number;
  danger: Iterable<number>;
  selected: number | null;
}

interface Options {
  /** No idle motion, particles or tweening. Draws only when something changes. */
  still: boolean;
  /** Turns slowly on show, for the title screen. */
  showcase: boolean;
  onLost: () => void;
}

/** The 3D board. It is told the state of the run after each action and animates toward it. */
export class Stage {
  private readonly canvas = document.createElement("canvas");
  private readonly renderer: Renderer;
  private readonly kit: Kit;
  private readonly sprites = new Sprites();
  private readonly watcher: ResizeObserver;
  private lens: Lens = { aspect: 1, distance: 30, shift: 0 };
  private camera: View;
  private request = 0;
  private last = 0;
  private stale = true;
  private started = 0;
  private level = "";
  private beat = -1;
  private terrain: Mesh | null = null;
  private gate: Gate;
  private openedAt = Infinity;
  private actors = new Map<number, Actor>();
  private leaving: Actor[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private queue: { at: number; run: () => void }[] = [];
  private shake = 0;
  private pointer: [number, number] = [0, 0];
  private lean: [number, number] = [0, 0];
  private picture: Picture | null = null;

  constructor(private host: HTMLElement, private labels: HTMLElement, private options: Options) {
    this.renderer = new Renderer(this.canvas);
    this.kit = new Kit(data => this.renderer.mesh(data));
    this.gate = gate(this.kit);
    this.camera = view(this.lens, 0, PITCH);
    host.append(this.canvas);
    this.canvas.addEventListener("webglcontextlost", this.lost);
    this.watcher = new ResizeObserver(() => this.resize());
    this.watcher.observe(host);
    this.resize();
    window.addEventListener("pointermove", this.follow);
    this.request = requestAnimationFrame(this.frame);
  }

  dispose(): void {
    cancelAnimationFrame(this.request);
    this.watcher.disconnect();
    window.removeEventListener("pointermove", this.follow);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.remove();
    this.renderer.dispose();
  }

  /** The tile under a pointer event. */
  tileUnder(event: { clientX: number; clientY: number }): number | null {
    if (!this.picture) return null;
    const { map } = this.picture.run;
    const box = this.canvas.getBoundingClientRect();
    const heights = new Map<number, number>(map.items.map(({ pos, kind }) => [pos, HOVER[kind] + 0.2]));
    heights.set(map.exit, 1);
    for (const actor of this.actors.values()) heights.set(actor.pos, TALL[actor.kind]);
    return pick(this.camera, (event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2,
      pos => map.walls[pos] ? WALL_HEIGHT : heights.get(pos) ?? 0);
  }

  show(picture: Picture): void {
    const { run, effects, beat } = picture;
    const now = performance.now() / 1000;
    this.picture = picture;
    this.stale = true;
    const level = `${run.seed}-${run.floor}`;
    if (level !== this.level) {
      this.level = level;
      this.build(run, now);
    } else if (beat !== this.beat) {
      this.advance(run, effects, now);
    }
    this.beat = beat;
  }

  /** Raises a new floor. */
  private build({ map, seed, floor, hasKey }: Run, now: number): void {
    if (this.terrain) this.renderer.free(this.terrain);
    this.terrain = this.renderer.mesh(sculptTerrain(map.walls, map.player, floor, seed));
    this.started = now;
    this.actors.clear();
    this.leaving = [];
    this.particles = [];
    this.queue = [];
    this.openedAt = hasKey ? -Infinity : Infinity;
    this.enlist(HERO, "hero", map.player, true);
    for (const { id, kind, pos, ready } of map.enemies) this.enlist(id, kind, pos, ready);
    this.pickups = map.items.map(({ kind, pos }) =>
      ({ kind, pos, model: itemModels[kind](this.kit), takenAt: Infinity, height: HOVER[kind], size: 1 }));
  }

  private enlist(id: number, kind: Actor["kind"], pos: number, ready: boolean): void {
    const figure = kind === "hero" ? hero(this.kit) : enemyModels[kind](this.kit);
    this.actors.set(id, {
      id, kind, figure, pos, from: tileAt(pos), to: tileAt(pos), movedAt: -Infinity, yaw: 0, facing: 0, actedAt: -Infinity,
      strike: null, hurtAt: -Infinity, goneAt: Infinity, ready, rest: ready ? 0 : 1,
    });
  }

  /** Animates from the last state to this one. */
  private advance(run: Run, effects: Effect[], now: number): void {
    const { map } = run;
    const { still } = this.options;
    const { strikes } = timeline(effects);
    const me = this.actors.get(HERO)!;
    const before = new Map([...this.actors].map(([id, actor]) => [id, actor.pos]));

    this.walk(me, map.player, now);
    for (const [id, actor] of this.actors) {
      if (id === HERO) continue;
      const enemy = map.enemies.find(other => other.id === id);
      if (enemy) {
        this.walk(actor, enemy.pos, now + ENEMY_START);
        actor.ready = enemy.ready;
        continue;
      }
      this.actors.delete(id);
      if (still) continue;
      actor.goneAt = now + CONTACT;
      this.leaving.push(actor);
      const color = REMAINS[actor.kind as EnemyKind];
      this.after(now + CONTACT, () => this.burst(this.spot(actor.pos, 0.4), color, 22, 2.6, { size: 0.06 }));
    }

    for (const { by, dir, at } of still ? [] : strikes) {
      const actor = this.actors.get(by === "player" ? HERO : by);
      if (!actor) continue;
      const [x, z] = VECTORS[dir];
      actor.strike = { x, z, at: now + at };
      actor.facing = Math.atan2(x, z);
      actor.actedAt = now + at;
      if (by !== "player") continue;
      const [tx, tz] = tileAt(actor.pos);
      const struck = step(actor.pos, dir);
      const target = [...this.actors.values(), ...this.leaving].find(other => before.get(other.id) === struck);
      if (target) target.hurtAt = now + CONTACT;
      this.after(now + CONTACT, () => {
        this.burst([tx + x * 0.65, 0.5, tz + z * 0.65], SPARK, 14, 3, { glow: true, size: 0.05 });
        this.shake = Math.max(this.shake, 0.03);
      });
    }

    const hits = strikes.filter(({ by }) => by !== "player");
    const outcomes = effects.flatMap(e => e.type === "sound" && (e.cue === "block" || e.cue.endsWith("Hit")) ? [e.cue] : []);
    if (!still) hits.forEach(({ at }, i) => this.after(now + at + CONTACT, () => {
      const chest = this.spot(map.player, 0.5);
      if (outcomes[i] === "block") return this.burst(chest, WHITE, 16, 2.8, { glow: true, size: 0.05 });
      me.hurtAt = performance.now() / 1000;
      this.burst(chest, BLOOD, 16, 2.4, { size: 0.055 });
      this.shake = Math.max(this.shake, outcomes[i] === "sentinelHit" ? 0.2 : 0.1);
    }));
    if (run.phase === "dead") me.goneAt = still ? -Infinity : now + (hits.at(-1)?.at ?? 0) + 0.15;

    for (const pickup of this.pickups) {
      if (pickup.takenAt === Infinity && !map.items.some(({ pos }) => pos === pickup.pos)) {
        pickup.takenAt = still ? -Infinity : now + MOVE.hero.time * 0.7;
      }
    }
    if (run.hasKey && this.openedAt === Infinity) this.openedAt = still ? -Infinity : now + 0.25;
    if (!still) for (const effect of effects) if (effect.type === "sound") this.celebrate(effect.cue, run, now);
  }

  private walk(actor: Actor, pos: number, at: number): void {
    if (actor.pos === pos) return;
    const to = tileAt(pos);
    const old = tileAt(actor.pos);
    // Fast input can start a new step before the last one lands. Carry on from where it is drawn.
    actor.from = this.options.still ? to : this.standing(actor, at);
    actor.to = to;
    actor.pos = pos;
    actor.movedAt = actor.actedAt = this.options.still ? -Infinity : at;
    actor.facing = Math.atan2(to[0] - old[0], to[1] - old[1]);
    if (actor.kind === "hero" && !this.options.still) {
      this.after(at + MOVE.hero.time, () => this.burst([to[0], 0.04, to[1]], DUST, 6, 0.9, { size: 0.05, gravity: 1 }));
    }
  }

  /** Bursts for the good things. */
  private celebrate(cue: Cue, { map }: Run, now: number): void {
    const party = (color: Vec3, height = 0.5, count = 26) =>
      this.after(now + 0.13, () => this.burst(this.spot(map.player, height), color, count, 2.6, { glow: true, size: 0.055, gravity: 3 }));
    if (cue === "key") {
      party(SUNNY);
      this.after(now + 0.4, () => this.burst(this.spot(map.exit, 0.5), LEAF, 30, 2.4, { glow: true, size: 0.055, gravity: 2 }));
    } else if (cue === "gems") party(SKY);
    else if (cue === "pack") party(ROSE, 0.5, 16);
    else if (cue === "drink" || cue === "charm") {
      this.after(now, () => this.burst(this.spot(map.player, 0.15), ROSE, 34, 1.1, { glow: true, size: 0.06, gravity: -3.2 }));
    } else if (cue === "clear" || cue === "won") party(LEAF, 0.6, 60);
  }

  private after(at: number, run: () => void): void {
    this.queue.push({ at, run });
  }

  private spot(pos: number, height: number): Vec3 {
    const [x, z] = tileAt(pos);
    return [x, height, z];
  }

  private burst(at: Vec3, color: Vec3, count: number, force: number, { size = 0.05, gravity = 7, glow = false } = {}): void {
    for (let i = 0; i < count && this.particles.length < 400; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = force * (0.35 + Math.random() * 0.65);
      const lift = Math.random();
      this.particles.push({
        at: [...at], color, gravity, glow, age: 0, life: 0.35 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.8),
        speed: [Math.cos(angle) * push * (1 - lift * 0.5), push * lift, Math.sin(angle) * push * (1 - lift * 0.5)],
      });
    }
  }

  private standing(actor: Actor, now: number): [number, number] {
    const k = clamp((now - actor.movedAt) / (MOVE[actor.kind].time || 1));
    const eased = k * k * (3 - 2 * k);
    return [mix(actor.from[0], actor.to[0], eased), mix(actor.from[1], actor.to[1], eased)];
  }

  private pose(actor: Actor, now: number, delta: number): void {
    const { id, kind, figure: { root, body, head, arm, legs, awake, asleep, shield, lamp } } = actor;
    const life = this.options.still ? 0 : 1;
    const [x, z] = this.standing(actor, now);
    const k = clamp((now - actor.movedAt) / (MOVE[kind].time || 1));
    const air = life * 4 * k * (1 - k);
    const swing = actor.strike ? clamp((now - actor.strike.at) / 0.26) : 1;
    const thrust = Math.sin(swing * Math.PI);
    const reach = thrust * (kind === "sentinel" ? 0.14 : 0.44);
    const phase = now * 2.4 + id * 1.7;
    const breath = life * Math.sin(phase);

    // Face what matters: your last move, or for enemies, you. Then settle back toward the camera.
    let facing = actor.facing;
    if (kind === "hero") {
      if (now - actor.actedAt > 0.7) facing = clamp(facing, -0.5, 0.5);
    } else if (swing >= 1 && k >= 1) {
      const [px, pz] = this.actors.get(HERO)!.to;
      facing = clamp(Math.atan2(px - x, pz - z), -0.75, 0.75);
    }
    actor.yaw = life ? turnToward(actor.yaw, facing, delta * 14) : clamp(facing, -0.9, 0.9);
    actor.rest = life ? mix(actor.rest, actor.ready ? 0 : 1, clamp(delta * 12)) : actor.ready ? 0 : 1;

    let height = air * MOVE[kind].hop;
    let size: Vec3 = [1, 1, 1];
    let tilt: Vec3 = [0, actor.yaw, 0];
    if (kind === "slime") {
      const lunge = thrust * 0.3;
      height += lunge;
      const stretch = air * 0.28 + lunge * 0.6 + breath * mix(0.045, 0.025, actor.rest) - actor.rest * 0.26 - (k >= 1 ? life * Math.max(0, 1 - (now - actor.movedAt - MOVE.slime.time) / 0.16) * 0.25 : 0);
      size = [1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5];
      awake!.visible = actor.rest < 0.5;
      asleep!.visible = !awake!.visible;
    } else if (kind === "sentinel") {
      tilt = [thrust * 0.12, 0, 0];
      head!.rotation = [0, clamp(actor.yaw, -0.7, 0.7), 0];
      arm!.rotation = [thrust * 1.25, 0, 0];
    } else {
      body.position = [0, Math.abs(breath) * 0.018, 0];
      tilt[2] = kind === "skeleton" ? Math.sin(k * Math.PI * 2) * 0.13 * (k < 1 ? 1 : 0) : 0;
      tilt[0] = air * 0.16 + thrust * 0.2;
      head!.rotation = [breath * 0.04, life * Math.sin(phase * 0.43) * 0.13, life * Math.sin(phase * 0.6) * 0.05];
      arm!.rotation = [thrust * 1.9 - air * 0.5 + breath * 0.05, thrust * -0.5, 0];
      legs?.forEach((leg, i) => { leg.rotation = [Math.sin(k * Math.PI * 2 + i * Math.PI) * 0.7 * (k < 1 ? 1 : 0), 0, 0]; });
    }
    if (kind === "hero") {
      const { guard = 0, phase: state = "play" } = this.picture?.run ?? {};
      shield!.visible = guard > 0;
      lamp!.visible = !shield!.visible;
      if (state === "dead") {
        const fall = clamp((now - actor.goneAt) / 0.4);
        const eased = fall * fall;
        tilt[0] = -eased * Math.PI / 2;
        height += eased * 0.2 + Math.sin(fall * Math.PI) * 0.25;
      }
    } else if (actor.goneAt < Infinity) {
      const gone = clamp((now - actor.goneAt) / 0.32);
      size = scale(size, 1 - gone * gone);
      height += gone * 0.35;
      tilt[1] += gone * 5;
    }

    // Characters pop up once the floor beneath them has settled.
    const rise = life ? clamp((now - this.started - 0.28 - Math.min(id, 1) * 0.35) / 0.3) : 1;
    const pop = rise < 1 ? rise * (1 + Math.sin(rise * Math.PI) * 0.35) : 1;
    root.position = [x + (actor.strike?.x ?? 0) * reach, height, z + (actor.strike?.z ?? 0) * reach];
    root.rotation = tilt;
    root.size = scale(size, Math.max(0.001, pop * BULK[kind]));
  }

  private frame = (time: number): void => {
    this.request = requestAnimationFrame(this.frame);
    const { still, showcase } = this.options;
    const now = time / 1000;
    const delta = Math.min(0.05, now - this.last);
    this.last = now;
    if (!this.picture || !this.terrain || (still && !this.stale)) return;
    this.stale = false;
    const { run, danger, selected } = this.picture;
    const { map } = run;
    const { sprites } = this;

    const due = this.queue.filter(({ at }) => at <= now);
    this.queue = this.queue.filter(({ at }) => at > now);
    for (const { run } of due) run();

    this.lean = [0, 1].map(i => mix(this.lean[i]!, this.pointer[i]!, clamp(delta * 4))) as [number, number];
    this.shake *= Math.exp(-delta * 11);
    const jolt = () => (Math.random() - 0.5) * this.shake * 0.12;
    const yaw = still ? 0 : showcase ? Math.sin(now * 0.35) * 0.3 : -this.lean[0] * 0.07 + Math.sin(now * 0.5) * 0.012;
    this.camera = view(this.lens, yaw + jolt(), (showcase ? 0.8 : PITCH) + (still ? 0 : this.lean[1] * 0.03) + jolt());
    const camera = this.camera;
    sprites.length = 0;
    sprites.right = camera.right;
    sprites.up = camera.up;

    const none: Solid["flash"] = [0, 0, 0, 0];
    const solids: Solid[] = [{ mesh: this.terrain, matrix: identity(), flash: none, rim: 0 }];
    const { flame, mood } = THEMES[run.floor - 1]!;
    const lights: Light[] = [];

    TORCHES.forEach(([x, y, z], i) => {
      const flicker = still ? 1 : 1 + Math.sin(now * 11 + i * 2) * 0.06 + Math.sin(now * 17.3 + i * 5) * 0.05;
      lights.push({ at: [x * 0.93, y + 0.35, z * 0.93], color: scale(flame, 1.7 * flicker), reach: 5.2 });
      const tone = scale(flame, 1).map(c => Math.sqrt(c)) as Vec3;
      for (let j = 0; j < 4; j++) {
        const lick = still ? j / 4 : (now * 1.5 + j / 4 + i * 0.13) % 1;
        sprites.glow([x + Math.sin(now * 7 + j * 2 + i) * 0.025, y - 0.02 + lick * 0.3, z], 0.17 * (1 - lick * 0.7), tone, 1.1 * (1 - lick));
      }
      sprites.glow([x, y + 0.08, z], 0.85 * flicker, tone, 0.24);
      if (!still && Math.random() < delta * 1.6) {
        this.particles.push({ at: [x, y + 0.1, z], speed: [(Math.random() - 0.5) * 0.3, 0.7, (Math.random() - 0.5) * 0.3], color: tone, size: 0.025, age: 0, life: 1, gravity: -0.4, glow: true });
      }
    });

    // The gate: bars slide up out of the way once you hold the key.
    const open = clamp((now - this.openedAt) / 0.45);
    const [gx, gz] = tileAt(map.exit);
    const grown = still ? 1 : clamp((now - this.started - 0.45) / 0.3);
    this.gate.root.position = [gx, 0, gz];
    this.gate.root.size = [1.08, Math.max(0.001, grown) * 1.08, 1.08];
    this.gate.bars.position = [0, open * open * 0.74, 0];
    this.gate.bars.visible = open < 1;
    this.gate.lock.visible = open === 0;
    this.gate.portal.visible = open > 0;
    this.gate.dusk.visible = open === 0;
    flatten(solids, this.gate.root, null, none, 0.35);
    const hum = still ? 1 : 1 + Math.sin(now * 3) * 0.14;
    lights.push({ at: [gx, 0.55, gz + 0.55], color: scale([0.1, 1, 0.42], (0.6 + open * 0.9) * hum * grown), reach: 2.2 });
    sprites.glow([gx, 0.5, gz + 0.12], 0.75 + open * 0.35, LEAF, (0.2 + open * 0.2) * hum * grown);

    for (const pickup of this.pickups) {
      const { kind, model, pos } = pickup;
      const taken = clamp((now - pickup.takenAt) / 0.3);
      if (taken >= 1) continue;
      const covered = [...this.actors.values()].find(actor => actor.pos === pos && taken === 0 && actor.kind !== "hero");
      // An enemy on top of a pickup lifts it overhead, so it is never hidden.
      const ease = still ? 1 : clamp(delta * 10);
      pickup.height = mix(pickup.height, covered ? TALL[covered.kind] + 0.62 : HOVER[kind], ease);
      pickup.size = mix(pickup.size, covered ? 0.6 : 1, ease);
      const [x, z] = tileAt(pos);
      const grow = still ? 1 : clamp((now - this.started - 0.5) / 0.3);
      const bob = still || kind === "treasure" ? 0 : Math.sin(now * 2.6 + pos) * 0.05;
      const y = pickup.height + bob + taken * 0.9;
      model.position = [x, y, z];
      model.rotation = [kind === "key" ? -0.55 : 0, kind === "key" && !still ? Math.sin(now * 1.5) * 0.6 : kind === "potion" ? Math.sin(now * 1.3 + pos) * 0.4 * Number(!still) : 0, kind === "key" ? 0.6 : 0];
      model.size = scale([1, 1, 1], Math.max(0.001, pickup.size * grow * (1 - taken) * (kind === "key" ? 1.4 : 1.22)));
      flatten(solids, model, null, none, 0.5);
      const [halo, strength] = kind === "key" ? [SUNNY, 0.26] as const : kind === "potion" ? [ROSE, 0.2] as const : [SKY, 0.22] as const;
      sprites.glow([x, y, z], kind === "key" ? 0.62 : 0.5, halo, strength * grow * (1 - taken));
      if (kind === "key") lights.push({ at: [x, y - 0.1, z + 0.55], color: [0.5 * grow, 0.32 * grow, 0.06 * grow], reach: 1.9 });
    }

    this.leaving = this.leaving.filter(actor => now - actor.goneAt < 0.34);
    for (const actor of [...this.actors.values(), ...this.leaving]) {
      this.pose(actor, now, delta);
      const sting = still ? 0 : clamp(1 - (now - actor.hurtAt) / 0.22) * Number(now >= actor.hurtAt);
      const flash: Solid["flash"] = actor.kind === "hero" ? [1, 0.12, 0.06, sting * 0.75] : [1, 0.95, 0.85, sting * 0.85];
      if (sting) actor.figure.root.position[0] += Math.sin(now * 90) * 0.035 * sting;
      flatten(solids, actor.figure.root, null, flash, 0.9);
    }
    const [hx, hy, hz] = this.actors.get(HERO)!.figure.root.position;
    lights.push({ at: [hx, hy + 0.85, hz + 0.45], color: [0.62, 0.42, 0.24], reach: 2.6 });

    const pulse = still ? 1 : 0.8 + Math.sin(now * 4.5) * 0.2;
    if (run.phase === "play" && !showcase && (still || now - this.started > 0.9)) {
      for (const pos of danger) {
        const [x, z] = tileAt(pos);
        sprites.patch(x, 0.03, z, 0.94, 0.94, [0.9, 0.14, 0.05], 0.3 * pulse, 0.7);
        this.corners(x, 0.035, z, 0.45, BLOOD, 0.75 + pulse * 0.25);
      }
    }
    if (selected !== null) {
      const [x, z] = tileAt(selected);
      this.corners(x, map.walls[selected] ? WALL_HEIGHT + 0.08 : 0.045, z, 0.49, WHITE, 1);
    }

    this.particles = this.particles.filter(particle => (particle.age += delta) < particle.life);
    for (const { at, speed, color, size, age, life, gravity, glow } of this.particles) {
      speed[1] -= gravity * delta;
      for (let i = 0; i < 3; i++) at[i]! += speed[i]! * delta;
      if (at[1] < 0.03 && gravity > 0) {
        at[1] = 0.03;
        speed[1] *= -0.35;
        speed[0] *= 0.7;
        speed[2] *= 0.7;
      }
      const fade = 1 - age / life;
      if (glow) sprites.glow(at, size * 2.6 * (0.5 + fade * 0.5), color, fade * 1.3);
      sprites.chip(at, size * fade * (glow ? 0.45 : 0.75), color, 1);
    }

    // The renderer keeps the first few lights, so list the ones the player looks at first.
    this.renderer.draw({
      camera: camera.matrix, eye: camera.eye, solids, sprites, lights: lights.reverse(), mood,
      rise: still ? 99 : now - this.started,
    });
    this.label(now);
  };

  /** Four L-shaped corners lying on a tile. */
  private corners(x: number, y: number, z: number, half: number, color: Vec3, strength: number): void {
    const [long, thin] = [0.26, 0.055];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.sprites.patch(x + sx * (half - long / 2), y, z + sz * (half - thin / 2), long, thin, color, strength);
      this.sprites.patch(x + sx * (half - thin / 2), y, z + sz * (half - thin - (long - thin) / 2), thin, long - thin, color, strength);
    }
  }

  /** Moves the HTML labels to follow their characters and tiles. */
  private label(now: number): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const settled = this.options.still || now - this.started > 0.85;
    this.labels.style.opacity = settled ? "1" : "0";
    for (const element of this.labels.children as HTMLCollectionOf<HTMLElement>) {
      const { actor, tile, lift = "0" } = element.dataset;
      const figure = actor === undefined ? null : this.actors.get(Number(actor));
      if (actor !== undefined && !figure) continue;
      const [x, z] = figure ? [figure.figure.root.position[0], figure.figure.root.position[2]] : tileAt(Number(tile));
      // A label can hang at the feet, for when a neighbor stands right behind.
      const low = lift === "low";
      const y = !figure ? Number(lift) : low ? 0 : TALL[figure.kind] * figure.figure.root.size[1] / BULK[figure.kind] + figure.figure.root.position[1] + 0.06;
      const [sx, sy] = project(this.camera.matrix, [x, y, low ? z + 0.4 : z]);
      element.style.transform = `translate(${((sx + 1) / 2 * width).toFixed(1)}px, ${((1 - sy) / 2 * height).toFixed(1)}px)`;
    }
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.renderer.resize(Math.round(width * ratio), Math.round(height * ratio));
    const { showcase } = this.options;
    this.lens = fit(width / height, showcase ? 0.8 : PITCH, showcase ? 0.3 : 0.05);
    this.stale = true;
  }

  private follow = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse") return;
    this.pointer = [event.clientX / window.innerWidth * 2 - 1, event.clientY / window.innerHeight * 2 - 1];
  };

  private lost = (event: Event): void => {
    event.preventDefault();
    this.options.onLost();
  };
}
