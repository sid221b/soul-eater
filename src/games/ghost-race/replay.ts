import { abyss, courses, floor, spawnX, type Course } from "./courses";
import { generateLevel } from "./infinite";
import { launchRules, moonRules, physics, type Pose } from "./physics";
import { canEquip } from "./outfits";

export const sampleTicks = 4;
export const maxTicks = 120 * physics.hz;
const maxSaveLength = 1_200_000;
export const historySize = 5;
const key = "ghost-race:v1";
type Sample = [number, number, number, number];
export type RecordTime = { ticks: number; ghost: Sample[] | null };
type InfiniteRecord = RecordTime & { index: number; stars: number; version: string };
export type Save = {
  showGhost: boolean;
  sound: boolean;
  unlocked: number;
  outfit: number;
  stars: number[];
  bests: (RecordTime | null)[];
  recent: InfiniteRecord[];
};

export function defaults(): Save {
  return { showGhost: true, sound: true, unlocked: 1, outfit: 0, stars: courses.map(() => 0), bests: courses.map(() => null), recent: [] };
}

export function sample(p: Pose): Sample {
  return [Math.round(p.x * 10), Math.round(p.y * 10), p.facing, p.frame];
}

export function ghostAt(best: RecordTime | null, tick: number): Pose | null {
  if (!best?.ghost || tick < 0 || tick > best.ticks) return null;
  const i = Math.floor(tick / sampleTicks);
  const a = best.ghost[i]!;
  const b = best.ghost[i + 1] ?? a;
  // The finish sample can be less than a full interval after its predecessor.
  const span = Math.min(sampleTicks, best.ticks - i * sampleTicks);
  const t = span ? (tick - i * sampleTicks) / span : 0;
  const pose = t < 0.5 ? a : b;
  return {
    x: (a[0] + (b[0] - a[0]) * t) / 10,
    y: (a[1] + (b[1] - a[1]) * t) / 10,
    facing: pose[2], frame: pose[3],
  };
}

export function bestAt(save: Save, index: number): RecordTime | null {
  return save.bests[index] ?? save.recent.find(r => r.index === index) ?? null;
}

export function canPlay(save: Save, index: number) {
  return Number.isSafeInteger(index) && index >= 0 && index < save.unlocked &&
    (index < courses.length || index === save.unlocked - 1 || save.recent.some(r => r.index === index));
}

export function complete(save: Save, index: number, layout: Course, ticks: number, samples: Sample[], collected: number): Save {
  const previous = bestAt(save, index);
  const best = previous && previous.ticks <= ticks ? previous : { ticks, ghost: ticks <= maxTicks ? samples : null };
  if (layout.infinite) {
    const recent = save.recent.filter(r => r.index !== index);
    const stars = Math.max(collected, save.recent.find(r => r.index === index)?.stars ?? 0);
    recent.push({ ...best, stars, index, version: version(layout) });
    recent.sort((a, b) => b.index - a.index);
    return { ...save, recent: recent.slice(0, historySize), unlocked: Math.max(save.unlocked, index + 2) };
  }
  const bests = save.bests.slice();
  const stars = save.stars.slice();
  stars[index] = Math.max(stars[index]!, collected);
  bests[index] = best;
  const next = bests.every(Boolean) ? courses.length + 1 : Math.min(index + 2, courses.length);
  return { ...save, stars, bests, unlocked: Math.max(save.unlocked, next) };
}

// Compare the exact serialized rules and geometry, not just a course name.
function version(course: Course) {
  // Keep old versions stable when adding pickups that don't affect movement.
  const extras: unknown[] = course.launchers.length ? [launchRules, course.launchers] : [];
  if (course.infinite) extras.push(moonRules, course.infinite.moons);
  return JSON.stringify([physics, sampleTicks, course.platforms, course.spikes, course.finish, ...extras]);
}

function validGhost(data: unknown, ticks: number, course: Course): data is Sample[] {
  if (ticks > maxTicks || !Array.isArray(data) || data.length !== Math.ceil(ticks / sampleTicks) + 1) return false;
  for (const point of data) {
    if (!Array.isArray(point) || point.length !== 4 || !point.every(Number.isInteger)) return false;
    const [x, y, facing, frame] = point;
    if (x < 0 || x > (course.finish + 2) * 10 || y < 0 || y > abyss * 10 ||
        Math.abs(facing) !== 1 || frame < 0 || frame > 4) return false;
  }
  return data[0][0] === spawnX * 10 && data[0][1] === floor * 10 &&
    data[data.length - 1][0] >= course.finish * 10;
}

