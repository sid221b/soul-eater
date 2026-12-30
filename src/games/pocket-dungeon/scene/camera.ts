import { CELLS } from "../model";
import { add, clamp, cross, lookAt, multiply, normalize, perspective, project, scale, sub, type Mat4, type Vec3 } from "./math";
import { tileAt } from "./terrain";

const FOV = 0.44;
const TARGET: Vec3 = [0, 0, 0];
/** Points that must stay in the picture: rim, underside and torch flames. */
const EXTENT: Vec3[] = [-1, 1].flatMap(x => [-1, 1].flatMap((z): Vec3[] =>
  [[x * 5.08, 0.2, z * 5.08], [x * 4.75, -1.2, z * 4.75], [x * 4.8, 1.2, z * 4.8]]));

export interface View {
  matrix: Mat4;
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  aspect: number;
  shift: number;
}

export interface Lens {
  aspect: number;
  distance: number;
  /** Slides the picture vertically to center it. */
  shift: number;
}

export function view({ aspect, distance, shift }: Lens, yaw: number, pitch: number): View {
  const eye = add(TARGET, scale([Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], distance));
  const matrix = multiply(perspective(FOV, aspect, 2, 80), lookAt(eye, TARGET));
  for (let column = 0; column < 4; column++) matrix[column * 4 + 1]! += shift * matrix[column * 4 + 3]!;
  const forward = normalize(sub(TARGET, eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  return { matrix, eye, forward, right, up: cross(right, forward), aspect, shift };
}

/** The closest camera that keeps the whole diorama in frame while it turns by up to `turn`. */
export function fit(aspect: number, pitch: number, turn: number): Lens {
  const measure = (distance: number) => {
    let [wide, low, high] = [0, Infinity, -Infinity];
    for (const yaw of [-turn, 0, turn]) {
      const { matrix } = view({ aspect, distance, shift: 0 }, yaw, pitch);
      for (const point of EXTENT) {
        const [x, y] = project(matrix, point);
        wide = Math.max(wide, Math.abs(x));
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    return { size: Math.max(wide, (high - low) / 2), shift: -(high + low) / 2 };
  };
  let [near, far] = [12, 90];
  for (let i = 0; i < 24; i++) {
    const middle = (near + far) / 2;
    if (measure(middle).size > 0.93) near = middle;
    else far = middle;
  }
  return { aspect, distance: far, shift: measure(far).shift };
}

/**
 * The tile under a point on screen, from -1 to 1 each way, or null when it misses the board.
 * `height` says how tall each tile's contents are, so a character is clickable by its head.
 */
export function pick(camera: View, x: number, y: number, height: (pos: number) => number): number | null {
  const slope = Math.tan(FOV / 2);
  const ray = add(camera.forward, add(scale(camera.right, x * slope * camera.aspect), scale(camera.up, (y - camera.shift) * slope)));
  let best: number | null = null;
  let nearest = Infinity;
  for (let pos = 0; pos < CELLS; pos++) {
    const [cx, cz] = tileAt(pos);
    const tall = height(pos);
    // Floor and walls fill their tile. Characters are narrower, with a floor tile around them.
    for (const [half, top] of tall > 0.55 ? [[0.3, tall], [0.5, 0]] as const : [[0.5, tall]] as const) {
      let [enter, leave] = [0, Infinity];
      for (const [origin, slopeOf, low, high] of [
        [camera.eye[0], ray[0], cx - half, cx + half], [camera.eye[1], ray[1], -0.05, top], [camera.eye[2], ray[2], cz - half, cz + half],
      ] as const) {
        const [a, b] = [(low - origin) / (slopeOf || 1e-9), (high - origin) / (slopeOf || 1e-9)];
        enter = Math.max(enter, Math.min(a, b));
        leave = Math.min(leave, Math.max(a, b));
      }
      if (enter <= leave && enter < nearest) {
        nearest = enter;
        best = pos;
      }
    }
  }
  return best;
}

/** Turns `from` toward `to` the short way round. */
export function turnToward(from: number, to: number, amount: number): number {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + gap * clamp(amount);
}
