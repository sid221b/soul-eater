export const outfits = [
  { name: "Sunbeam", cost: 0, body: "#ffdc32", edge: "#ff9127", shine: "#fff79f", scarf: "#ff473d" },
  { name: "Cherry", cost: 0, body: "#ff5858", edge: "#c32351", shine: "#ffbf95", scarf: "#ffde45" },
  { name: "Lime", cost: 3, body: "#bafa48", edge: "#52b628", shine: "#eeffba", scarf: "#6859ff" },
  { name: "Bubblegum", cost: 9, body: "#ff75c1", edge: "#cb398e", shine: "#ffe0f7", scarf: "#88ffca" },
  { name: "Nova", cost: 18, body: "#b290ff", edge: "#734cef", shine: "#efdbff", scarf: "#ffad45" },
  { name: "Stardust", cost: 30, body: "#fffbee", edge: "#e3ad4d", shine: "#ffffff", scarf: "#ffbf00" },
];

export function totalStars(stars: number[]) {
  return stars.reduce((sum, count) => sum + count, 0);
}

export function milestoneCount(unlocked: number) {
  return Math.floor((unlocked - 1) / 10);
}

export function canEquip(id: number, stars: number[], unlocked: number) {
  if (!Number.isSafeInteger(id) || id < 0) return false;
  return id < outfits.length ? outfits[id]!.cost <= totalStars(stars)
    : id < outfits.length + milestoneCount(unlocked);
}

// A permanent palette for each ten-course milestone, without an ever-growing catalog.
export function outfitAt(id: number) {
  if (outfits[id]) return outfits[id]!;
  const rank = id - outfits.length + 1;
  const hue = Math.round(rank * 137.508 % 360);
  return {
    name: `Prism ${rank}`, cost: 0,
    body: `hsl(${hue} 98% 67%)`, edge: `hsl(${hue + 25} 75% 43%)`,
    shine: `hsl(${hue + 50} 100% 89%)`, scarf: `hsl(${hue + 160} 100% 65%)`,
  };
}
