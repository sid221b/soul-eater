import { LEAVING_TIME, ORB, SPAWN } from "../core/config";
import { dashEndPoint } from "../core/enemies";
import type { Arena, Enemy, EnemyKind, SimState, Warning } from "../core/types";
import { getStats } from "../core/upgrades";
import type { Effects } from "./effects";
import { CANVAS_FONT, COLORS } from "./palette";
import { drawArmor, Interceptor } from "./ships";

const TAU = Math.PI * 2;
const GRID = 46;
const MAX_PIXEL_RATIO = 2;
/** Small enough to sit fully inside the wall. */
const WARNING_RADIUS = 16;

export interface DrawOptions {
  /** Fraction of a tick to interpolate between the previous and current positions. */
  alpha: number;
  reducedMotion: boolean;
  /** 1 down to 0 while play is about to resume. Zero when play is live. */
  resumeCue: number;
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Draws simulation state to a canvas. Reads state and never changes it. */
export class Renderer {
  private readonly context: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private ratio = 1;
  private background: HTMLCanvasElement | null = null;
  private backgroundKey = "";
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private readonly interceptor = new Interceptor();
  /** Drives idle animation. Advances with frame time, not simulation time. */
  private clock = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly padding = 10,
  ) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is not available in this browser.");
    this.context = context;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round(this.height * this.ratio);
  }

  /** Size of the drawable area inside the padding, for choosing an arena shape. */
  get aspect(): number {
    return (this.width - this.padding * 2) / Math.max(1, this.height - this.padding * 2);
  }

  /** How arena units map to CSS pixels inside the canvas. */
  viewFor(arena: Arena): { scale: number; x: number; y: number } {
    const scale = Math.max(
      0.01,
      Math.min(
        (this.width - this.padding * 2) / arena.w,
        (this.height - this.padding * 2) / arena.h,
      ),
    );
    return {
      scale,
      x: (this.width - arena.w * scale) / 2,
      y: (this.height - arena.h * scale) / 2,
    };
  }

  draw(state: SimState, effects: Effects, frameSeconds: number, options: DrawOptions): void {
    const { context: ctx } = this;
    const { alpha, reducedMotion } = options;
    this.clock += frameSeconds;
    const view = this.viewFor(state.arena);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Replace the frame, retaining transparency over the static orbital backdrop.
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(this.getBackground(state.arena), 0, 0);
    ctx.globalCompositeOperation = "source-over";

    const shake = reducedMotion ? 0 : effects.shake * 5;
    const sx = shake * Math.sin(this.clock * 71);
    const sy = shake * Math.cos(this.clock * 83);
    ctx.setTransform(
      this.ratio * view.scale,
      0,
      0,
      this.ratio * view.scale,
      this.ratio * (view.x + sx),
      this.ratio * (view.y + sy),
    );

    // Decoration goes down first so it can never cover a hazard.
    this.drawEffects(effects);
    this.drawLabels(effects);
    const { player } = state;
    const x = lerp(player.px, player.x, alpha);
    const y = lerp(player.py, player.y, alpha);
    this.interceptor.update(player, x, y, state.time, reducedMotion);
    this.interceptor.drawExhaust(ctx, x, y, getStats(state.levels).hitRadius);
    for (const enemy of state.enemies) this.drawTelegraph(enemy, state.arena, alpha);
    for (const orb of state.orbs) this.drawOrb(orb.x, orb.y, orb.life, state.mode === "training");
    for (const enemy of state.enemies) this.drawEnemy(enemy, state.arena, alpha);
    // The ship stays visible inside a pack, along with its invulnerability ring.
    this.drawPlayer(state, x, y, reducedMotion);
    for (const warning of state.warnings) this.drawWarning(warning);
    if (options.resumeCue > 0) this.drawResumeCue(state, options.resumeCue);
  }

  /** The arena and grid never change, so they are drawn once and reused. */
  private getBackground(arena: Arena): HTMLCanvasElement {
    const key = `${this.canvas.width}x${this.canvas.height}:${arena.w}x${arena.h}`;
    if (this.background && this.backgroundKey === key) return this.background;
    const background = this.background ?? document.createElement("canvas");
    background.width = this.canvas.width;
    background.height = this.canvas.height;
    const ctx = background.getContext("2d")!;
    const view = this.viewFor(arena);
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(0, 0, background.width, background.height);
    const s = this.ratio * view.scale;
    ctx.setTransform(s, 0, 0, s, this.ratio * view.x, this.ratio * view.y);
    const { w, h } = arena;
    ctx.clearRect(0, 0, w, h);
    const haze = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
    haze.addColorStop(0, "#091534c7");
    haze.addColorStop(.75, "#091032a1");
    haze.addColorStop(1, "#060a23c9");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    const drawLine = (x1: number, y1: number, x2: number, y2: number, major: boolean) => {
      ctx.strokeStyle = major ? COLORS.gridMajor : COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    // Lines are counted from the center so the grid is symmetrical in any arena shape.
    for (let i = 0; i * GRID < arena.w / 2; i++) {
      for (const x of i ? [w / 2 + i * GRID, w / 2 - i * GRID] : [w / 2]) {
        drawLine(x, 0, x, arena.h, i % 4 === 0);
      }
    }
    for (let i = 0; i * GRID < arena.h / 2; i++) {
      for (const y of i ? [h / 2 + i * GRID, h / 2 - i * GRID] : [h / 2]) {
        drawLine(0, y, arena.w, y, i % 4 === 0);
      }
    }
    // Recessed perimeter rails and illuminated corners.
    ctx.strokeStyle = "#0b1d43";
    ctx.lineWidth = 9;
    ctx.strokeRect(0, 0, w, h);
    ctx.shadowColor = "#008eff";
    ctx.shadowBlur = 13 * s;
    ctx.strokeStyle = COLORS.wall;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
    ctx.strokeStyle = "#7dfaff";
    ctx.lineWidth = 3;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      ctx.save();
      ctx.translate(dx === 1 ? 0 : w, dy === 1 ? 0 : h);
      ctx.scale(dx, dy);
      ctx.beginPath();
      ctx.moveTo(0, 45);
      ctx.lineTo(0, 0);
      ctx.lineTo(45, 0);
      ctx.moveTo(51, 0);
      ctx.lineTo(59, 0);
      ctx.moveTo(0, 51);
      ctx.lineTo(0, 59);
      ctx.stroke();
      ctx.restore();
    }
    this.background = background;
    this.backgroundKey = key;
    return background;
  }

  /** Soft glows are cached sprites, which is far cheaper than canvas shadows. */
  private drawGlow(color: string, x: number, y: number, radius: number, opacity: number): void {
    let glow = this.glows.get(color);
    if (!glow) {
      glow = document.createElement("canvas");
      glow.width = 64;
      glow.height = 64;
      const ctx = glow.getContext("2d")!;
      const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, `${color}00`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 64, 64);
      this.glows.set(color, glow);
    }
    this.context.globalAlpha = opacity;
    this.context.drawImage(glow, x - radius, y - radius, radius * 2, radius * 2);
    this.context.globalAlpha = 1;
  }

  private drawEffects(effects: Effects): void {
    const { context: ctx } = this;
    for (const ring of effects.rings) {
      const t = 1 - ring.life / ring.total;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, lerp(ring.from, ring.to, 1 - (1 - t) ** 2), 0, TAU);
      ctx.stroke();
    }
    for (const particle of effects.particles) {
      ctx.globalAlpha = (particle.life / particle.total) * 0.6;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawLabels(effects: Effects): void {
    const { context: ctx } = this;
    ctx.font = `700 15px ${CANVAS_FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.orb;
    for (const label of effects.labels) {
      ctx.globalAlpha = Math.min(1, (label.life / label.total) * 1.6);
      ctx.fillText(label.text, label.x, label.y);
    }
    ctx.globalAlpha = 1;
  }

  /** The lane a charger is about to cross. Its fill grows until the dash starts. */
  private drawTelegraph(enemy: Enemy, arena: Arena, alpha: number): void {
    if (enemy.kind !== "charger" || enemy.state !== "windup" || enemy.leaving > 0) return;
    const { context: ctx } = this;
    const x = lerp(enemy.px, enemy.x, alpha);
    const y = lerp(enemy.py, enemy.y, alpha);
    const end = dashEndPoint(enemy, arena);
    const length = Math.hypot(end.x - x, end.y - y);
    const progress = 1 - enemy.stateTime / enemy.stateTotal;
    const r = enemy.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(enemy.dirY, enemy.dirX));
    ctx.fillStyle = COLORS.charger;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(0, -r, length + r, r * 2);
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, -r, (length + r) * progress, r * 2);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = COLORS.charger;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(length + r, -r);
    ctx.moveTo(0, r);
    ctx.lineTo(length + r, r);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = .6;
    ctx.lineWidth = 2.5;
    for (let i = 30; i < length - 6; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, -5);
      ctx.lineTo(i + 6, 0);
      ctx.lineTo(i, 5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(length + r, -r);
    ctx.lineTo(length + r, r);
    ctx.stroke();
    ctx.restore();
  }

  private traceShape(kind: EnemyKind, r: number): void {
    const { context: ctx } = this;
    ctx.beginPath();
    if (kind === "chaser") {
      ctx.moveTo(r * 1.4, 0);
      ctx.lineTo(-r * 0.85, r * 1.1);
      ctx.lineTo(-r * 0.35, 0);
      ctx.lineTo(-r * 0.85, -r * 1.1);
    } else if (kind === "charger") {
      ctx.moveTo(r * 1.35, 0);
      ctx.lineTo(0, r * 0.95);
      ctx.lineTo(-r * 1.35, 0);
      ctx.lineTo(0, -r * 0.95);
    } else {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * TAU;
        const px = Math.cos(angle) * r * 1.08;
        const py = Math.sin(angle) * r * 1.08;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  }

  private drawEnemy(enemy: Enemy, arena: Arena, alpha: number): void {
    const { context: ctx } = this;
    const x = lerp(enemy.px, enemy.x, alpha);
    const y = lerp(enemy.py, enemy.y, alpha);
    const color = COLORS[enemy.kind];
    // Harmless enemies are drawn small and hollow while they appear and burn out.
    let size = 1;
    if (enemy.entering > 0) size = 1 - enemy.entering / SPAWN.entering;
    if (enemy.leaving > 0) size = enemy.leaving / LEAVING_TIME;
    const solid = enemy.entering <= 0 && enemy.leaving <= 0;

    if (solid) this.drawGlow(color, x, y, enemy.radius * 2.7, 0.45);
    if (enemy.kind === "drifter" && solid && enemy.stun <= 0) {
      this.drawHeading(enemy, arena, x, y);
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(enemy.angle);
    ctx.scale(0.35 + size * 0.65, 0.35 + size * 0.65);
    this.traceShape(enemy.kind, enemy.radius);
    ctx.lineJoin = "round";
    ctx.globalAlpha = solid ? 1 : 0.25 + size * 0.5;
    if (solid) {
      ctx.fillStyle = enemy.stun > 0 ? COLORS.arena : color;
      ctx.fill();
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = solid && enemy.stun <= 0 ? "#ffffff" : color;
    ctx.stroke();
    if (solid && enemy.stun <= 0) drawArmor(ctx, enemy);
    if (enemy.kind === "charger" && enemy.state === "windup") {
      const progress = 1 - enemy.stateTime / enemy.stateTotal;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius * 0.6 * progress, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Dots along a drifter's path, including the next bounce. */
  private drawHeading(enemy: Enemy, arena: Arena, x: number, y: number): void {
    const { context: ctx } = this;
    const r = enemy.radius;
    ctx.fillStyle = COLORS.drifter;
    for (let i = 1; i <= 4; i++) {
      const t = 0.1 + i * 0.11;
      ctx.globalAlpha = 0.95 - i * 0.16;
      ctx.beginPath();
      ctx.arc(
        reflect(x + enemy.vx * t, r, arena.w - r),
        reflect(y + enemy.vy * t, r, arena.h - r),
        2,
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawOrb(x: number, y: number, life: number, permanent: boolean): void {
    const { context: ctx } = this;
    const fading = !permanent && life < ORB.fadeWarning;
    const remaining = fading ? life / ORB.fadeWarning : 1;
    this.drawGlow(COLORS.orb, x, y, ORB.radius * 3.8, 0.46 * remaining);
    const shine = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, ORB.radius);
    shine.addColorStop(0, "#ffffff");
    shine.addColorStop(.44, COLORS.orb);
    shine.addColorStop(1, "#00b575");
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.arc(x, y, ORB.radius * (0.5 + 0.5 * remaining), 0, TAU);
    ctx.fill();
    // The outer ring drains as the orb runs out of time.
    ctx.strokeStyle = COLORS.orb;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, ORB.radius + 3, -Math.PI / 2, -Math.PI / 2 + TAU * remaining);
    ctx.stroke();
  }

  private drawPlayer(state: SimState, x: number, y: number, reducedMotion: boolean): void {
    const { context: ctx } = this;
    const { player } = state;
    const stats = getStats(state.levels);
    const r = stats.hitRadius;

    ctx.strokeStyle = COLORS.player;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(x, y, stats.pickupRadius, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const invulnerable = player.invuln > 0;
    const dim = invulnerable && (reducedMotion || Math.sin(player.invuln * 20) > 0);
    this.drawGlow(COLORS.player, x, y, r * 3.8, dim ? 0.18 : 0.5);
    ctx.globalAlpha = dim ? 0.55 : 1;
    this.interceptor.draw(ctx, x, y, r);
    ctx.globalAlpha = 1;

    if (player.shieldReady) {
      ctx.strokeStyle = COLORS.shield;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const angle = (i / 6) * TAU + (reducedMotion ? 0 : this.clock * 0.5);
        ctx.lineTo(x + Math.cos(angle) * (r + 9), y + Math.sin(angle) * (r + 9));
      }
      ctx.stroke();
    }

    if (invulnerable) {
      // The arc drains to show exactly how much protection is left.
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * (player.invuln / player.invulnTotal));
      ctx.stroke();
    }
  }

  private drawWarning(warning: Warning): void {
    const { context: ctx } = this;
    const color = COLORS[warning.kind];
    const progress = 1 - warning.time / SPAWN.warning;
    const inward = { top: Math.PI / 2, bottom: -Math.PI / 2, left: 0, right: Math.PI }[warning.edge];
    ctx.save();
    ctx.translate(warning.x, warning.y);
    this.drawGlow(color, 0, 0, 40, 0.15 + progress * 0.2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, WARNING_RADIUS, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, WARNING_RADIUS, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
    ctx.stroke();
    ctx.rotate(inward);
    ctx.lineWidth = 2;
    this.traceShape(warning.kind, 7);
    ctx.stroke();
    // A chevron points into the arena.
    ctx.beginPath();
    ctx.moveTo(WARNING_RADIUS + 7, -6);
    ctx.lineTo(WARNING_RADIUS + 13, 0);
    ctx.lineTo(WARNING_RADIUS + 7, 6);
    ctx.stroke();
    ctx.restore();
  }

  private drawResumeCue(state: SimState, cue: number): void {
    const { context: ctx } = this;
    const { x, y } = state.player;
    ctx.strokeStyle = COLORS.text;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(x, y, 26 + cue * 46, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** Folds a position past a wall back inside, as a bounce would. */
function reflect(value: number, min: number, max: number): number {
  if (value < min) return min + (min - value);
  if (value > max) return max - (value - max);
  return value;
}
