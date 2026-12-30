export const spawnX = 38;
export const floor = 180;
export const abyss = 230;

export type Platform = { x: number; end: number; y: number };
export type Spikes = { x: number; y: number; width: number };
export type Point = { x: number; y: number };
export type Launcher = Point & { kind: "spring" | "ring" };
export type Course = {
  id: string;
  name: string;
  platforms: Platform[];
  spikes: Spikes[];
  launchers: Launcher[];
  stars: Point[];
  finish: number;
  infinite?: {
    theme: number;
    weather: "snow" | "rain" | "embers" | "meteors";
    tier: number;
    moons: Platform[];
  };
};

// Gap (or the device used to cross it), length, elevation, optional spike strip.
export type Ledge = [number | Launcher["kind"], number, number, number?, number?];

export function course(id: string, name: string, starGaps: [number, number], ledges: Ledge[]): Course {
  let end = 0;
  let previousY = floor;
  const spikes: Spikes[] = [];
  const launchers: Launcher[] = [];
  const stars: Point[] = [];
  const platforms = ledges.map(([gap, length, elevation, offset, width = 18], i) => {
    if (gap === "spring") launchers.push({ kind: gap, x: end - 12, y: previousY });
    if (gap === "ring") launchers.push({ kind: gap, x: end + 36, y: previousY - 46 });
    if (starGaps.includes(i)) {
      stars.push(gap === "spring" ? { x: end + 46, y: previousY - 93 }
        : gap === "ring" ? { x: end + 83, y: previousY - 87 }
        : { x: end + 32, y: previousY - 48 });
    }
    const x = end + (gap === "spring" ? 100 : gap === "ring" ? 118 : gap);
    const y = floor - elevation;
    previousY = y;
    end = x + length;
    if (offset !== undefined) spikes.push({ x: x + offset, y, width });
    return { x, end, y };
  });
  const finish = end - 55;
  stars.push({ x: finish - 12, y: previousY - 47 });
  return { id, name, platforms, spikes, stars, launchers, finish };
}

