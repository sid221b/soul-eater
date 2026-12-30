import { UPGRADE_INTERVAL } from "../core/config";
import { botInput, createDemoSim } from "../core/bot";
import type { RankedMode, RunResult, Settings } from "../core/save";
import { arenaForAspect, chooseUpgrade, createSim, stepSim } from "../core/simulation";
import { Tutorial, type TutorialStep } from "../core/tutorial";
import type { SimEvent, SimState, Vec } from "../core/types";
import type { UpgradeId, UpgradeLevels } from "../core/upgrades";
import { SoundEffects } from "./audio";
import { Effects } from "./effects";
import { KeyboardInput, TouchStick } from "./input";
import { FixedStepper, FrameLoop } from "./loop";
import { Renderer } from "./renderer";

/** Real seconds between closing a menu and play going live, so the player can find the ship. */
const RESUME_DELAY = 0.7;

export type Status =
  | { name: "demo" }
  | { name: "running" }
  | { name: "paused" }
  | { name: "upgrade"; offers: UpgradeId[]; levels: UpgradeLevels }
  | { name: "ended"; result: RunResult }
  | { name: "tutorialDone" };

/** Values shown in the HUD. Rounded, so a new snapshot is published only when one changes. */
export interface Hud {
  hp: number;
  maxHp: number;
  seconds: number;
  score: number;
  chain: number;
  nextUpgrade: number;
  /** Seconds until ready, 0 when ready, or null when not owned. */
  shield: number | null;
  pulse: number | null;
  tutorialStep: TutorialStep | null;
  tutorialProgress: number;
  tutorialHit: boolean;
}

const EMPTY_HUD: Hud = {
  hp: 3,
  maxHp: 3,
  seconds: 0,
  score: 0,
  chain: 0,
  nextUpgrade: UPGRADE_INTERVAL,
  shield: null,
  pulse: null,
  tutorialStep: null,
  tutorialProgress: 0,
  tutorialHit: false,
};

export interface ControllerElements {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  stickBase: HTMLElement;
  stickKnob: HTMLElement;
}

/** Owns one running game: simulation, loop, input, sound and drawing. React only sees `Status` and `Hud`. */
export class GameController {
  private sim: SimState;
  private tutorial: Tutorial | null = null;
  private status: Status = { name: "demo" };
  private hud: Hud = EMPTY_HUD;
  private readonly hudListeners = new Set<() => void>();
  private resumeTimer = 0;
  private alpha = 1;
  private reducedMotion = false;

  private readonly renderer: Renderer;
  private readonly effects = new Effects();
  private readonly sound = new SoundEffects();
  private readonly stepper = new FixedStepper();
  private readonly loop = new FrameLoop((seconds) => this.frame(seconds));
  private readonly keyboard: KeyboardInput;
  private readonly stick: TouchStick;
  private readonly resizeObserver: ResizeObserver;

  constructor(
    private readonly elements: ControllerElements,
    private readonly onStatus: (status: Status) => void,
  ) {
    this.renderer = new Renderer(elements.canvas);
    this.sim = this.newSim("endless");
    const isLive = () => this.status.name === "running";
    this.keyboard = new KeyboardInput(window, isLive);
    this.stick = new TouchStick(elements.stage, elements.stickBase, elements.stickKnob, isLive);
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(elements.stage);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("blur", this.pause);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.handleResize();
    this.showDemo();
  }

  destroy(): void {
    this.loop.stop();
    this.keyboard.destroy();
    this.stick.destroy();
    this.sound.destroy();
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("blur", this.pause);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.hudListeners.clear();
  }

  getHud = (): Hud => this.hud;

  subscribeHud = (listener: () => void): (() => void) => {
    this.hudListeners.add(listener);
    return () => this.hudListeners.delete(listener);
  };

  applySettings(settings: Settings, reducedMotion: boolean): void {
    this.sound.configure(settings.sound, settings.volume);
    if (this.reducedMotion === reducedMotion) return;
    this.reducedMotion = reducedMotion;
    if (this.status.name === "demo") this.showDemo();
  }

  /** Must be called from a click or key press, as browsers require. */
  unlockSound(): void {
    this.sound.unlock();
  }

  previewSound(): void {
    this.sound.unlock();
    this.sound.preview();
  }

  showDemo(): void {
    this.begin(this.newDemo(), null, { name: "demo" });
    if (this.reducedMotion) {
      // Show a still in place of the moving background.
      this.loop.stop();
      this.draw(0);
    }
  }

  startRun(mode: RankedMode): void {
    this.begin(this.newSim(mode), null, { name: "running" });
  }

  startTutorial(): void {
    const sim = this.newSim("training");
    this.begin(sim, new Tutorial(sim), { name: "running" });
  }

  pause = (): void => {
    if (this.status.name !== "running") return;
    this.loop.stop();
    this.stick.release();
    this.setStatus({ name: "paused" });
  };

  resume(): void {
    if (this.status.name === "paused") this.goLive();
  }

  chooseUpgrade(id: UpgradeId): void {
    if (this.status.name !== "upgrade" || !chooseUpgrade(this.sim, id)) return;
    this.drainEvents();
    if (this.tutorial) {
      this.tutorial.update([]);
      this.loop.stop();
      this.setStatus({ name: "tutorialDone" });
      return;
    }
    this.goLive();
  }

  /** Result of the current run if it were abandoned now. */
  currentResult(): RunResult | null {
    if (this.sim.mode === "training" || this.status.name === "demo") return null;
    return this.resultFor("quit");
  }

