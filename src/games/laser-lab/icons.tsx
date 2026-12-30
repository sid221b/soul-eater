import styles from "./lab.module.css";

const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  next: "M4 12h16m-7-7 7 7-7 7",
  levels: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  sound: "M3 9v6h4l5 4V5L7 9zm13-.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  mute: "M3 9v6h4l5 4V5L7 9zm13 0 6 6m0-6-6 6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14m0 3h.01",
  undo: "M9 5 3 11l6 6m-6-6h11a7 7 0 0 1 7 7v1",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  hint: "M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9H9zm1 4h4",
  close: "m6 6 12 12M6 18 18 6",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
  star: "m12 2 3.1 6.45 7.1 1.02-5.14 5 .01.04L18.3 22 12 18.5 5.7 22l1.24-7.53-5.14-5 7.1-1.02Z",
};

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={name === "star" ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function Stars({ count }: { count: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map(n => <span key={n} data-lit={count >= n}><Icon name="star" /></span>)}
    </span>
  );
}

export function Logo() {
  return (
    <h1 className={styles.logo}>
      <svg width="42" height="36" viewBox="0 0 42 36" fill="none" aria-hidden="true">
        <path d="M1 27h12L24 9h17" stroke="#ff365e" strokeWidth="4" />
        <path d="m5 22 14 10M18 4l14 10" stroke="#63e9ff" strokeWidth="5" />
        <path d="M1 27h12L24 9h17" stroke="#fff" strokeWidth="1.3" />
      </svg>
      <span>Laser <b>Lab</b></span>
    </h1>
  );
}
