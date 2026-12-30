import { Daisy } from "./Plants";

const paths = {
  back: "M20 12H4m7-7-7 7 7 7",
  undo: "M4 10h10a6 6 0 0 1 0 12h-3M9 5l-5 5 5 5",
  reset: "M3 4v6h6M4 9a9 9 0 1 1 0 7",
  next: "m9 5 7 7-7 7",
  close: "M6 6l12 12M6 18 18 6",
  help: "M8.5 8a3.6 3.6 0 1 1 5.6 3c-1.3.9-2.1 1.1-2.1 3M12 19v.1",
  settings: "m10 2-.8 2.6-2.1 1.2-2.6-.5-2 3.4L4.3 11v2l-1.8 2.3 2 3.4 2.6-.5 2.1 1.2L10 22h4l.8-2.6 2.1-1.2 2.6.5 2-3.4-1.8-2.3v-2l1.8-2.3-2-3.4-2.6.5-2.1-1.2L14 2zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v1",
  flag: "M5 22V4m0 1q3-4 8-1t8-1v10q-3 4-8 1t-8 1",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]}/>
    </svg>
  );
}

export function Sprig() {
  return (
    <svg viewBox="0 0 68 56" aria-hidden="true">
      <path d="M63 48Q44 28 18 22" fill="none" stroke="#518045" strokeWidth="3" strokeLinecap="round"/>
      <path d="M32 27Q12 30 3 9 25 6 32 27" fill="#81ad53"/>
      <path d="M47 34Q29 23 37 3 54 14 47 34M44 34Q24 27 13 44 34 50 44 34" fill="#528e52"/>
      <path d="M56 43Q45 38 36 51 52 55 56 43" fill="#90b84e"/>
      <path d="M57 8l2 6 6 2-6 2-2 6-2-6-5-2 5-2Z" fill="#efb849"/>
    </svg>
  );
}

export function Star() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" strokeLinejoin="round">
      <path d="M21 6Q24 0 27 6L32 15 43 17Q48 18 44 23L36 31 38 42Q38 46 33 44L24 39 14 44Q9 46 10 41L12 31 4 23Q0 18 6 17L16 15Z" fill="#f3a72c" stroke="#c78229" strokeWidth="2"/>
      <path d="M22 6Q24 2 26 6L31 16 43 18 34 28 35 39 24 34 13 39 14 28 5 19 17 16Z" fill="#ffd659"/>
      <path d="M12 21l7-1 4-8" fill="none" stroke="#fff4ae" strokeWidth="3.5" strokeLinecap="round"/>
    </svg>
  );
}

export function Cup() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" strokeLinejoin="round">
      <path d="M15 11H4Q4 25 18 25M33 11h11Q44 25 30 25" fill="none" stroke="#db9030" strokeWidth="4"/>
      <path d="M21 26H27Q25 36 33 38H15Q23 36 21 26M11 6H37Q37 29 24 30 11 29 11 6" stroke="#bc782e" strokeWidth="2" fill="#f3ab37"/>
      <path d="M12 7H32Q32 22 22 27 12 24 12 7" fill="#ffda5c"/>
      <path d="M16 11q0 7 3 10" stroke="#fff5ae" strokeWidth="3" fill="none" strokeLinecap="round"/>
      <rect x="9" y="4" width="30" height="5" rx="2.5" fill="#ffdc6b" stroke="#bc782e" strokeWidth="1.8"/>
      <rect x="12" y="37" width="24" height="7" rx="2" fill="#a56337" stroke="#844524" strokeWidth="2"/>
      <path d="M19 40.5h10" stroke="#ffde75" strokeWidth="3"/>
    </svg>
  );
}

export function Book() {
  return (
    <svg viewBox="0 0 88 84" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="43" cy="73" rx="34" ry="5" fill="#52672d" opacity=".14"/>
      <g transform="rotate(-12 44 42)">
        <path d="M19 9H69V75H19Q12 74 12 67V17Q12 9 19 9" fill="#367253" stroke="#305c40" strokeWidth="2"/>
        <path d="M20 60H68V72H20Q12 66 20 60" fill="#fff1c7" stroke="#805b35" strokeWidth="1.6"/>
        <path d="M25 67H67" stroke="#dab278" strokeWidth="2"/>
        <path d="M48 63V81L54 76 60 81V63Z" fill="#e87956" stroke="#b55c40" strokeWidth="1.4"/>
        <path d="M12 65V16Q12 8 21 8H70V62H20Q14 62 12 65" fill="#73aa67" stroke="#305c40" strokeWidth="2"/>
        <path d="M21 9V61" stroke="#448055" strokeWidth="4"/>
        <path d="M27 14H64V55H27Z" fill="none" stroke="#d5e7a0" strokeWidth="1.6"/>
        <Daisy at="translate(45 34) scale(.54)"/>
      </g>
      <path d="M77 9l2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM6 51l2 4 4 2-4 1-2 5-1-5-5-1 5-2Z" fill="#e6ad36"/>
    </svg>
  );
}
