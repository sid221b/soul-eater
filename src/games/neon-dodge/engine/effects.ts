import type { SimEvent } from "../core/types";
import { COLORS } from "./palette";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  total: number;
  size: number;
  color: string;
}

interface Ring {
  x: number;
  y: number;
  from: number;
  to: number;
  life: number;
  total: number;
  color: string;
}

interface Label {
  x: number;
  y: number;
  text: string;
  life: number;
  total: number;
}

const MAX_PARTICLES = 140;

/** Decorative feedback only. Nothing here affects the simulation. */
export class Effects {
  particles: Particle[] = [];
  rings: Ring[] = [];
  labels: Label[] = [];
  /** Shake strength, 0 to 1. */
  shake = 0;

  clear(): void {
    this.particles = [];
    this.rings = [];
    this.labels = [];
    this.shake = 0;
  }

  handle(event: SimEvent, reduced: boolean): void {
    switch (event.type) {
      case "orb":
        this.burst(event.x, event.y, COLORS.orb, reduced ? 0 : 7, 110);
        this.labels.push({ x: event.x, y: event.y - 14, text: `+${event.value}`, life: 0.8, total: 0.8 });
        break;
      case "hit":
        this.burst(event.x, event.y, COLORS.damage, reduced ? 0 : 18, 220);
        this.ring(event.x, event.y, 14, 70, 0.4, COLORS.damage);
        if (!reduced) this.shake = 1;
        break;
      case "block":
        this.burst(event.x, event.y, COLORS.shield, reduced ? 0 : 12, 180);
        this.ring(event.x, event.y, 20, 64, 0.35, COLORS.shield);
        break;
      case "pulse":
        this.ring(event.x, event.y, 20, event.radius, 0.35, COLORS.player);
        break;
      case "burnout":
        this.burst(event.x, event.y, COLORS[event.kind], reduced ? 0 : 6, 80);
        break;
      default:
        break;
    }
  }

  update(dt: number): void {
    const drag = Math.exp(-3 * dt);
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= drag;
      particle.vy *= drag;
    }
    for (const ring of this.rings) ring.life -= dt;
    for (const label of this.labels) {
      label.life -= dt;
      label.y -= 26 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.rings = this.rings.filter((r) => r.life > 0);
    this.labels = this.labels.filter((l) => l.life > 0);
    this.shake = Math.max(0, this.shake - dt * 3.5);
  }

  private burst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.4 + Math.random() * 0.6);
      const life = 0.3 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life,
        total: life,
        size: 1.5 + Math.random() * 1.5,
        color,
      });
    }
  }

  private ring(x: number, y: number, from: number, to: number, life: number, color: string): void {
    this.rings.push({ x, y, from, to, life, total: life, color });
  }
}
