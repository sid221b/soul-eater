import { describe, expect, it } from "vitest";
import {
  SAVE_KEY,
  SaveStore,
  defaultSave,
  parseSave,
  recordRun,
  type RunResult,
  type StorageLike,
} from "@/games/neon-dodge/core/save";

const run = (overrides: Partial<RunResult> = {}): RunResult => ({
  mode: "classic",
  outcome: "lost",
  score: 120,
  time: 45.5,
  orbs: 6,
  victoryBonus: 0,
  ...overrides,
});

function memoryStorage(initial?: string): StorageLike & { values: Map<string, string> } {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set(SAVE_KEY, initial);
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

describe("parseSave", () => {
  it("round-trips a valid save", () => {
    const save = recordRun(defaultSave(), run({ outcome: "won", time: 180 })).save;
    expect(parseSave(JSON.stringify(save))).toEqual({ data: save, corrupt: false });
  });

  it("starts fresh from missing or unreadable data", () => {
    expect(parseSave(null)).toEqual({ data: defaultSave(), corrupt: false });
    for (const raw of ["", "{oops", "null", "[]", "42", '"text"']) {
      expect(parseSave(raw)).toEqual({ data: defaultSave(), corrupt: true });
    }
  });

  it("replaces invalid fields and keeps valid ones", () => {
    const { data } = parseSave(
      JSON.stringify({
        version: 0,
        records: { classic: { bestScore: 900, longestSurvival: "long" }, endless: null },
        totalRuns: -4,
        wins: 2,
        settings: { sound: "yes", volume: 9, motion: "reduced" },
        extra: true,
      }),
    );
    expect(data.version).toBe(1);
    expect(data.records.classic).toEqual({ bestScore: 900, longestSurvival: 0 });
    expect(data.records.endless).toEqual({ bestScore: 0, longestSurvival: 0 });
    expect(data.totalRuns).toBe(0);
    expect(data.endlessUnlocked).toBe(true);
    expect(data.settings).toEqual({ sound: true, volume: 0.6, motion: "reduced" });
    expect(data).not.toHaveProperty("extra");
  });
});

describe("recordRun", () => {
  it("unlocks endless on the first win only", () => {
    const lost = recordRun(defaultSave(), run());
    expect(lost.unlockedEndless).toBe(false);
    expect(lost.save.endlessUnlocked).toBe(false);
    const won = recordRun(lost.save, run({ outcome: "won", time: 180 }));
    expect(won.unlockedEndless).toBe(true);
    expect(recordRun(won.save, run({ outcome: "won", time: 180 })).unlockedEndless).toBe(false);
  });

  it("keeps the best of each record per mode and counts every run", () => {
    let save = recordRun(defaultSave(), run({ score: 300, time: 40 })).save;
    const second = recordRun(save, run({ score: 100, time: 60 }));
    save = second.save;
    expect(second.newBestScore).toBe(false);
    expect(second.newLongestSurvival).toBe(true);
    expect(save.records.classic).toEqual({ bestScore: 300, longestSurvival: 60 });
    expect(save.records.endless.bestScore).toBe(0);
    expect(save.totalRuns).toBe(2);
  });
});

describe("SaveStore", () => {
  it("persists updates and reads them back", () => {
    const storage = memoryStorage();
    new SaveStore(() => storage).update((data) => recordRun(data, run()).save);
    expect(new SaveStore(() => storage).getSnapshot().data.records.classic.bestScore).toBe(120);
  });

  it("stays usable in memory when storage throws", () => {
    const blocked = new SaveStore(() => {
      throw new Error("SecurityError");
    });
    expect(blocked.getSnapshot().issue).toBe("unavailable");
    blocked.update((data) => recordRun(data, run()).save);
    expect(blocked.getSnapshot().data.totalRuns).toBe(1);

    const full = new SaveStore(() => ({
      ...memoryStorage(),
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    }));
    expect(full.getSnapshot().issue).toBe(null);
    full.update((data) => ({ ...data, totalRuns: 5 }));
    expect(full.getSnapshot()).toMatchObject({ issue: "unavailable", data: { totalRuns: 5 } });
  });

  it("reports a corrupt save, then clears the notice after the next write", () => {
    const store = new SaveStore(() => memoryStorage("{broken"));
    expect(store.getSnapshot().issue).toBe("corrupt");
    store.update((data) => data);
    expect(store.getSnapshot().issue).toBe(null);
  });

  it("resets progress but keeps settings", () => {
    const store = new SaveStore(() => memoryStorage());
    store.update((data) => ({
      ...recordRun(data, run({ outcome: "won" })).save,
      settings: { sound: false, volume: 0.2, motion: "full" },
    }));
    store.reset();
    expect(store.getSnapshot().data).toEqual({
      ...defaultSave(),
      settings: { sound: false, volume: 0.2, motion: "full" },
    });
  });
});
