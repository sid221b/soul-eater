export const SAVE_VERSION = 1;
export const SAVE_KEY = `neon-dodge:save:v${SAVE_VERSION}`;

export type MotionPreference = "system" | "reduced" | "full";
export type RankedMode = "classic" | "endless";

export interface Settings {
  sound: boolean;
  /** 0 to 1. */
  volume: number;
  motion: MotionPreference;
}

export interface ModeRecord {
  bestScore: number;
  /** Seconds. */
  longestSurvival: number;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  records: Record<RankedMode, ModeRecord>;
  totalRuns: number;
  wins: number;
  endlessUnlocked: boolean;
  tutorialDone: boolean;
  settings: Settings;
}

export interface RunResult {
  mode: RankedMode;
  outcome: "won" | "lost" | "quit";
  score: number;
  /** Seconds. */
  time: number;
  orbs: number;
  victoryBonus: number;
}

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    records: {
      classic: { bestScore: 0, longestSurvival: 0 },
      endless: { bestScore: 0, longestSurvival: 0 },
    },
    totalRuns: 0,
    wins: 0,
    endlessUnlocked: false,
    tutorialDone: false,
    settings: { sound: true, volume: 0.6, motion: "system" },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function amount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.min(value, Number.MAX_SAFE_INTEGER)
    : 0;
}

function parseRecord(value: unknown): ModeRecord {
  const source = isObject(value) ? value : {};
  return {
    bestScore: Math.floor(amount(source.bestScore)),
    longestSurvival: amount(source.longestSurvival),
  };
}

/**
 * Reads a stored save field by field. Missing or invalid fields fall back to defaults, so a
 * partial or older save keeps whatever is still usable.
 */
export function parseSave(raw: string | null): { data: SaveData; corrupt: boolean } {
  const defaults = defaultSave();
  if (raw === null) return { data: defaults, corrupt: false };
  let source: unknown;
  try {
    source = JSON.parse(raw);
  } catch {
    return { data: defaults, corrupt: true };
  }
  if (!isObject(source)) return { data: defaults, corrupt: true };

  const records = isObject(source.records) ? source.records : {};
  const settings = isObject(source.settings) ? source.settings : {};
  const wins = Math.floor(amount(source.wins));
  const { sound, volume, motion } = settings;
  return {
    corrupt: false,
    data: {
      version: SAVE_VERSION,
      records: { classic: parseRecord(records.classic), endless: parseRecord(records.endless) },
      totalRuns: Math.floor(amount(source.totalRuns)),
      wins,
      endlessUnlocked: source.endlessUnlocked === true || wins > 0,
      tutorialDone: source.tutorialDone === true,
      settings: {
        sound: typeof sound === "boolean" ? sound : defaults.settings.sound,
        volume:
          typeof volume === "number" && volume >= 0 && volume <= 1
            ? volume
            : defaults.settings.volume,
        motion:
          motion === "system" || motion === "reduced" || motion === "full"
            ? motion
            : defaults.settings.motion,
      },
    },
  };
}

export interface RecordedRun {
  save: SaveData;
  newBestScore: boolean;
  newLongestSurvival: boolean;
  unlockedEndless: boolean;
}

/** Folds a finished run into the save and reports what changed. */
export function recordRun(save: SaveData, run: RunResult): RecordedRun {
  const previous = save.records[run.mode];
  const won = run.outcome === "won";
  const newBestScore = run.score > previous.bestScore;
  const newLongestSurvival = run.time > previous.longestSurvival;
  return {
    newBestScore,
    newLongestSurvival,
    unlockedEndless: won && !save.endlessUnlocked,
    save: {
      ...save,
      totalRuns: save.totalRuns + 1,
      wins: save.wins + (won ? 1 : 0),
      endlessUnlocked: save.endlessUnlocked || won,
      records: {
        ...save.records,
        [run.mode]: {
          bestScore: Math.max(previous.bestScore, run.score),
          longestSurvival: Math.max(previous.longestSurvival, run.time),
        },
      },
    },
  };
}

export type SaveIssue = "unavailable" | "corrupt" | null;

export interface SaveSnapshot {
  data: SaveData;
  issue: SaveIssue;
}

/** Owns the save in memory and mirrors it to storage. Storage errors never reach the game. */
export class SaveStore {
  private snapshot: SaveSnapshot;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly getStorage: () => StorageLike) {
    this.snapshot = this.read();
  }

  getSnapshot = (): SaveSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  update(change: (data: SaveData) => SaveData): void {
    this.write(change(this.snapshot.data));
  }

  /** Erases progress. Settings are kept, since they are preferences and not progress. */
  reset(): void {
    this.write({ ...defaultSave(), settings: this.snapshot.data.settings });
  }

  /** Picks up changes made by another tab. */
  reload(): void {
    this.publish(this.read());
  }

  private read(): SaveSnapshot {
    try {
      const { data, corrupt } = parseSave(this.getStorage().getItem(SAVE_KEY));
      return { data, issue: corrupt ? "corrupt" : null };
    } catch {
      return { data: this.snapshot?.data ?? defaultSave(), issue: "unavailable" };
    }
  }

  private write(data: SaveData): void {
    let issue: SaveIssue = null;
    try {
      this.getStorage().setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      issue = "unavailable";
    }
    this.publish({ data, issue });
  }

  private publish(snapshot: SaveSnapshot): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener();
  }
}
