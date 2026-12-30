import type { ReactNode } from "react";
import type { EnemyKind } from "../core/types";
import type { UpgradeId } from "../core/upgrades";

const UPGRADE_PATHS: Record<UpgradeId, ReactNode> = {
  thrusters: <path d="M5 6l6 6-6 6M12 6l6 6-6 6" />,
  magnet: <path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4" />,
  shield: <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />,
  pulse: (
    <>
      <circle cx="12" cy="12" r="2.5" />
      <path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11.3 11.3 0 0 0 0 16M20 4a11.3 11.3 0 0 1 0 16" />
    </>
  ),
  plating: <path d="M12 5v14M5 12h14M3 3h18v18H3z" />,
  phase: (
    <>
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="9" strokeDasharray="4 3.1" />
    </>
  ),
  amplifier: <path d="M5 20v-5M10 20v-9M15 20V8M20 20V4" />,
  compact: <path d="M4 4l5 5M9 5v4H5M20 20l-5-5M15 19v-4h4M20 4l-5 5M15 5v4h4M4 20l5-5M9 19v-4H5" />,
  repair: <path d="M12 6v12M6 12h12" />,
  cache: <path d="M12 3l9 9-9 9-9-9zM12 8l4 4-4 4-4-4z" />,
  sweep: <path d="M4 12h12M12 7l5 5-5 5M20 4v16" />,
  ghost: <path d="M5 20V11a7 7 0 0 1 14 0v9l-3.5-2.5L12 20l-3.5-2.5zM9.5 11v1M14.5 11v1" />,
};

export function UpgradeIcon({ id }: { id: UpgradeId }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="32"
      height="32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {UPGRADE_PATHS[id]}
    </svg>
  );
}

const ENEMY_SHAPES: Record<EnemyKind, string> = {
  chaser: "21,12 5,20 9,12 5,4",
  charger: "22,12 12,19 2,12 12,5",
  drifter: "21,12 16.5,19.8 7.5,19.8 3,12 7.5,4.2 16.5,4.2",
};

/** The same silhouettes the canvas draws. */
export function EnemyIcon({ kind }: { kind: EnemyKind }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" data-enemy={kind}>
      <polygon
        points={ENEMY_SHAPES[kind]}
        fill="currentColor"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
    </svg>
  );
}
