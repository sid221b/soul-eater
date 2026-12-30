import { add, compose, cross, dot, identity, normalize, scale, sub, type Mat4, type Vec3 } from "./math";

/** Floats per vertex: position, normal, linear color, then glow, gloss and entrance delay. */
export const STRIDE = 12;

export interface Finish {
  /** Light given off, from 0 to about 1. */
  glow?: number;
  /** 0 is chalk, 1 is wet glass. */
  gloss?: number;
  /** Seconds before this piece rises out of the slab. 0 means it is always in place. */
  delay?: number;
}

/** sRGB hex to linear light, so shading adds up correctly. */
export function linear(hex: string): Vec3 {
  return [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3;
}

/** Builds a mesh out of simple solids. Each call to `at` and `paint` applies to the shapes after it. */
export class Sculpt {
  readonly data: number[] = [];
  private matrix: Mat4 = identity();
  private color: Vec3 = [1, 1, 1];
  private finish: Required<Finish> = { glow: 0, gloss: 0.15, delay: 0 };
  private tone: ((point: Vec3) => number) | null = null;

  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    this.matrix = compose([x, y, z], [rx, ry, rz], [1, 1, 1]);
    return this;
  }

  paint(hex: string, { glow = 0, gloss = 0.15, delay = 0 }: Finish = {}): this {
    this.color = linear(hex);
    this.finish = { glow, gloss, delay };
    return this;
  }

  /** Darkens or lightens by position, which is how corners get their soft shade. */
  shade(tone: ((point: Vec3) => number) | null): this {
    this.tone = tone;
    return this;
  }

  /** A box with chamfered edges, so every edge catches the light. */
  block(width: number, height: number, depth: number, bevel = 0.03): this {
    const half: Vec3 = [width / 2, height / 2, depth / 2];
    const edge = Math.min(bevel, ...half);
    const corner = (axis: number, sign: Vec3): Vec3 =>
      sign.map((s, i) => s * (half[i]! - (i === axis ? 0 : edge))) as Vec3;
    const signs = [-1, 1];
    for (let a = 0; a < 3; a++) {
      const [b, c] = [(a + 1) % 3, (a + 2) % 3];
      const sign = (sa: number, sb: number, sc: number) => {
        const out: Vec3 = [0, 0, 0];
        out[a] = sa;
        out[b] = sb;
        out[c] = sc;
        return out;
      };
      for (const s of signs) {
        this.face([corner(a, sign(s, -1, -1)), corner(a, sign(s, 1, -1)), corner(a, sign(s, 1, 1)), corner(a, sign(s, -1, 1))]);
        for (const t of signs) {
          this.face([corner(a, sign(s, t, -1)), corner(a, sign(s, t, 1)), corner(b, sign(s, t, 1)), corner(b, sign(s, t, -1))]);
        }
      }
    }
    for (const x of signs) for (const y of signs) for (const z of signs) {
      this.face([corner(0, [x, y, z]), corner(1, [x, y, z]), corner(2, [x, y, z])]);
    }
    return this;
  }

  /** Spins a profile of [radius, height] points, listed bottom to top, around the y axis. */
  lathe(profile: [number, number][], sides = 18): this {
    const slopes = profile.slice(1).map(([r, y], i): [number, number] => {
      const [r0, y0] = profile[i]!;
      const length = Math.hypot(r - r0, y - y0) || 1;
      return [(y - y0) / length, (r0 - r) / length];
    });
    const spin = (r: number, y: number, side: number): Vec3 => {
      const angle = side / sides * Math.PI * 2;
      return [Math.sin(angle) * r, y, Math.cos(angle) * r];
    };
    // Soften across gentle bends and keep hard corners hard.
    const normalAt = (segment: number, end: 0 | 1): [number, number] => {
      const own = slopes[segment]!;
      const next = slopes[segment + (end ? 1 : -1)];
      return next && own[0] * next[0] + own[1] * next[1] > 0.55 ? [own[0] + next[0], own[1] + next[1]] : own;
    };
    for (let i = 0; i < slopes.length; i++) {
      const [low, high] = [profile[i]!, profile[i + 1]!];
      const [nLow, nHigh] = [normalAt(i, 0), normalAt(i, 1)];
      for (let side = 0; side < sides; side++) {
        const at = (point: [number, number], normal: [number, number], turn: number) =>
          [spin(point[0], point[1], turn), normalize(spin(normal[0], normal[1], turn))] as const;
        const [a, b, c, d] = [at(low, nLow, side), at(low, nLow, side + 1), at(high, nHigh, side + 1), at(high, nHigh, side)];
        for (const [point, normal] of [a, b, c, a, c, d]) this.vertex(point, normal);
      }
    }
    return this;
  }

  ball(radius: number, squash = 1, sides = 16): this {
    const steps = Math.max(6, sides / 2);
    return this.lathe(Array.from({ length: steps + 1 }, (_, i) => {
      const angle = i / steps * Math.PI;
      return [Math.sin(angle) * radius, -Math.cos(angle) * radius * squash];
    }), sides);
  }

  /** A capped rod standing on the current point. */
  rod(bottom: number, top: number, height: number, sides = 10): this {
    return this.lathe([[0, 0], [bottom, 0], [top, height], [0, height]], sides);
  }

  /** A ring facing the viewer. */
  ring(radius: number, thickness: number, sides = 20): this {
    const around = 8;
    const point = (i: number, j: number) => {
      const [u, v] = [i / sides * Math.PI * 2, j / around * Math.PI * 2];
      const normal: Vec3 = [Math.cos(u) * Math.cos(v), Math.sin(u) * Math.cos(v), Math.sin(v)];
      return [add([Math.cos(u) * radius, Math.sin(u) * radius, 0], scale(normal, thickness)), normal] as const;
    };
    for (let i = 0; i < sides; i++) for (let j = 0; j < around; j++) {
      const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
      for (const [p, n] of [a, b, c, a, c, d]) this.vertex(p, n);
    }
    return this;
  }

  /** An eight-sided crystal. */
  crystal(radius: number, height: number, sides = 6): this {
    for (let i = 0; i < sides; i++) {
      const rim = (n: number): Vec3 => [Math.sin(n / sides * Math.PI * 2) * radius, 0, Math.cos(n / sides * Math.PI * 2) * radius];
      this.face([rim(i), rim(i + 1), [0, height * 0.55, 0]]);
      this.face([rim(i), rim(i + 1), [0, -height * 0.45, 0]]);
    }
    return this;
  }

  /** A flat outline with thickness and a raised middle. The outline must surround the origin. */
  extrude(outline: [number, number][], depth: number, inset = 0.82): this {
    for (const side of [-1, 1]) {
      const rim = outline.map(([x, y]): Vec3 => [x, y, 0]);
      const raised = outline.map(([x, y]): Vec3 => [x * inset, y * inset, side * depth / 2]);
      outline.forEach((_, i) => {
        const j = (i + 1) % outline.length;
        this.face([rim[i]!, rim[j]!, raised[j]!, raised[i]!]);
        this.face([raised[i]!, raised[j]!, [0, 0, side * depth * 0.6]]);
      });
    }
    return this;
  }

  /** A flat polygon facing away from the shape's own center. */
  private face(points: Vec3[]): void {
    const area = cross(sub(points[1]!, points[0]!), sub(points[2]!, points[0]!));
    if (Math.hypot(...area) < 1e-9) return; // A fully rounded edge leaves no flat face.
    const normal = normalize(area);
    const middle = scale(points.reduce(add), 1 / points.length);
    const outward = dot(normal, middle) < 0 ? scale(normal, -1) : normal;
    for (let i = 1; i < points.length - 1; i++) {
      for (const point of [points[0]!, points[i]!, points[i + 1]!]) this.vertex(point, outward);
    }
  }

  private vertex([x, y, z]: Vec3, [nx, ny, nz]: Vec3): void {
    const m = this.matrix;
    const turn = (i: number, a: number, b: number, c: number) => m[i]! * a + m[i + 4]! * b + m[i + 8]! * c;
    const point: Vec3 = [turn(0, x, y, z) + m[12]!, turn(1, x, y, z) + m[13]!, turn(2, x, y, z) + m[14]!];
    const tone = this.tone?.(point) ?? 1;
    const { glow, gloss, delay } = this.finish;
    this.data.push(
      ...point, turn(0, nx, ny, nz), turn(1, nx, ny, nz), turn(2, nx, ny, nz),
      this.color[0] * tone, this.color[1] * tone, this.color[2] * tone, glow, gloss, delay,
    );
  }
}
