import { useId } from "react";
import { angle, step, type Beam, type Board, type Tile } from "./optics";
import styles from "./lab.module.css";

// Components are drawn around their optical center in a 100 × 100 cell.
export function Piece({ tile, lit = false }: { tile: Tile; lit?: boolean }) {
  const id = useId();
  if (tile === ".") return null;
  if (tile === "T") {
    return (
      <g>
        <circle r="39" fill="#060d16" stroke="#35495b" strokeWidth="2" />
        <circle r="34" fill="#123734" stroke="#1f6253" strokeWidth="3" />
        <circle r="28" fill="#071f24" stroke="#45ffae" strokeWidth="4" className={styles.green} />
        <circle r="16" fill={lit ? "#a5ffce" : "#145644"} stroke="#36dd94" strokeWidth="2" />
        <circle r={lit ? 12 : 7} fill="#6cffb5" className={styles.green} />
        <path d="M0 -39v15 M0 24v15 M-39 0h15 M24 0h15" stroke="#07161d" strokeWidth="10" />
        <path d="M0 -38v12 M0 26v12 M-38 0h12 M26 0h12" stroke="#98ffca" strokeWidth="3" />
        {lit && <circle r="44" fill="none" stroke="#6cffb5" strokeWidth="3" className={styles.green} />}
      </g>
    );
  }
  if (tile === "#") {
    return (
      <g>
        <defs>
          <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="16" height="16" fill="#243044" />
            <rect width="8" height="16" fill="#38455b" />
          </pattern>
        </defs>
        <rect x="-47" y="-47" width="94" height="94" rx="8" fill="#111b2b" stroke="#526078" strokeWidth="2" />
        <rect x="-40" y="-40" width="80" height="80" rx="4" fill={`url(#${id})`} />
        <path d="M-35 -35h7 M28 -35h7 M-35 35h7 M28 35h7" stroke="#8594ab" strokeWidth="4" />
      </g>
    );
  }
  if (tile === "/" || tile === "\\" || tile === "A" || tile === "B") {
    const fixed = tile === "A" || tile === "B";
    return (
      <g>
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#2199e4" />
            <stop offset=".25" stopColor="#dfffff" />
            <stop offset=".55" stopColor="#87f6ff" />
            <stop offset=".8" stopColor="#3ecbff" />
            <stop offset="1" stopColor="#2079be" />
          </linearGradient>
        </defs>
        <circle r="28" stroke="#2a405c" strokeWidth="2" fill="#0c1727" />
        <circle r="21" stroke="#435673" strokeWidth="5" fill="#1c3048" />
        <g transform={`rotate(${tile === "/" || tile === "A" ? -45 : 45})`}>
          <rect x="-48" y="-11" width="96" height="24" rx="5" fill="#050a14" />
          <rect x="-43" y="-7" width="86" height="14" rx="3" fill={`url(#${id})`} className={styles.glass} />
          <path d="M-31 5l8-10h5l-8 10zm46 0 8-10h9L24 5z" fill="#fff" opacity=".64" />
          {[-1, 1].map(side => (
            <g key={side} transform={`scale(${side} 1)`}>
              <rect x="37" y="-11" width="12" height="22" rx="3" fill="#334864" stroke="#080f1a" strokeWidth="2" />
              <path d="M39 -9h7v3h-7z" fill="#a1b7ca" />
              <path d="M39 -4v10" stroke={fixed ? "#ffbd61" : "#7cecff"} strokeWidth="3" />
            </g>
          ))}
        </g>
        {fixed && (
          <g transform="translate(30 28)">
            <rect x="-17" y="-17" width="34" height="34" rx="8" fill="#221b19" stroke="#ffbf5c" strokeWidth="2" />
            <path d="M-6 0v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#ffcb72" strokeWidth="3" />
            <rect x="-10" y="-2" width="20" height="14" rx="3" fill="#ffcb72" />
            <circle cy="4" r="2.5" fill="#422912" />
          </g>
        )}
      </g>
    );
  }

  return (
    <g transform={`rotate(${{ ">": 0, v: 90, "<": 180, "^": 270 }[tile]})`}>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#748ba7" />
          <stop offset=".14" stopColor="#425471" />
          <stop offset=".5" stopColor="#202d42" />
          <stop offset=".84" stopColor="#334360" />
          <stop offset="1" stopColor="#0d1729" />
        </linearGradient>
      </defs>
      <path d="M-40 -23l9-9H8l12 12h14v40H20L8 32h-39l-9-9z" fill={`url(#${id})`} stroke="#060c15" strokeWidth="4" />
      <rect x="-33" y="-22" width="43" height="44" rx="6" fill="#131a2a" stroke="#536584" strokeWidth="2" />
      <path d="M-29 -14v28 M-23 -14v28" stroke="#49566d" strokeWidth="3" />
      <path d="M-13 -10L-2 0l-11 10" stroke="#ff4865" strokeWidth="6" fill="none" className={styles.red} />
      <path d="M17 -20v40 M23 -20v40" stroke="#0c1321" strokeWidth="3" />
      <rect x="27" y="-22" width="10" height="44" rx="3" fill="#501a2a" stroke="#ff5266" strokeWidth="2" />
      <path d="M36 -15v30" stroke="#ff224f" strokeWidth="7" className={styles.red} />
      <path d="M37 -9V9" stroke="#fff2ee" strokeWidth="4" />
    </g>
  );
}

