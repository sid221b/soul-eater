import { memo, useSyncExternalStore, type ReactNode } from "react";
import { CELLS, SIZE } from "./model";
import { getPortraits, noPortraits, watchPortraits } from "./portraits";

const INK = "#15191a";
const outline = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

const ART = {
  hero: (
    <g {...outline}>
      <path d="M6 29C6 20 10 16 16 16s10 4 10 13Z" fill="#3168d8" />
      <path d="M8 14C7 7 11 3 17 2c5 1 8 5 7 12-1 5-4 7-8 7s-7-2-8-7Z" fill="#5b93ff" />
      <path d="M11 13c0-3 2-5 5-5s5 2 5 5-2 5-5 5-5-2-5-5Z" fill="#ffdcb0" />
      <path d="M14 12.5v1M18 12.5v1" />
      <path d="M12 23h8" stroke="#ffd43a" />
      <path d="m26 9 2 2v11h-4V11Z" fill="#eef3f2" strokeWidth="1.5" />
      <path d="M22.5 22.5h7M26 23v4" strokeWidth="2.5" />
    </g>
  ),
  slime: (
    <g {...outline}>
      <path d="M3 26C2 16 8 8 16 8s14 8 13 18c-1 4-25 4-26 0Z" fill="#a368ee" />
      <path d="M8 16c1-3 3-4 5-5" stroke="#dcc2ff" strokeWidth="2.5" fill="none" />
      <path d="M12 18v3M20 18v3" strokeWidth="3" />
      <path d="M13 25c2 1.5 4 1.5 6 0" fill="none" />
    </g>
  ),
  slimeRest: (
    <g {...outline}>
      <path d="M2 27c-1-8 6-13 14-13s15 5 14 13c-1 3-27 3-28 0Z" fill="#8557bd" />
      <path d="M8 19c1-1 2-2 4-2" stroke="#c7a8ec" strokeWidth="2.5" fill="none" />
      <path d="M10 23h4M18 23h4" fill="none" />
    </g>
  ),
  skeleton: (
    <g {...outline}>
      <path d="M16 19v10M10 23h12M11 27h10" stroke={INK} strokeWidth="6" />
      <path d="M16 19v10M10 23h12M11 27h10" stroke="#f3ecd9" strokeWidth="2.5" />
      <path d="M7 11C7 5 11 2 16 2s9 3 9 9c0 3-1 5-3 6v3H10v-3c-2-1-3-3-3-6Z" fill="#f3ecd9" />
      <path d="M10 11a2.5 2.5 0 0 1 5 0c0 3-5 3-5 0ZM17 11a2.5 2.5 0 0 1 5 0c0 3-5 3-5 0Z" fill={INK} strokeWidth="1" />
      <path d="M12.5 11.2h.01M19.5 11.2h.01" stroke="#ff5b3d" strokeWidth="2.2" />
      <path d="M14 17v3M18 17v3" strokeWidth="1.5" />
    </g>
  ),
  sentinel: (
    <g {...outline}>
      <path d="M4 30v-4l3-2V10l5-7h8l5 7v14l3 2v4Z" fill="#454d5c" />
      <path d="M12 3h8l5 7H7Z" fill="#76819a" />
      <path d="M9 13h14v5H9Z" fill={INK} />
      <path d="M12 15.5h2.5M17.5 15.5H20" stroke="#ff5b3d" strokeWidth="2.5" />
      <path d="M16 18v6M12 22v2M20 22v2" stroke="#76819a" />
    </g>
  ),
  key: (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 6a5 5 0 1 0 .01 0ZM15 15l11 11M21 21l3-3M25 25l2-2" stroke={INK} strokeWidth="7.5" />
      <path d="M11 6a5 5 0 1 0 .01 0ZM15 15l11 11M21 21l3-3M25 25l2-2" stroke="#ffd43a" strokeWidth="3.6" />
    </g>
  ),
  potion: (
    <g {...outline}>
      <path d="M12 9v4c-4 2-6 5-6 9 0 5 4 7 10 7s10-2 10-7c0-4-2-7-6-9V9Z" fill="#f7e9f1" />
      <path d="M7.5 20h17c2 6-2 8-8.5 8s-10-2-8.5-8Z" fill="#ff79c0" stroke="none" />
      <path d="M12 9v4c-4 2-6 5-6 9 0 5 4 7 10 7s10-2 10-7c0-4-2-7-6-9V9Z" fill="none" />
      <path d="M11 4h10v5H11Z" fill="#a9774a" />
      <path d="M16 21v5M13.5 23.5h5" stroke="#fff" />
    </g>
  ),
  treasure: (
    <g {...outline}>
      <path d="m9 15-3-5 4-5h5l3 5-4 6Z" fill="#4fd8ff" />
      <path d="m18 15-2-6 4-6 6 3 1 5-4 5Z" fill="#a4efff" />
      <path d="M4 15h24v13H4Z" fill="#a16b3c" />
      <path d="M4 20h24" />
      <path d="M13 17h6v7h-6Z" fill="#d8dcd6" />
    </g>
  ),
  gem: (
    <g {...outline}>
      <path d="M9 5h14l6 8-13 15L3 13Z" fill="#4fd8ff" />
      <path d="M3 13h26M11 13l5 14 5-14-5-8Z" fill="#a4efff" strokeWidth="1.5" />
    </g>
  ),
  locked: (
    <g {...outline}>
      <path d="M4 30V14C4 7 9 2 16 2s12 5 12 12v16Z" fill="#4df0a0" />
      <path d="M8 30V14c0-5 3-8 8-8s8 3 8 8v16Z" fill="#1d3a31" />
      <path d="M12 8v21M16 7v22M20 8v21" stroke="#4df0a0" strokeWidth="1.5" />
      <path d="M13 17v-2c0-4 6-4 6 0v2" fill="none" stroke={INK} strokeWidth="5" />
      <path d="M13 17v-2c0-4 6-4 6 0v2" fill="none" stroke="#fff" />
      <path d="M10 17h12v9H10Z" fill="#fff" />
      <path d="M16 20v3" />
    </g>
  ),
  open: (
    <g {...outline}>
      <path d="M4 30V14C4 7 9 2 16 2s12 5 12 12v16Z" fill="#4df0a0" />
      <path d="M8 30V14c0-5 3-8 8-8s8 3 8 8v16Z" fill="#dcffec" />
      <path d="M8 29h16v-3h-4v-4h-4v-4h-4v-3H8Z" fill="#279c69" strokeWidth="1.5" />
    </g>
  ),
  heart: <path {...outline} d="M16 28C3 19 2 13 4 9c3-6 10-5 12 0 2-5 9-6 12 0 2 4 1 10-12 19Z" fill="#ff5b3d" />,
  sword: (
    <g {...outline}>
      <path d="m27 4 1 6-14 14-5-5L22 5Z" fill="#eef3f2" />
      <path d="m7 16 9 9M10 22l-5 5" stroke={INK} strokeWidth="6" />
      <path d="m7 16 9 9M10 22l-5 5" stroke="#d99a55" strokeWidth="2.8" />
    </g>
  ),
  charm: (
    <g {...outline}>
      <path d="M7 3c1 7 4 9 9 9s8-2 9-9" fill="none" stroke="#d99a55" strokeWidth="2.5" />
      <path d="M16 10c6 0 10 4 10 10s-4 9-10 9-10-3-10-9 4-10 10-10Z" fill="#ff79c0" />
      <path d="M16 15v9M11.5 19.5h9" stroke="#fff" strokeWidth="3.5" />
    </g>
  ),
  buckler: (
    <g {...outline}>
      <path d="M16 3a13 13 0 1 0 .01 0Z" fill="#a16b3c" />
      <path d="M16 7a9 9 0 1 0 .01 0Z" fill="#d99a55" />
      <path d="M16 11.5a4.5 4.5 0 1 0 .01 0Z" fill="#eef3f2" />
    </g>
  ),
  wall: (
    <g {...outline}>
      <path d="M3 4h26v24H3Z" fill="#6d6b64" />
      <path d="M3 4h26v16H3Z" fill="#a3a095" />
      <path d="M3 12h26M12 4v8M20 12v8" strokeWidth="1.5" />
    </g>
  ),
  floor: <path {...outline} d="M4 4h24v24H4Z" fill="#545b5b" />,
} satisfies Record<string, ReactNode>;

