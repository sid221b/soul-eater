import { DT } from "./config";
import { startLeaving } from "./enemies";
import { addOrb, addWarning, offerUpgrades } from "./simulation";
import type { EnemyKind, SimEvent, SimState } from "./types";

export const TUTORIAL_STEPS = ["move", "collect", "chaser", "charger", "upgrade"] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number] | "done";

const MOVE_DISTANCE = 420;
const ORBS_NEEDED = 3;
const DODGE_SECONDS = 5;

/** Drives a "training" simulation through short, hands-on steps. */
export class Tutorial {
  step: TutorialStep = "move";
  /** Completion of the current step, 0 to 1. */
  progress = 0;
  /** True after a hit during the current step, until the next attempt starts. */
  wasHit = false;
  private amount = 0;

  constructor(private readonly sim: SimState) {}

  /** Call once after every simulation tick with the events that tick produced. */
  update(events: readonly SimEvent[]): void {
    const { sim } = this;
    const hit = events.some((event) => event.type === "hit");
    switch (this.step) {
      case "move":
        this.amount += Math.hypot(sim.player.x - sim.player.px, sim.player.y - sim.player.py);
        this.progress = Math.min(1, this.amount / MOVE_DISTANCE);
        if (this.progress >= 1) {
          this.enter("collect");
          for (let i = 0; i < ORBS_NEEDED; i++) addOrb(sim);
        }
        break;
      case "collect":
        this.amount += events.filter((event) => event.type === "orb").length;
        this.progress = this.amount / ORBS_NEEDED;
        if (this.amount >= ORBS_NEEDED) this.enter("chaser");
        break;
      case "chaser":
        this.keepOne("chaser");
        if (hit) {
          this.amount = 0;
          this.wasHit = true;
        } else if (sim.enemies.some((e) => e.kind === "chaser" && e.entering <= 0 && e.leaving <= 0)) {
          this.amount += DT;
          if (this.amount > 1.5) this.wasHit = false;
        }
        this.progress = Math.min(1, this.amount / DODGE_SECONDS);
        if (this.progress >= 1) {
          for (const enemy of sim.enemies) startLeaving(sim, enemy);
          this.enter("charger");
        }
        break;
      case "charger":
        this.keepOne("charger");
        if (events.some((event) => event.type === "windup")) this.wasHit = false;
        if (hit) this.wasHit = true;
        if (events.some((event) => event.type === "dashEnd") && !this.wasHit) {
          for (const enemy of sim.enemies) startLeaving(sim, enemy);
          this.enter("upgrade");
          offerUpgrades(sim);
        }
        break;
      case "upgrade":
        if (sim.phase === "playing") this.enter("done");
        break;
      case "done":
        break;
    }
  }

  private enter(step: TutorialStep): void {
    this.step = step;
    this.progress = 0;
    this.amount = 0;
    this.wasHit = false;
  }

  private keepOne(kind: EnemyKind): void {
    const { sim } = this;
    if (sim.warnings.length === 0 && !sim.enemies.some((enemy) => enemy.kind === kind)) {
      addWarning(sim, kind);
    }
  }
}
