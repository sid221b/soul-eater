import { PLAYER } from "../core/config";
import type { Enemy, Player } from "../core/types";
import { COLORS } from "./palette";

type Paint = CanvasRenderingContext2D;

function facet(ctx: Paint, color: string, ...points: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!);
  ctx.closePath();
  ctx.fill();
}

// Ship-local coordinates in world units at the original collision radius.
const NOZZLE_X = -12;
const NOZZLE_Y = 3.6;

/** Paint the detailed airframe once, then rotate the cached sprite at display time. */
function buildAirframe() {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 180;
  const ctx = sprite.getContext("2d")!;
  ctx.setTransform(5, 0, 0, 5, 90, 90);
  ctx.lineJoin = "round";

  function metal(y1: number, y2: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(0, y1, 0, y2);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function panel(d: string, fill: string | CanvasGradient, rim?: string) {
    const shape = new Path2D(d);
    ctx.fillStyle = fill;
    ctx.fill(shape);
    if (rim) {
      ctx.lineWidth = .55;
      ctx.strokeStyle = rim;
      ctx.stroke(shape);
    }
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    // Swept main wing, leading-edge slat, recessed flaps and position light.
    const wing = metal(3, 14, "#234680", "#a0e4ff", "#f5ffff", "#479bda");
    panel("M9 2 L-3 14.5 H-6 L-5 9 L-7 4 Z", wing, "#c1ffff");
    panel("M7 3 L-3 14 H-5 L2 5 Z", "#00eaff");
    panel("M-5 12 L-4 8 L-5 5 H-2 L-3 9 Z", "#1e5494");
    panel("M-7 14.8 V13.6 H-1 L.5 14.3 Z", "#b8ffff");
    // Separate tailplanes leave a notch behind each wing.
    panel("M-5 4 L-11 9.5 H-14 L-12 4 Z", wing, "#78edff");
    panel("M-7 5 L-12 9 L-10 5 Z", "#135db5");
    // Intake, cylindrical engine housing and dark, banded nozzle.
    panel("M6 2 L4 6 H-9 L-12 5 V2 Z", "#0b2347", "#7cc7f4");
    panel("M3 1 L1 6 L-9 5.5 V1 Z", metal(1, 6, "#1c3770", "#e7ffff", "#6cb8ef", "#19326a"));
    panel("M-8 1.7 L-12 2 V5.2 L-8 5.5 Z", metal(2, 5, "#172b54", "#94ceec", "#102048"));
    ctx.fillStyle = "#081b39";
    ctx.fillRect(-10, 1.8, .65, 3.6);
    ctx.fillStyle = "#ddffff";
    ctx.fillRect(NOZZLE_X, NOZZLE_Y - 1.5, 1, 3);
    // Canted vertical fin.
    panel("M-2 4 L-10 7.5 H-12 L-7 4 Z", "#13437c", "#65fbff");
    ctx.restore();
  }

  const hull = metal(-3, 3, "#40baf8", "#f9ffff", "#b0e7ff", "#479cd3", "#263e81");
  panel("M17 0 Q10 -3 3 -3 L-10 -1.4 -12 0 -10 1.4 3 3 Q10 3 17 0Z", hull, "#cbffff");
  panel("M-10 0 L-1 -1 V1 Z", "#007ecc");
  // Bubble canopy with a dark gasket and a reflection along the sunward edge.
  panel("M.5 -2 Q6 -3 10 0 Q6 3 .5 2 Q-2 0 .5 -2Z",
    metal(-2, 2, "#2cb6ff", "#082853", "#040d27", "#2467b9"), "#10264b");
  panel("M1 -1.4 Q5 -2 8 0 Q4 -1 1 -.4Z", "#8dffff");
  return sprite;
}

/** Visual pose only: steering and collisions never wait for the airframe to turn. */
export class Interceptor {
  private readonly sprite = buildAirframe();
  private ship?: Player;
  private angle = -Math.PI / 2;
  private lastTime = 0;
  private bank = 0;
  private thrust = 0;
  private trail: { x: number; y: number; angle: number; span: number; time: number }[] = [];

  private get span() {
    return 1 - .19 * Math.abs(this.bank);
  }

  update(player: Player, x: number, y: number, time: number, reduced: boolean) {
    if (this.ship !== player) {
      this.ship = player;
      this.angle = -Math.PI / 2;
      this.lastTime = time;
      this.bank = 0;
      this.trail = [];
    }
    const elapsed = time - this.lastTime;
    this.lastTime = time;
    const speed = Math.hypot(player.vx, player.vy);
    const target = speed > 10 ? Math.atan2(player.vy, player.vx) : this.angle;
    const delta = target - this.angle;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const blend = reduced ? 1 : 1 - Math.exp(-22 * elapsed);
    this.angle += turn * blend;
    const lean = reduced ? 0 : Math.max(-1, Math.min(1, turn * 1.8));
    this.bank += (lean - this.bank) * blend;
    this.thrust = Math.min(1, speed / PLAYER.speed);
    if (reduced) this.trail = [];
    else if (this.trail.at(-1)?.time !== time) {
      this.trail.push({ x, y, angle: this.angle, span: this.span, time });
      while (this.trail.length && time - this.trail[0]!.time > .18) this.trail.shift();
    }
  }

  draw(ctx: Paint, x: number, y: number, radius: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    const scale = radius / PLAYER.radius;
    ctx.scale(scale, scale * this.span);
    ctx.transform(1, 0, this.bank * .1, 1, 0, 0);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.sprite, -18, -18, 36, 36);
    ctx.restore();
  }

  drawExhaust(ctx: Paint, x: number, y: number, radius: number) {
    const scale = radius / PLAYER.radius;
    ctx.save();
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      let previousX = 0, previousY = 0;
      for (const [i, sample] of this.trail.entries()) {
        const dx = Math.cos(sample.angle), dy = Math.sin(sample.angle);
        const offset = side * NOZZLE_Y * sample.span;
        const x = sample.x + scale * (NOZZLE_X * dx - offset * dy);
        const y = sample.y + scale * (NOZZLE_X * dy + offset * dx);
        if (i > 0) {
          const strength = i / this.trail.length;
          ctx.beginPath();
          ctx.moveTo(previousX, previousY);
          ctx.lineTo(x, y);
          ctx.strokeStyle = "#038eff";
          ctx.globalAlpha = strength * .22;
          ctx.lineWidth = strength * 8 * scale;
          ctx.stroke();
          ctx.strokeStyle = COLORS.player;
          ctx.globalAlpha = strength * .65;
          ctx.lineWidth = strength * 2.5 * scale;
          ctx.stroke();
        }
        previousX = x;
        previousY = y;
      }
    }
    // The hot core remains attached to each nozzle, even at idle.
    ctx.globalAlpha = 1;
    ctx.translate(x, y);
    ctx.rotate(this.angle);
    ctx.scale(scale, scale * this.span);
    const length = 3 + this.thrust * 13;
    const flame = ctx.createLinearGradient(NOZZLE_X, 0, NOZZLE_X - length, 0);
    flame.addColorStop(0, "#ffffff");
    flame.addColorStop(.32, COLORS.player);
    flame.addColorStop(1, "#007aff00");
    ctx.fillStyle = flame;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(NOZZLE_X - length / 2 + .5, side * NOZZLE_Y, length / 2, 1.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Draw over the filled silhouette, leaving the outer warning color intact. */
export function drawArmor(ctx: Paint, enemy: Enemy) {
  const r = enemy.radius;
  ctx.save();
  ctx.scale(r, r);
  if (enemy.kind === "drifter") {
    for (let i = 0; i < 6; i++) {
      facet(ctx, i < 3 ? "#7842da" : "#e6cdff", 1, 0, .5, .866, .3, .52, .6, 0);
      ctx.rotate(Math.PI / 3);
    }
    ctx.fillStyle = "#33176a";
    ctx.beginPath();
    ctx.arc(0, 0, .53, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e5dbff";
    ctx.beginPath();
    ctx.arc(0, 0, .22, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === "chaser") {
    facet(ctx, "#b50948", 1.38, 0, -.78, 1, -.3, 0);
    facet(ctx, "#ffb5ba", 1.38, 0, -.79, -1, -.25, -.42);
    facet(ctx, "#620b38", .77, 0, -.45, -.5, -.18, 0, -.45, .5);
    facet(ctx, "#fff", .58, 0, -.12, -.14, -.12, .14);
  } else {
    facet(ctx, "#f27011", 1.32, 0, 0, .92, -1.32, 0);
    facet(ctx, "#fff3ae", 1.32, 0, 0, -.92, -.49, -.52);
    facet(ctx, "#7f310a", .82, 0, 0, -.56, -.83, 0, 0, .56);
    facet(ctx, "#ffdc50", .48, 0, -.26, -.32, -.26, .32);
  }
  ctx.restore();
}
