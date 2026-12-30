import { useEffect, useRef } from "react";
import { landscape } from "./scenery";

const icons = {
  back: "M20 12H4m7-7-7 7 7 7",
  ghost: "M4 21V10a8 8 0 1 1 16 0v11l-4-3-4 3-4-3-4 3Zm5-11v2m6-2v2",
  sound: "M11 4 5 9H2v6h3l6 5V4Zm4 5a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12",
  muted: "M11 4 5 9H2v6h3l6 5V4Zm5 5 6 6m0-6-6 6",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  shrink: "M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
  play: "M5 3 20 12 5 21Z",
  pause: "M6 4h4v16H6zM14 4h4v16h-4z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2",
  restart: "M3 11a9 9 0 1 1 2 7M3 5v6h6",
  left: "M5 12h14M12 5l-7 7 7 7",
  right: "M5 12h14M12 5l7 7-7 7",
  jump: "M12 20V4m-7 7 7-7 7 7",
  check: "m5 12 5 5 9-10",
  flag: "M5 21V4m0 1c5-5 9 4 15-1v10c-6 5-10-4-15 1",
};

export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  const solid = name === "play" || name === "pause";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={solid ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth={solid ? 1.5 : 2} strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  );
}

// Nine-unit block lettering with a stepped extrusion and speed lines.
const ghost = [
  "M1 0h6v1h1v2H5V2H3v5h2V6H4V4h4v4H7v1H1V8H0V1h1Z",
  "M9 0h3v3h2V0h3v9h-3V6h-2v3H9Z",
  "M19 0h6v1h1v7h-1v1h-6V8h-1V1h1ZM21 2v5h2V2Z",
  "M28 0h7v2h-5v1h4v1h1v4h-1v1h-7V7h5V6h-4V5h-1V1h1Z",
  "M36 0h9v2.5h-3V9h-3V2.5h-3Z",
].join("");
const race = [
  "M49 0h7v1h1v4h-1v1h1v3h-3V6h-2v3h-3ZM52 2v2h2V2Z",
  "M59 0h6v1h1v8h-3V6h-2v3h-3V1h1ZM61 2v2h2V2Z",
  "M68 0h6v1h1v2h-3V2h-2v5h2V6h3v2h-1v1h-6V8h-1V1h1Z",
  "M76 0h8v2h-5v1.5h4v2h-4V7h5v2h-8Z",
].join("");

export function Logo() {
  return (
    <svg viewBox="-11 -1 106 13" role="img" aria-label="Ghost Race">
      <g transform="translate(1 0) skewX(-11)" fillRule="evenodd">
        <path d={ghost + race} transform="translate(0 1)" stroke="#211544" strokeWidth="1.6" fill="#211544" />
        <path d={ghost + race} stroke="#211544" strokeWidth="1.5" />
        <path d={ghost} transform="translate(0 1)" fill="#a496e5" />
        <path d={race} transform="translate(0 1)" fill="#1697a5" />
        <path d={ghost} fill="#fffdf5" />
        <path d={race} fill="#59ffcb" />
        <path fill="#fffdf5" d="M-7 1h5v1h-5zM-11 4h9v1h-9zM-6 7h4v1h-4z" />
        <path fill="#59ffcb" d="M86 1h5v1h-5zM86 4h9v1h-9zM86 7h4v1h-4z" />
      </g>
    </svg>
  );
}

export function Landscape({ index }: { index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    landscape(ref.current!.getContext("2d")!, index, true);
  }, [index]);
  return <canvas ref={ref} width={120} height={44} aria-hidden="true" />;
}
