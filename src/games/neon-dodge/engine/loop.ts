import { DT } from "../core/config";

/** Longest frame that is simulated in full. Anything beyond this (a stall) is dropped. */
const MAX_FRAME = 0.25;
const EPSILON = 1e-9;

/** Converts variable frame times into whole fixed ticks. */
export class FixedStepper {
  private accumulator = 0;

  /**
   * Runs `step` once per elapsed tick. `step` returns false to stop early, for example when an
   * upgrade choice appears. Returns the fraction of a tick left over, for interpolation.
   */
  advance(frameSeconds: number, step: () => boolean): number {
    this.accumulator += Math.min(Math.max(frameSeconds, 0), MAX_FRAME);
    while (this.accumulator >= DT - EPSILON) {
      this.accumulator -= DT;
      if (!step()) {
        this.accumulator = 0;
        return 1;
      }
    }
    return Math.min(1, Math.max(0, this.accumulator / DT));
  }

  reset(): void {
    this.accumulator = 0;
  }
}

export interface FrameScheduler {
  request: (callback: (now: number) => void) => number;
  cancel: (handle: number) => void;
}

const browserScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/** A cancellable animation loop. No frames are requested while it is stopped. */
export class FrameLoop {
  private handle: number | null = null;
  private last: number | null = null;

  constructor(
    private readonly onFrame: (frameSeconds: number) => void,
    private readonly scheduler: FrameScheduler = browserScheduler,
  ) {}

  get running(): boolean {
    return this.handle !== null;
  }

  start(): void {
    if (this.handle !== null) return;
    this.last = null;
    this.handle = this.scheduler.request(this.tick);
  }

  stop(): void {
    if (this.handle === null) return;
    this.scheduler.cancel(this.handle);
    this.handle = null;
  }

  private tick = (now: number): void => {
    const seconds = this.last === null ? 0 : (now - this.last) / 1000;
    this.last = now;
    this.handle = this.scheduler.request(this.tick);
    this.onFrame(seconds);
  };
}