export function decode(raw: string | null): Save {
  const save = defaults();
  if (!raw || raw.length > maxSaveLength) return save;
  try {
    const data = JSON.parse(raw);
    if (typeof data?.showGhost === "boolean") save.showGhost = data.showGhost;
    if (typeof data?.sound === "boolean") save.sound = data.sound;
    if (Number.isSafeInteger(data?.unlocked) && data.unlocked >= 1) {
      save.unlocked = Math.min(data.unlocked, courses.length);
    }
    save.bests = courses.map((course, index) => {
      const record = data?.records?.[course.id];
      if (!Number.isSafeInteger(record?.ticks) || record.ticks <= 0) return null;
      const stars = data.stars?.[index];
      if (Number.isInteger(stars) && stars >= 0 && stars <= course.stars.length) save.stars[index] = stars;
      const compatible = record.version === version(course) && validGhost(record.ghost, record.ticks, course);
      return { ticks: record.ticks, ghost: compatible ? record.ghost : null };
    });
    // Older campaigns capped unlocks at the previous final course.
    while (save.unlocked < courses.length && save.bests[save.unlocked - 1]) save.unlocked++;
    if (save.bests.every(Boolean)) {
      save.unlocked = Number.isSafeInteger(data.unlocked) ? Math.max(courses.length + 1, data.unlocked) : courses.length + 1;
      if (Array.isArray(data.recent)) {
        for (const record of data.recent.slice(0, historySize)) {
          const index = record?.index;
          if (!Number.isSafeInteger(index) || index < Math.max(courses.length, save.unlocked - historySize - 1) ||
              index >= save.unlocked - 1 || save.recent.some(r => r.index === index) ||
              !Number.isSafeInteger(record.ticks) || record.ticks <= 0) continue;
          const layout = generateLevel(index + 1);
          const current = version(layout);
          const ghost = record.version === current && validGhost(record.ghost, record.ticks, layout) ? record.ghost : null;
          const stars = Number.isInteger(record.stars) && record.stars >= 0 && record.stars <= 3 ? record.stars : 0;
          save.recent.push({ index, stars, ghost, ticks: record.ticks, version: current });
        }
      }
    }
    if (canEquip(data.outfit, save.stars, save.unlocked)) save.outfit = data.outfit;
  } catch {
    return defaults();
  }
  return save;
}

export function encode(save: Save, includeGhosts = true) {
  const { bests, recent, ...settings } = save;
  const records = Object.fromEntries(courses.map((course, i) => {
    const best = bests[i];
    return [course.id, best && {
      ticks: best.ticks, version: version(course), ghost: includeGhosts ? best.ghost : null,
    }];
  }));
  return JSON.stringify({ ...settings, records, recent: includeGhosts ? recent : recent.map(r => ({ ...r, ghost: null })) });
}

export function load() {
  try {
    return { save: decode(localStorage.getItem(key)), notice: "" };
  } catch {
    return { save: defaults(), notice: "Storage unavailable. Progress is session-only." };
  }
}

export function persist(save: Save): string {
  try {
    const raw = encode(save);
    if (raw.length <= maxSaveLength) {
      localStorage.setItem(key, raw);
      return "";
    }
  } catch { /* Try a smaller save when space is limited. */ }
  if (save.recent.some(record => record.ghost)) {
    try {
      const recent = save.recent.map(record => ({ ...record, ghost: null }));
      const raw = encode({ ...save, recent });
      if (raw.length <= maxSaveLength) {
        localStorage.setItem(key, raw);
        return "Storage low. Infinite ghosts are session-only.";
      }
    } catch { /* Fall through to a records-only save. */ }
  }
  try {
    localStorage.setItem(key, encode(save, false));
    return "Storage low. Only times, unlocks and settings were saved.";
  } catch {
    return "Couldn’t save progress. Changes are session-only.";
  }
}
