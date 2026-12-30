/** Canvas colors. Each hazard also has its own silhouette, so color is never the only cue. */
export const COLORS = {
  backdrop: "#030819ef",
  arena: "#0a1230",
  grid: "rgba(133, 182, 255, 0.068)",
  gridMajor: "rgba(133, 182, 255, 0.12)",
  wall: "#478dc1",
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
