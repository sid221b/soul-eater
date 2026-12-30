import { abyss, floor, spawnX, type Course, type Point } from "./courses";

export const physics = {
  revision: 1, hz: 120, speed: 134, acceleration: 1550, gravity: 660, impulse: 234,
  halfWidth: 5, height: 15, spikeHeight: 9, spikeWidth: 6, grace: 11, buffer: 14,
  abyss, floor, spawnX,
};
const { hz, halfWidth, height, spikeHeight, spikeWidth } = physics;
export const launchRules = { springImpulse: 340, springHalfWidth: 10, ringRadius: 20 };
export const moonRules = { runway: 44, gravity: 0.56 };

export type Pose = {
  x: number; y: number; facing: number; frame: number;
};

export function spawn() {
  return {
    x: spawnX, y: floor, facing: 1, frame: 0, vx: 0, vy: 0,
    grounded: true, grace: physics.grace, buffer: 0, usedRing: false, moon: false,
  };
}
export type Player = ReturnType<typeof spawn>;

export function touchesStar(p: Player, star: Point) {
  return Math.abs(star.x - p.x) <= halfWidth + 5 && p.y >= star.y - 5 && p.y - height <= star.y + 5;
}

function takeOff(p: Player, course: Course, impulse = physics.impulse) {
  p.moon = !!p.grace && !!course.infinite?.moons.some(ledge =>
    p.x >= ledge.end - moonRules.runway && p.x <= ledge.end + 20 && Math.abs(p.y - ledge.y) < 6);
  p.vy = -impulse;
  p.grounded = false;
  p.grace = p.buffer = 0;
}

// Coordinates are the center of the feet. Resolve solid cliff sides before tops.
export function step(p: Player, course: Course, axis: number, jump: boolean, tick: number) {
  p.buffer = jump ? physics.buffer : Math.max(0, p.buffer - 1);
  if (p.buffer && p.grace) takeOff(p, course);

  const dv = physics.acceleration / hz;
  p.vx += Math.max(-dv, Math.min(dv, axis * physics.speed - p.vx));
  if (axis) p.facing = axis;
  const oldX = p.x;
  p.x = Math.max(halfWidth, p.x + p.vx / hz);
  for (const ledge of course.platforms) {
    if (p.y <= ledge.y) continue;
    if (oldX + halfWidth <= ledge.x && p.x + halfWidth > ledge.x) {
      p.x = ledge.x - halfWidth;
      p.vx = 0;
    } else if (oldX - halfWidth >= ledge.end && p.x - halfWidth < ledge.end) {
      p.x = ledge.end + halfWidth;
      p.vx = 0;
    }
  }

  const oldY = p.y;
  p.vy += physics.gravity * (p.moon ? moonRules.gravity : 1) / hz;
  p.y += p.vy / hz;
  p.grounded = false;
  for (const ledge of course.platforms) {
    if (p.x + halfWidth <= ledge.x || p.x - halfWidth >= ledge.end) continue;
    if (oldY <= ledge.y && p.y >= ledge.y) {
      p.y = ledge.y;
      p.vy = 0;
      p.grounded = true;
      p.moon = false;
      break;
    }
  }
  p.grace = p.grounded ? physics.grace : Math.max(0, p.grace - 1);
  if (p.grounded) p.usedRing = false;

  if (p.y > abyss) return "fell";
  for (const strip of course.spikes) {
    if (p.y < strip.y - spikeHeight || p.y - height > strip.y) continue;
    const inset = Math.max(0, strip.y - p.y) * spikeWidth / (2 * spikeHeight);
    if (p.x + halfWidth >= strip.x + inset && p.x - halfWidth <= strip.x + strip.width - inset) {
      return "hit";
    }
  }
  let launched: "spring" | "ring" | undefined;
  for (const device of course.launchers) {
    if (device.kind === "spring" && p.grounded && p.y === device.y &&
        Math.abs(p.x - device.x) <= launchRules.springHalfWidth) {
      takeOff(p, course, launchRules.springImpulse);
      launched = "spring";
    } else if (device.kind === "ring" && !p.grounded && !p.usedRing && p.buffer &&
        Math.hypot(p.x - device.x, p.y - height / 2 - device.y) <= launchRules.ringRadius) {
      p.usedRing = true;
      takeOff(p, course);
      launched = "ring";
    }
  }
  if (p.grounded && p.buffer) takeOff(p, course);
  p.frame = !p.grounded ? (p.vy < 0 ? 3 : 4)
    : Math.abs(p.vx) < 1 ? 0 : 1 + (Math.floor(tick / 11) % 2);
  return p.x >= course.finish ? "finished" : launched ?? "running";
}
