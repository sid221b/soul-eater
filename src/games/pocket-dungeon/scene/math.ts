/** The little vector and matrix math the scene needs. Matrices are column-major, as WebGL expects. */

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array<ArrayBuffer>;

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, n: number): Vec3 => [a[0] * n, a[1] * n, a[2] * n];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const normalize = (a: Vec3): Vec3 => scale(a, 1 / (Math.hypot(...a) || 1));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));

export function identity(): Mat4 {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row]! * b[column * 4 + k]!;
      out[column * 4 + row] = sum;
    }
  }
  return out;
}

/** Scale, then roll (z), pitch (x) and yaw (y), then move. */
export function compose(position: Vec3, rotation: Vec3, size: Vec3): Mat4 {
  const [sx, sy, sz] = rotation.map(Math.sin) as Vec3;
  const [cx, cy, cz] = rotation.map(Math.cos) as Vec3;
  const [w, h, d] = size;
  return new Float32Array([
    (cy * cz + sy * sx * sz) * w, cx * sz * w, (-sy * cz + cy * sx * sz) * w, 0,
    (-cy * sz + sy * sx * cz) * h, cx * cz * h, (sy * sz + cy * sx * cz) * h, 0,
    sy * cx * d, -sx * d, cy * cx * d, 0,
    ...position, 1,
  ]);
}

export function perspective(fov: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fov / 2);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = 2 * far * near / (near - far);
  return out;
}

export function orthographic(size: number, near: number, far: number): Mat4 {
  const out = identity();
  out[0] = out[5] = 1 / size;
  out[10] = 2 / (near - far);
  out[14] = (far + near) / (near - far);
  return out;
}

export function lookAt(eye: Vec3, target: Vec3): Mat4 {
  const back = normalize(sub(eye, target));
  const right = normalize(cross([0, 1, 0], back));
  const up = cross(back, right);
  return new Float32Array([
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
  ]);
}

/** Transforms a point and divides by w, which gives screen space for a camera matrix. */
export function project(m: Mat4, [x, y, z]: Vec3): Vec3 {
  const row = (i: number) => m[i]! * x + m[i + 4]! * y + m[i + 8]! * z + m[i + 12]!;
  const w = row(3);
  return [row(0) / w, row(1) / w, row(2) / w];
}