export type ArtName = keyof typeof ART;

/** An icon. Shows the 3D model's portrait once there is one, unless `flat` asks for the simple version. */
export function Art({ name, flat = false }: { name: ArtName; flat?: boolean }) {
  const portrait = useSyncExternalStore(watchPortraits, getPortraits, noPortraits)[name];
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {portrait && !flat ? <image href={portrait} x="-2" y="-2" width="36" height="36" /> : ART[name]}
    </svg>
  );
}

const UI = {
  up: "M12 20V5M5 12l7-7 7 7",
  down: "M12 4v15M5 12l7 7 7-7",
  left: "M20 12H5M12 5l-7 7 7 7",
  right: "M4 12h15M12 5l7 7-7 7",
  wait: "M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9",
  help: "M9 9c0-5 7-5 7 0 0 3-4 3-4 6M12 19v.01",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
  sound: "M3 9v6h4l5 4V5L7 9zM16 9a5 5 0 0 1 0 6M19 6a10 10 0 0 1 0 12",
  mute: "M3 9v6h4l5 4V5L7 9zM16 9l6 6M22 9l-6 6",
} as const;

export function Icon({ name }: { name: keyof typeof UI }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={UI[name]} /></svg>
  );
}

/** Stable per-tile noise, so stones look uneven but never change between renders. */
function grain(n: number) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}