export const courses = [
  course("ridge", "Sunset Ridge", [1, 7], [
    [0, 198, 0], [36, 124, 0], [40, 142, 12], [35, 210, 0, 96],
    [44, 118, 10], [36, 98, 22], [48, 206, 6, 89], [39, 142, 0],
    [42, 114, 16], [32, 186, 28, 76], [51, 138, 12], [45, 201, 0],
  ]),
  course("pines", "Midnight Pines", [3, 10], [
    [0, 211, 0, 105], [44, 109, 14], [42, 92, 29], [53, 125, 18],
    [49, 202, 1, 90, 24], [46, 102, 16], [44, 108, 32], [43, 91, 48],
    [58, 187, 24, 76], [52, 110, 5], [47, 182, 20, 78, 24], [41, 105, 6],
    [40, 89, 24], [54, 201, 0, 86], [52, 180, 10],
  ]),
  course("frost", "Frost Peak", [4, 12], [
    [0, 166, 0], [46, 86, 16], [45, 82, 35], [42, 172, 51, 68, 24],
    [63, 83, 27], [56, 93, 10], [61, 184, 0, 78, 30], [53, 92, 12],
    [46, 83, 31], [38, 180, 50, 73], [58, 92, 36], [47, 85, 48],
    [66, 182, 17, 74, 24], [53, 96, 0], [52, 85, 12], [40, 167, 33, 65],
    [58, 95, 18], [48, 184, 36],
  ]),
  course("ember", "Ember Valley", [3, 11], [
    [0, 222, 0, 108, 30], [50, 175, 12, 69, 24], [47, 80, 28], [62, 91, 0],
    [51, 188, 9, 81, 30], [49, 168, 24, 66], [46, 86, 43], [65, 89, 15],
    [55, 165, 0, 63], [52, 83, 13], [44, 179, 33, 69, 30], [66, 82, 4],
    [43, 82, 25], [61, 172, 2, 65, 24], [48, 170, 19, 69, 24],
    [48, 79, 36], [58, 87, 17], [60, 195, 0, 80, 30], [53, 188, 10],
  ]),
  course("summit", "Sky Citadel", [6, 17], [
    [0, 158, 0], [46, 79, 19], [46, 77, 38], [61, 169, 17, 65, 30],
    [53, 79, 30], [43, 78, 52], [68, 170, 18, 67, 24], [63, 87, 0],
    [55, 174, 12, 70, 30], [49, 80, 31], [61, 76, 13], [48, 164, 32, 61],
    [43, 79, 52], [66, 75, 27], [65, 176, 0, 71, 30], [46, 80, 22],
    [44, 80, 43], [68, 173, 12, 68, 30], [54, 77, 26], [46, 77, 47],
    [66, 167, 21, 66, 24], [58, 76, 12], [47, 80, 33], [55, 196, 42],
  ]),
  course("grove", "Bounce Grove", [1, 10], [
    [0, 198, 0], ["spring", 136, 20], [44, 112, 33], [60, 158, 0],
    ["spring", 120, 24], ["spring", 128, 44], [62, 195, 22, 84, 24],
    [52, 116, 10], [45, 90, 29], [61, 150, 0], ["spring", 145, 19],
    [48, 182, 35, 72], [60, 141, 14], ["spring", 111, 30], [55, 212, 12],
  ]),
  course("cloud", "Cloud Circuit", [1, 9], [
    [0, 186, 0], ["ring", 166, 14], [46, 122, 30], [59, 135, 8],
    ["ring", 132, 32], [60, 187, 12, 76], [47, 103, 28], ["ring", 132, 42],
    [64, 119, 12], ["ring", 141, 26], ["ring", 120, 40], [61, 92, 16],
    [46, 189, 33, 78, 24], [57, 111, 12], ["ring", 218, 26],
  ]),
  course("harbor", "Neon Harbor", [3, 12], [
    [0, 202, 0, 94], [43, 99, 19], [55, 135, 0], ["spring", 130, 19],
    ["ring", 105, 36], [63, 186, 7, 73, 30], [47, 104, 24], ["ring", 136, 42],
    [61, 101, 19], [59, 123, 0], ["spring", 114, 22], [44, 121, 40],
    ["ring", 136, 20], ["spring", 178, 37, 70, 24], [60, 88, 12],
    [46, 117, 28], ["ring", 115, 10], [47, 206, 30],
  ]),
  course("mirage", "Mirage Run", [5, 14], [
    [0, 170, 0], [46, 82, 20], [43, 103, 40], [62, 168, 15, 62, 24],
    [57, 127, 0], ["ring", 115, 23], ["ring", 112, 46], [65, 132, 16],
    ["spring", 93, 37], [61, 178, 16, 70, 30], [47, 81, 34],
    [65, 116, 4], ["ring", 102, 24], [56, 118, 6], ["spring", 111, 27],
    ["spring", 99, 45], [63, 174, 24, 66], [60, 108, 0],
    ["ring", 135, 24], [45, 208, 44],
  ]),
  course("orbit", "Orbit Break", [4, 17], [
    [0, 171, 0], ["spring", 105, 22], ["ring", 109, 41], [65, 122, 10],
    ["ring", 91, 29], [58, 173, 8, 67, 30], [47, 109, 27], ["spring", 87, 47],
    [67, 91, 19], [46, 106, 40], ["ring", 136, 16], [56, 121, 0],
    ["spring", 95, 21], ["spring", 90, 41], [64, 171, 16, 64, 24],
    [46, 112, 35], [62, 110, 11], ["ring", 103, 31], ["ring", 97, 48],
    [66, 98, 18], [58, 116, 0], ["spring", 94, 22], ["ring", 218, 44],
  ]),
];