  private newSim(mode: SimState["mode"]): SimState {
    return createSim({
      mode,
      arena: arenaForAspect(this.renderer.aspect),
      seed: (Math.random() * 0x7fffffff) | 0,
    });
  }

  private newDemo(): SimState {
    return createDemoSim(arenaForAspect(this.renderer.aspect), (Math.random() * 0x7fffffff) | 0);
  }

  private begin(sim: SimState, tutorial: Tutorial | null, status: Status): void {
    this.sim = sim;
    this.tutorial = tutorial;
    this.effects.clear();
    this.stepper.reset();
    this.stick.release();
    this.resumeTimer = 0;
    this.alpha = 1;
    this.setStatus(status);
    this.publishHud();
    this.loop.stop();
    if (!document.hidden) this.loop.start();
  }

  private goLive(): void {
    this.stepper.reset();
    this.resumeTimer = RESUME_DELAY;
    this.setStatus({ name: "running" });
    this.publishHud();
    this.loop.start();
  }

  private setStatus(status: Status): void {
    this.status = status;
    this.onStatus(status);
  }

  private resultFor(outcome: RunResult["outcome"]): RunResult {
    const { sim } = this;
    return {
      mode: sim.mode === "endless" ? "endless" : "classic",
      outcome,
      score: sim.score,
      time: sim.time,
      orbs: sim.orbsCollected,
      victoryBonus: sim.victoryBonus,
    };
  }

  private frame(seconds: number): void {
    if (this.status.name === "demo") {
      this.alpha = this.stepper.advance(seconds, () => this.stepDemo());
    } else if (this.status.name === "running") {
      if (this.resumeTimer > 0) {
        this.resumeTimer -= seconds;
        this.alpha = 1;
      } else {
        this.alpha = this.stepper.advance(seconds, () => this.stepLive());
        this.publishHud();
      }
    }
    this.effects.update(Math.min(seconds, 0.1));
    this.draw(seconds);
    // After a run ends, keep drawing only until the last effects have faded.
    const settled = this.effects.particles.length + this.effects.rings.length === 0;
    if (this.status.name === "upgrade" || (this.status.name === "ended" && settled)) this.loop.stop();
  }

  private stepLive(): boolean {
    stepSim(this.sim, this.readInput());
    const events = this.drainEvents();
    this.tutorial?.update(events);
    this.drainEvents();
    const { phase } = this.sim;
    if (phase === "playing") return true;
    this.stick.release();
    if (phase === "upgrade") {
      this.setStatus({
        name: "upgrade",
        offers: [...this.sim.offers],
        levels: { ...this.sim.levels },
      });
    } else {
      this.setStatus({ name: "ended", result: this.resultFor(phase) });
    }
    return false;
  }

  private stepDemo(): boolean {
    const { sim } = this;
    stepSim(sim, botInput(sim));
    for (const event of sim.events) this.effects.handle(event, true);
    sim.events = [];
    if (sim.phase === "upgrade") chooseUpgrade(sim, sim.offers[0]!);
    if (sim.phase === "lost") this.sim = this.newDemo();
    return true;
  }

  private readInput(): Vec {
    const stick = this.stick.vector();
    return stick.x !== 0 || stick.y !== 0 ? stick : this.keyboard.vector();
  }

  private drainEvents(): SimEvent[] {
    const events = this.sim.events;
    this.sim.events = [];
    for (const event of events) {
      this.sound.play(event);
      this.effects.handle(event, this.reducedMotion);
    }
    return events;
  }

  private draw(seconds: number): void {
    this.renderer.draw(this.sim, this.effects, seconds, {
      alpha: this.alpha,
      reducedMotion: this.reducedMotion,
      resumeCue:
        this.status.name === "running" ? Math.max(0, this.resumeTimer / RESUME_DELAY) : 0,
    });
  }

  private publishHud(): void {
    const { sim, tutorial } = this;
    const { player, levels } = sim;
    const next: Hud = {
      hp: player.hp,
      maxHp: player.maxHp,
      seconds: Math.floor(sim.time),
      score: sim.score,
      chain: sim.chain,
      nextUpgrade: UPGRADE_INTERVAL - Math.floor(sim.time % UPGRADE_INTERVAL),
      shield: levels.shield === 0 ? null : player.shieldReady ? 0 : Math.ceil(player.shieldCooldown),
      pulse: levels.pulse === 0 ? null : Math.ceil(player.pulseCooldown),
      tutorialStep: tutorial?.step ?? null,
      tutorialProgress: tutorial ? Math.floor(tutorial.progress * 20) / 20 : 0,
      tutorialHit: tutorial?.wasHit ?? false,
    };
    const keys = Object.keys(next) as (keyof Hud)[];
    if (keys.every((key) => next[key] === this.hud[key])) return;
    this.hud = next;
    for (const listener of this.hudListeners) listener();
  }

  private handleResize(): void {
    const { clientWidth, clientHeight } = this.elements.stage;
    this.renderer.resize(clientWidth, clientHeight);
    if (this.status.name === "demo") {
      const arena = arenaForAspect(this.renderer.aspect);
      if (arena.w !== this.sim.arena.w) return this.showDemo();
    }
    this.draw(0);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code !== "Escape" && event.code !== "KeyP") return;
    if (this.status.name !== "running") return;
    event.preventDefault();
    this.pause();
  };

  private onVisibility = (): void => {
    if (document.hidden) {
      this.keyboard.clear();
      this.pause();
      if (this.status.name === "demo") this.loop.stop();
    } else if (this.status.name === "demo" && !this.reducedMotion) {
      this.loop.start();
    }
  };
}