const FLOOR_SHADES = ["#515858", "#555c5b", "#4d5454", "#585e5b"];
const WALL_SHADES = ["#a19e93", "#a9a699", "#98968c", "#9f9d95"];

/** Floor slabs and raised walls. Walls show a front face when there is floor below them. */
export const Terrain = memo(function Terrain({ walls }: { walls: boolean[] }) {
  return (
    <svg viewBox={`0 0 ${SIZE * 32} ${SIZE * 32}`} aria-hidden="true">
      <rect width="100%" height="100%" fill="#343a3a" />
      {Array.from({ length: CELLS }, (_, i) => {
        const x = i % SIZE * 32;
        const y = Math.floor(i / SIZE) * 32;
        const n = grain(i);
        const spin = `rotate(${Math.floor(grain(i + 500) * 4) * 90} 16 16)`;
        if (!walls[i]) {
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x=".75" y=".75" width="30.5" height="30.5" rx="2" fill={FLOOR_SHADES[Math.floor(n * 4)]} />
              <path d="M2 1.5h28" stroke="#fff" strokeOpacity=".09" />
              {n > 0.86 && <path transform={spin} d="m5 22 5-3 2 4 5-1" fill="none" stroke="#3b4141" strokeWidth="1.2" />}
              {n < 0.12 && <path transform={spin} d="M22 5h5M24 8h4" stroke="#7c8c6c" strokeWidth="2" strokeLinecap="round" opacity=".6" />}
              {i >= SIZE && walls[i - SIZE] && <rect width="32" height="7" fill="#15191a" opacity=".32" />}
            </g>
          );
        }
        const front = i + SIZE < CELLS && !walls[i + SIZE];
        const top = front ? 22 : 32;
        const seam = n > 0.5 ? 12 : 20;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width="32" height="32" fill="#64625b" />
            <rect x=".5" y=".5" width="31" height={top - 0.5} rx="1.5" fill={WALL_SHADES[Math.floor(n * 4)]} />
            <path d="M1.5 1.5h29" stroke="#fff" strokeOpacity=".3" />
            <path d={`M0 ${top / 2}h32M${seam} 0v${top / 2}M${32 - seam} ${top / 2}v${top / 2}`} stroke="#75736a" strokeWidth="1.4" />
            {front && <path d={`M0 27h32M${seam} 22v5M${32 - seam} 27v5`} stroke="#4b4a45" strokeWidth="1.4" />}
            {n > 0.84 && <path d="M3 3h7v3H6v2H3Z" fill="#7f9067" />}
          </g>
        );
      })}
    </svg>
  );
});

const LETTERS: Record<string, string[]> = {
  P: ["###.", "#..#", "###.", "#...", "#..."],
  O: [".##.", "#..#", "#..#", "#..#", ".##."],
  C: [".###", "#...", "#...", "#...", ".###"],
  K: ["#..#", "#.#.", "##..", "#.#.", "#..#"],
  E: ["####", "#...", "###.", "#...", "####"],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  D: ["###.", "#..#", "#..#", "#..#", "###."],
  U: ["#..#", "#..#", "#..#", "#..#", ".##."],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#"],
  G: [".###", "#...", "#.##", "#..#", ".###"],
};

/** The title, laid out of the same stone blocks as the walls. */
export function Wordmark({ lines }: { lines: string[] }) {
  const blocks: { x: number; y: number }[] = [];
  let width = 0;
  lines.forEach((line, row) => {
    let left = 0;
    for (const letter of line) {
      const shape = LETTERS[letter];
      if (shape) shape.forEach((bits, y) => [...bits].forEach((bit, x) => {
        if (bit === "#") blocks.push({ x: left + x, y: row * 7 + y });
      }));
      left += shape ? shape[0]!.length + 1 : 2;
    }
    width = Math.max(width, left - 1);
  });
  return (
    <svg viewBox={`0 0 ${width * 10} ${lines.length * 70 - 12}`} aria-hidden="true">
      {blocks.map(({ x, y }) => <path key={`${x},${y}`} d={`M${x * 10} ${y * 10 + 4}h10v13h-10Z`} fill="#6e4a26" />)}
      {blocks.map(({ x, y }) => (
        <g key={`${x},${y}`} transform={`translate(${x * 10} ${y * 10})`}>
          <path d="M.4 0h9.2v9.4H.4Z" fill={["#ffd98c", "#ffcf7a", "#ffe3a6", "#f9c56c"][Math.floor(grain(x * 13 + y * 7) * 4)]} />
          <path d="M.4 0h9.2v1.6H.4Z" fill="#fff4d6" />
        </g>
      ))}
    </svg>
  );
}
