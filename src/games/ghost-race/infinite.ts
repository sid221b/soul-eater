import { course, courses, type Course, type Ledge } from "./courses";
import { physics, spawn, step, touchesStar } from "./physics";

const regions = ["Dusk", "Twilight", "Glacier", "Cinder", "Astral", "Jade", "Nimbus", "Neon", "Solar", "Orbit"];
const trails = ["Run", "Heights", "Spire", "Pass", "Leap", "Drift", "Rush", "Falls"];
const weather = ["snow", "rain", "embers", "meteors"] as const;

// Seed by the displayed level, not the order in which levels were visited.
function dice(level: number, attempt: number) {
  let state = 2166136261;
  for (const letter of `${level}:${attempt}`) {
    state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  }
  return (low: number, high: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return low + Math.floor(state / 4294967296 * (high - low + 1));
  };
}

function candidate(level: number, attempt: number, safe = false): Course {
  const roll = dice(level, attempt);
  const trial = level % 5 === 0;
  const tier = Math.min(6, 1 + Math.floor((level - courses.length - 1) / 5));
  const theme = roll(0, regions.length - 1);
  const count = 13 + tier + (trial ? 2 : 0);
  const ledges: Ledge[] = [[0, roll(160, 204), 0]];
  const moons: number[] = [];
  let elevation = 0;
  for (let i = 1; i <= count; i++) {
    const moon = trial && i % 5 === 4;
    const change = safe ? 0 : roll(-20, 11 + tier);
    const next = Math.max(0, Math.min(40, elevation + change));
    const rise = next - elevation;
    elevation = next;
    const choice = safe ? 99 : roll(0, 99);
    let gap: Ledge[0];
    if (moon) {
      moons.push(i - 1);
      gap = 116;
    } else if (i === 2 || (i !== 7 && choice < 9 + tier)) {
      gap = "spring";
    } else if (i === 7 || choice < 18 + tier * 3) {
      gap = "ring";
    } else {
      gap = safe ? 44 : roll(36 + tier * 2, 50 + tier * 2 - Math.ceil(Math.max(0, rise) / 2));
    }
    if (i === count) ledges.push([gap, 212, elevation]);
    else if (moon) ledges.push([gap, roll(138, 162), elevation]);
    else if (i === 5 || (!safe && roll(1, 100) <= 10 + tier * 3)) {
      ledges.push([gap, 196, elevation, 86, 18 + 6 * roll(0, Math.min(3, tier))]);
    } else {
      ledges.push([gap, safe ? 128 : roll(114 - tier * 4, 144 - tier * 3), elevation]);
    }
  }
  const name = trial ? "Lunar Trial" : `${regions[theme]} ${trails[roll(0, trails.length - 1)]}`;
  const layout = course(`infinite-${level}`, name, [2, 7], ledges);
  layout.infinite = {
    tier, theme, weather: weather[roll(0, weather.length - 1)]!,
    moons: moons.map(i => layout.platforms[i]!),
  };
  return layout;
}

// Prove one continuous, full-speed, three-star route using only normal jump inputs.
export function canClear(layout: Course) {
  const jumps = [
    ...layout.platforms.slice(0, -1)
      .filter(p => !layout.launchers.some(l => l.kind === "spring" && l.x >= p.x && l.x < p.end))
      .map(p => p.end - 17),
    ...layout.launchers.filter(l => l.kind === "ring").map(l => l.x),
    ...layout.spikes.map(s => s.x - 32),
    layout.finish - 59,
  ].sort((a, b) => a - b);
  const player = spawn();
  let next = 0, stars = 0;
  for (let tick = 1; tick <= physics.hz * 40; tick++) {
    const jump = player.x >= (jumps[next] ?? Infinity);
    if (jump) next++;
    const result = step(player, layout, 1, jump, tick);
    if (result === "hit" || result === "fell") return false;
    const star = layout.stars[stars];
    if (star && touchesStar(player, star)) stars++;
    if (result === "finished") return stars === 3 && tick >= physics.hz * 15;
  }
  return false;
}

export function generateLevel(level: number): Course {
  if (!Number.isSafeInteger(level) || level <= courses.length) throw new RangeError("Invalid Infinite level");
  for (let attempt = 0; attempt < 8; attempt++) {
    const layout = candidate(level, attempt, attempt === 7);
    if (canClear(layout)) return layout;
  }
  // A future physics change may invalidate the generator. Never serve an untested track.
  throw new Error(`No playable route for Infinite level ${level}`);
}
