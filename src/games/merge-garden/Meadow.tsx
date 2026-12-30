import { Daisy } from "./Plants";
import s from "./garden.module.css";

function Frond({ at, color }: { at: string; color: string }) {
  return (
    <g transform={at} fill={color}>
      <path d="M0 0Q-7-90 37-161" stroke={color} strokeWidth="4" fill="none"/>
      <path d="M1-32Q-44-36-44-83 0-69 1-32M3-53Q15-95 57-85 39-52 3-53M8-82Q-28-94-22-132 13-111 8-82M14-102Q34-135 66-116 41-94 14-102M27-131Q5-150 16-184 42-161 27-131M33-147Q36-188 75-189 66-156 33-147"/>
      <path d="M1-32l-26-30M3-53l34-22M9-82-9-111M16-103l33-12M33-149l25-25" stroke="#e7f4ab" strokeWidth="2" opacity=".48"/>
    </g>
  );
}

function Border({ right }: { right?: boolean }) {
  return (
    <svg className={right ? s.right : s.left} viewBox="0 0 340 400" fill="none" strokeLinecap="round">
      <Frond at="translate(-25 406) scale(1.65)" color="#93b578"/>
      <Frond at="translate(4 404) rotate(24) scale(1.4)" color="#acc673"/>
      <Frond at="translate(90 430) rotate(46) scale(1.15)" color="#a3bd69"/>
      <path d="M41 405Q84 315 46 183M113 413Q84 328 155 284M63 390Q76 299 100 245" stroke="#719856" strokeWidth="5"/>
      {right ? (
        <>
          {["49 174", "92 223", "130 270"].map(pos => (
            <g key={pos} transform={`translate(${pos}) rotate(22)`}>
              <path d="M0 85V0" stroke="#689353" strokeWidth="4"/>
              {[0, 17, 34, 51].map(y => (
                <path key={y} transform={`translate(0 ${y})`} d="M0 15Q-29 0-13-8-4-7 0 4 6-14 15-7 24 0 0 15" fill={y % 2 ? "#968dc2" : "#b5aed9"}/>
              ))}
            </g>
          ))}
          <Daisy at="translate(153 296) rotate(-7) scale(1.2)"/>
          <Daisy at="translate(42 268) scale(.86)"/>
        </>
      ) : (
        <>
          <Daisy at="translate(45 184) rotate(12) scale(1.22)"/>
          <Daisy at="translate(100 239) rotate(-5) scale(.86)"/>
          <Daisy at="translate(154 284) rotate(-8) scale(1.12)"/>
        </>
      )}
      <Frond at="translate(-18 419) rotate(-5) scale(1.13)" color="#5e9463"/>
      <Frond at="translate(18 430) rotate(38) scale(.98)" color="#74a35e"/>
      <Frond at="translate(95 420) rotate(61) scale(.86)" color="#81ac62"/>
      {["62 332", "115 376", "221 363", "25 371"].map((pos, i) => (
        <g key={pos} transform={`translate(${pos}) scale(${i % 2 ? .64 : 1})`}>
          {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-12" rx="11" ry="14" fill={right ? "#ffbc71" : "#f8a091"} transform={`rotate(${a})`}/>)}
          <circle r="8" fill="#ffe797"/>
        </g>
      ))}
    </svg>
  );
}

function Bee() {
  return (
    <svg className={s.bee} viewBox="0 0 184 122" fill="none" stroke="#785227" strokeLinecap="round">
      <path d="M-9 116C90 105 88 46 53 65S78 136 140 49" strokeWidth="2" strokeDasharray="5 7" opacity=".55"/>
      <g transform="translate(143 40) rotate(-30)" strokeWidth="2">
        <path d="M0-7Q-28-16-16-27-1-33 2-8Q2-30 14-24 24-16 6-6" fill="#fff" stroke="#a8b98b"/>
        <path d="M12-6Q13-13 19-14M-15 0H-21"/>
        <ellipse rx="17" ry="12" fill="#ffcf50"/>
        <path d="M-6-11Q-11-2-6 10M4-11Q0-2 3 11" strokeWidth="5"/>
        <circle cx="11" cy="-2" r="1.4" fill="#614422"/>
      </g>
    </svg>
  );
}

export function Meadow() {
  return (
    <div className={s.meadow} aria-hidden="true">
      <svg className={s.hills} viewBox="0 0 1440 520" preserveAspectRatio="none">
        <path d="M0 75Q150 30 380 167T891 161Q1270 33 1440 12V520H0" fill="#e6edc6"/>
        <path d="M0 100Q180 133 326 223T820 272Q1230 185 1440 135V520H0" fill="#dbe8b2"/>
        <path d="M0 275Q300 175 590 340T1440 202V520H0" fill="#cddd9e"/>
        <path d="M0 335Q400 448 805 366T1440 335V520H0" fill="#bbd38f"/>
        <path d="M0 351Q298 326 580 426T1440 330V520H0" fill="#aaca86"/>
      </svg>
      <div className={s.grass}/>
      <svg className={s.canopy} viewBox="0 0 310 272">
        <Frond at="translate(-24 -30) rotate(136) scale(1.36)" color="#bdcf88"/>
        <Frond at="translate(-67 -50) rotate(156) scale(1.22)" color="#91b775"/>
        <Frond at="translate(59 -42) rotate(117) scale(.94)" color="#a2bf77"/>
      </svg>
      <svg className={s.canopyRight} viewBox="0 0 310 272">
        <Frond at="translate(-19 -28) rotate(127) scale(1.32)" color="#b5ce83"/>
        <Frond at="translate(-53 -40) rotate(156) scale(1.42)" color="#8cb06c"/>
      </svg>
      <Bee/>
      <Border/>
      <Border right/>
    </div>
  );
}
