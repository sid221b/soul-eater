/**
 * Laser Lab save data persisted to `localStorage`.
 *
 * The record tracks the furthest unlocked level, each level's best result,
 * the global settings, and for every in-progress puzzle the mirror
 * configuration and move count so players can resume mid-solve.
 *
 * Saves are parsed field-by-field. Any corrupt field falls back to a safe
 * default without discarding the rest of the record, which matches how the
 * other games in this repo handle persistence.
 */
import { LEVELS } from "./levels";
import type { Orientation } from "./types";

export const SAVE_KEY = "laser-lab:save:v1";

export interface LevelBest {
  moves: number;
  stars: 1 | 2 | 3;
}

export interface LevelProgress {
  /** Orientations for every mirror in the level, including fixed ones. */
  orientations: Orientation[];
  /** Number of rotations the player has recorded since the last reset. */
  moveCount: number;
}

export interface Settings {
  sound: boolean;
  reducedMotion: boolean;
}

export interface Save {
  version: 1;
  /** Highest level number (1-indexed) the player can enter. */
  unlocked: number;
  /** Best result per level or `null`, parallel to `LEVELS`. */
  bests: (LevelBest | null)[];
  /** In-progress state per level or `null`, parallel to `LEVELS`. */
  progress: (LevelProgress | null)[];
  settings: Settings;
}

export type SaveIssue = "corrupt" | "unavailable" | null;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Fresh, empty save record. */
export function defaultSave(): Save {
  return {
    version: 1,
    unlocked: 1,
    bests: LEVELS.map(() => null),
    progress: LEVELS.map(() => null),
    settings: { sound: true, reducedMotion: false },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBest(value: unknown): LevelBest | null {
  if (!isObject(value)) return null;
  const moves = value["moves"];
  const stars = value["stars"];
  if (typeof moves !== "number" || !Number.isFinite(moves) || moves < 0) return null;
  if (stars !== 1 && stars !== 2 && stars !== 3) return null;
  return { moves: Math.floor(moves), stars };
}

function parseProgress(value: unknown, mirrorCount: number): LevelProgress | null {
  if (!isObject(value)) return null;
  const list = value["orientations"];
  const moveCount = value["moveCount"];
  if (!Array.isArray(list) || list.length !== mirrorCount) return null;
  if (typeof moveCount !== "number" || !Number.isFinite(moveCount) || moveCount < 0) return null;
  const orientations: Orientation[] = [];
  for (const entry of list) {
    if (entry !== "slash" && entry !== "backslash") return null;
    orientations.push(entry);
  }
  return { orientations, moveCount: Math.floor(moveCount) };
}

function parseSettings(value: unknown): Settings {
  const defaults = defaultSave().settings;
  if (!isObject(value)) return defaults;
  return {
    sound: typeof value["sound"] === "boolean" ? value["sound"] : defaults.sound,
    reducedMotion:
      typeof value["reducedMotion"] === "boolean" ? value["reducedMotion"] : defaults.reducedMotion,
  };
}

export interface ParseResult {
  data: Save;
  corrupt: boolean;
}

/**
 * Parses a raw save string. Returns `defaultSave()` on missing or unreadable
 * data. Invalid fields are replaced individually; valid fields are kept.
 */
export function parseSave(raw: string | null): ParseResult {
  if (raw == null) return { data: defaultSave(), corrupt: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { data: defaultSave(), corrupt: true };
  }
  if (!isObject(parsed)) return { data: defaultSave(), corrupt: true };

  const data = defaultSave();
  const unlocked = parsed["unlocked"];
  if (typeof unlocked === "number" && Number.isFinite(unlocked)) {
    data.unlocked = Math.min(LEVELS.length, Math.max(1, Math.floor(unlocked)));
  }
  const rawBests = parsed["bests"];
  if (Array.isArray(rawBests)) {
    data.bests = LEVELS.map((_, i) => parseBest(rawBests[i]));
  }
  const rawProgress = parsed["progress"];
  if (Array.isArray(rawProgress)) {
    data.progress = LEVELS.map((level, i) => parseProgress(rawProgress[i], level.mirrors.length));
  }
  data.settings = parseSettings(parsed["settings"]);
  return { data, corrupt: false };
}

/** Records a solved run and returns the updated save. */
export function recordSolve(
  save: Save,
  levelIndex: number,
  moves: number,
  stars: 1 | 2 | 3,
): Save {
  const next: Save = {
    ...save,
    bests: save.bests.slice(),
    progress: save.progress.slice(),
  };
  const previous = save.bests[levelIndex];
  const better =
    !previous || stars > previous.stars || (stars === previous.stars && moves < previous.moves);
  next.bests[levelIndex] = better
    ? { moves, stars }
    : previous ?? null;
  next.progress[levelIndex] = null;
  const nextLevel = levelIndex + 2;
  if (nextLevel > save.unlocked && levelIndex + 1 < LEVELS.length) {
    next.unlocked = Math.min(LEVELS.length, nextLevel);
  }
  return next;
}

/** Stores (or clears) the in-progress orientations for a level. */
export function recordProgress(
  save: Save,
  levelIndex: number,
  progress: LevelProgress | null,
): Save {
  const list = save.progress.slice();
  list[levelIndex] = progress;
  return { ...save, progress: list };
}

/**
 * Persistent view over a storage provider. Keeps the last snapshot in memory
 * so reading is cheap, and continues to work when storage is unavailable or
 * corrupt — mirroring Neon Dodge's `SaveStore` for consistency.
 */
export class SaveStore {
  private storage: StorageLike | null = null;
  private snapshot: { data: Save; issue: SaveIssue };

  constructor(resolve: () => StorageLike) {
    try {
      this.storage = resolve();
    } catch {
      this.storage = null;
    }
    if (!this.storage) {
      this.snapshot = { data: defaultSave(), issue: "unavailable" };
      return;
    }
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(SAVE_KEY);
    } catch {
      this.storage = null;
      this.snapshot = { data: defaultSave(), issue: "unavailable" };
      return;
    }
    const { data, corrupt } = parseSave(raw);
    this.snapshot = { data, issue: corrupt ? "corrupt" : null };
  }

  getSnapshot(): { data: Save; issue: SaveIssue } {
    return this.snapshot;
  }

  update(mutator: (data: Save) => Save): void {
    const next = mutator(this.snapshot.data);
    this.snapshot = { data: next, issue: this.snapshot.issue };
    if (!this.storage) {
      this.snapshot = { ...this.snapshot, issue: "unavailable" };
      return;
    }
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(next));
      this.snapshot = { data: next, issue: null };
    } catch {
      this.storage = null;
      this.snapshot = { data: next, issue: "unavailable" };
    }
  }

  reset(): void {
    const settings = this.snapshot.data.settings;
    this.update(() => ({ ...defaultSave(), settings }));
  }
}
