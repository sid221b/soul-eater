/** Canvas colors. Each hazard also has its own silhouette, so color is never the only cue. */
export const COLORS = {
  backdrop: "#060b1a",
  arena: "#0b1532",
  grid: "rgba(133, 164, 230, 0.075)",
  gridMajor: "rgba(133, 164, 230, 0.14)",
  wall: "#3d5a99",
  player: "#3df0ff",
  shield: "#c9f7ff",
  orb: "#7dffb2",
  damage: "#ff5470",
  chaser: "#ff5470",
  charger: "#ffb52e",
  drifter: "#b79bff",
  text: "#eaf2ff",
} as const;

export const CANVAS_FONT = '"DIN Alternate", Bahnschrift, "Roboto Condensed", system-ui, sans-serif';
