/** Formats seconds as m:ss. */
export function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function formatScore(score: number): string {
  return score.toLocaleString("en-US");
}
