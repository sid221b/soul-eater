import { MAX_LEVEL, SIZE, TRACKS, objective, type Game, type Garden } from "./game";

export const SAVE_KEY = "merge-garden:v1";

function natural(n: number) {
  return Number.isSafeInteger(n) && n >= 0;
}

function valid(g: Garden) {
  return g && natural(g.rng) && g.rng < 2 ** 32 &&
    natural(g.score) && natural(g.best) && g.best >= g.score &&
    natural(g.discovered) && g.discovered >= 3 && g.discovered <= MAX_LEVEL &&
    Array.isArray(g.board) && g.board.length === SIZE * SIZE &&
    g.board.some(Boolean) && g.board.every(n => natural(n) && n <= g.discovered) &&
    TRACKS.every(track => {
      const goal = g.goals?.[track];
      return goal && natural(goal.tier) && natural(goal.progress) &&
        goal.progress < objective(track, goal.tier).target;
    });
}

export function restore(raw: string | null): Game | null {
  if (!raw) return null;
  try {
    const data: Game = JSON.parse(raw);
    if (valid(data.current) && (data.undo === null || valid(data.undo)) &&
        typeof data.settings?.motion === "boolean" && typeof data.settings.numbers === "boolean") {
      // Earlier v1 saves predate the sound toggle.
      if (typeof data.settings.sound !== "boolean") data.settings.sound = true;
      return data;
    }
  } catch {
    // A corrupted save should never prevent starting a new garden.
  }
  return null;
}
