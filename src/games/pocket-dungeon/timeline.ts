import type { Dir } from "./model";
import type { Effect, Tone } from "./rules";

/** When the enemies' part of a turn begins, in seconds after the player's action. */
export const ENEMY_START = 0.09;

/** Enemy hits land one after another. Sound and picture both use this, so they stay together. */
export const hitTime = (index: number) => 0.13 + index * 0.14;

/** How long after a lunge starts it connects. */
export const CONTACT = 0.07;

export interface Timeline {
  strikes: { by: "player" | number; dir: Dir; at: number }[];
  floats: { tile: number; text: string; tone: Tone; at: number }[];
}

/** Lays one turn's effects out in time: your action, then each enemy hit in turn. */
export function timeline(effects: Effect[]): Timeline {
  const strikes: Timeline["strikes"] = [];
  const floats: Timeline["floats"] = [];
  let hits = 0;
  let now = 0;
  for (const effect of effects) {
    if (effect.type === "strike") {
      now = effect.by === "player" ? 0 : hitTime(hits++);
      strikes.push({ by: effect.by, dir: effect.dir, at: now });
    } else if (effect.type === "float") {
      floats.push({ tile: effect.at, text: effect.text, tone: effect.tone, at: now + CONTACT });
    }
  }
  return { strikes, floats };
}
