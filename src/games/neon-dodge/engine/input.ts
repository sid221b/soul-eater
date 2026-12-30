import type { Vec } from "../core/types";

const KEY_DIRECTIONS: Record<string, Vec> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

export const STICK_RADIUS = 56;
const STICK_DEADZONE = 0.14;

/** Turns a drag offset in pixels into a movement vector with a deadzone and a length up to 1. */
export function stickVector(dx: number, dy: number): Vec {
  const length = Math.hypot(dx, dy);
  const strength = Math.min(1, length / STICK_RADIUS);
  if (strength < STICK_DEADZONE) return { x: 0, y: 0 };
  const scaled = (strength - STICK_DEADZONE) / (1 - STICK_DEADZONE);
  return { x: (dx / length) * scaled, y: (dy / length) * scaled };
}

/**
 * Tracks held movement keys. Keys stay tracked while menus are open so a key released there is
 * noticed, and everything is cleared when the window loses focus and keyup events stop arriving.
 */
export class KeyboardInput {
  private readonly held = new Set<string>();

  constructor(
    private readonly target: EventTarget,
    /** Arrow keys only have their scrolling blocked while this returns true. */
    private readonly capturesKeys: () => boolean,
  ) {
    target.addEventListener("keydown", this.onKeyDown);
    target.addEventListener("keyup", this.onKeyUp);
    target.addEventListener("blur", this.clear);
  }

  clear = (): void => this.held.clear();

  vector(): Vec {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      x += KEY_DIRECTIONS[code]!.x;
      y += KEY_DIRECTIONS[code]!.y;
    }
    // W and Up together count once.
    x = Math.sign(x);
    y = Math.sign(y);
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  destroy(): void {
    this.target.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("keyup", this.onKeyUp);
    this.target.removeEventListener("blur", this.clear);
    this.clear();
  }

  private onKeyDown = (event: Event): void => {
    const key = event as KeyboardEvent;
    if (key.metaKey || key.ctrlKey || key.altKey) {
      // macOS sends no keyup for keys released while Command is down.
      this.clear();
      return;
    }
    if (!(key.code in KEY_DIRECTIONS)) return;
    this.held.add(key.code);
    if (this.capturesKeys()) key.preventDefault();
  };

  private onKeyUp = (event: Event): void => {
    const key = event as KeyboardEvent;
    if (key.key === "Meta") this.clear();
    this.held.delete(key.code);
  };
}

/** A joystick that appears wherever the player first touches the stage. */
export class TouchStick {
  private pointer: number | null = null;
  private originX = 0;
  private originY = 0;
  private current: Vec = { x: 0, y: 0 };

  constructor(
    private readonly stage: HTMLElement,
    private readonly base: HTMLElement,
    private readonly knob: HTMLElement,
    private readonly isActive: () => boolean,
  ) {
    stage.addEventListener("pointerdown", this.onDown);
    stage.addEventListener("pointermove", this.onMove);
    stage.addEventListener("pointerup", this.onEnd);
    stage.addEventListener("pointercancel", this.onEnd);
    stage.addEventListener("lostpointercapture", this.onEnd);
  }

  vector(): Vec {
    return this.current;
  }

  release = (): void => {
    this.pointer = null;
    this.current = { x: 0, y: 0 };
    this.base.style.opacity = "0";
  };

  destroy(): void {
    this.stage.removeEventListener("pointerdown", this.onDown);
    this.stage.removeEventListener("pointermove", this.onMove);
    this.stage.removeEventListener("pointerup", this.onEnd);
    this.stage.removeEventListener("pointercancel", this.onEnd);
    this.stage.removeEventListener("lostpointercapture", this.onEnd);
    this.release();
  }

  private onDown = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" || this.pointer !== null || !this.isActive()) return;
    event.preventDefault();
    this.pointer = event.pointerId;
    this.stage.setPointerCapture(event.pointerId);
    this.originX = event.clientX;
    this.originY = event.clientY;
    const bounds = this.stage.getBoundingClientRect();
    this.base.style.transform = `translate(${event.clientX - bounds.left}px, ${event.clientY - bounds.top}px)`;
    this.base.style.opacity = "1";
    this.knob.style.transform = "translate(0px, 0px)";
  };

  private onMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.pointer) return;
    const dx = event.clientX - this.originX;
    const dy = event.clientY - this.originY;
    this.current = stickVector(dx, dy);
    const pull = Math.min(1, STICK_RADIUS / (Math.hypot(dx, dy) || 1));
    this.knob.style.transform = `translate(${dx * pull}px, ${dy * pull}px)`;
  };

  private onEnd = (event: PointerEvent): void => {
    if (event.pointerId === this.pointer) this.release();
  };
}
