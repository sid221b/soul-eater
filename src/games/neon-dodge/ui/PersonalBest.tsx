"use client";

import { formatScore, formatTime } from "./format";
import { useSave } from "./useSave";

/** Shows the saved record on the landing page, or nothing before the first run. */
export function PersonalBest() {
  const { data } = useSave();
  if (data.totalRuns === 0) return null;
  const { bestScore, longestSurvival } = data.records.classic;
  return (
    <p>
      Your best: {formatScore(bestScore)} points, {formatTime(longestSurvival)} survived.
    </p>
  );
}