export function Artwork({ board, beam, mask, glow = true }: {
  board: Board; beam: Beam; mask: number; glow?: boolean;
}) {
  const id = useId();
  const width = board.width * 100;
  const height = board.height * 100;
  const [dx, dy] = step[board.direction];
  const [x, y] = beam.points[0]!;
  const aperture = [x * 100 + dx * 37, y * 100 + dy * 37];
  const points = [aperture, ...beam.points.slice(1).map(([x, y]) => [x * 100, y * 100])];
  const path = points.map(point => point.join(",")).join(" ");
  const hit = beam.end === "target";
  return (
    <svg className={styles.art} viewBox={`0 0 ${width} ${height}`} data-glow={glow} aria-hidden="true">
      <defs>
        <pattern id={id} width="100" height="100" patternUnits="userSpaceOnUse">
          <rect width="100" height="100" stroke="#334359" strokeWidth="2.4" fill="#111d30" />
          <circle cx="50" cy="50" r="2.2" fill="#34465d" />
          <path d="M0 7V0h7 M93 0h7v7 M0 93v7h7 M93 100h7v-7" fill="none" stroke="#526680" strokeWidth="2.6" />
        </pattern>
        <radialGradient id={`${id}-flare`}>
          <stop stopColor="#fff" />
          <stop offset=".14" stopColor="#ffebdc" />
          <stop offset=".36" stopColor="#ff3056" stopOpacity=".9" />
          <stop offset="1" stopColor="#ff003c" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={width} height={height} fill={`url(#${id})`} />
      {glow && <polyline points={path} fill="none" stroke="#ff003c" strokeWidth="23" strokeLinejoin="round" className={styles.halo} />}
      {board.tiles.map((tile, cell) => {
        if (tile === ".") return null;
        const x = (cell % board.width) * 100 + 50;
        const y = Math.floor(cell / board.width) * 100 + 50;
        const movable = board.bits[cell];
        return (
          <g key={cell} transform={`translate(${x} ${y})`}>
            {movable ? <rect x="-48" y="-48" width="96" height="96" rx="6" fill="#41cfff" opacity=".062" /> : null}
            <Piece tile={movable ? angle(board, mask, cell)! : tile} lit={hit} />
          </g>
        );
      })}
      <g fill="none" strokeLinejoin="round">
        <polyline points={path} stroke="#ff1648" strokeWidth="8" className={styles.red} />
        <polyline points={path} stroke="#fff2ea" strokeWidth="3.2" />
        {glow && <polyline points={path} stroke="white" strokeWidth="6" strokeLinecap="round" className={styles.flow} />}
      </g>
      {points.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="21" fill={`url(#${id}-flare)`} />
      ))}
    </svg>
  );
}
