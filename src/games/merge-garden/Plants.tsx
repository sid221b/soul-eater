function Leaf({ at, light = false }: { at: string; light?: boolean }) {
  return (
    <g transform={at}>
      <path d="M0 0C-7-21 13-32 32-30 30-10 22 5 0 0Z" fill={light ? "#adde53" : "#65b850"} stroke="#397640" strokeWidth="1.7"/>
      <path d="M0 0Q8-17 30-29C28-13 20 4 0 0" fill={light ? "#76bd41" : "#369353"}/>
      <path d="M-3 3Q6-13 23-22M7-10l1-8M12-14l7-1" fill="none" stroke="#386e3e" strokeWidth="1.5"/>
      <path d="M3-16Q7-24 17-25" fill="none" stroke="#edff9c" strokeWidth="3" opacity=".7"/>
    </g>
  );
}

function Stem({ d }: { d: string }) {
  return (
    <g fill="none">
      <path d={d} stroke="#387139" strokeWidth="6"/>
      <path d={d} stroke="#8dc849" strokeWidth="2.7"/>
    </g>
  );
}

function Seedling() {
  return (
    <>
      <Stem d="M49 77Q45 56 56 45"/>
      <Leaf at="translate(49 56) scale(-.92 .92) rotate(-17)"/>
      <Leaf at="translate(52 50) rotate(-7)" light/>
    </>
  );
}

function Clover() {
  return (
    <>
      <Stem d="M48 79Q60 62 49 43"/>
      <Leaf at="translate(52 71) scale(.66) rotate(12)" light/>
      {[0, 115, -115].map((angle, i) => (
        <g key={angle} transform={`translate(48 45) rotate(${angle - 10})`}>
          <path d="M0 0C-34-9-19-43 0-29 19-43 33-9 0 0Z" fill={i ? "#50b765" : "#79cd52"} stroke="#287840" strokeWidth="2"/>
          <path d="M0-28C19-41 29-10 0-1" fill={i ? "#299852" : "#52b545"}/>
          <path d="M-13-18L0-11 13-18 0-6Z" fill="#cded78"/>
          <path d="M0-3V-25" stroke="#338342" strokeWidth="1.4"/>
          <path d="M-14-23Q-12-29-7-28" stroke="#e6ffa0" strokeWidth="3" fill="none"/>
        </g>
      ))}
    </>
  );
}

function Tulip() {
  return (
    <>
      <Stem d="M51 79Q45 66 51 38"/>
      <Leaf at="translate(50 75) scale(-.95 1.08) rotate(6)" />
      <Leaf at="translate(50 77) scale(.96 .88) rotate(5)" light/>
      <g transform="rotate(8 51 43)" stroke="#b9444d" strokeWidth="1.8">
        <path d="M35 36Q34 20 50 8 64 15 68 34" fill="#ff9c85"/>
        <path d="M50 52C32 52 23 34 29 13 47 17 62 34 50 52Z" fill="#ff797a"/>
        <path d="M47 52Q38 26 72 13 78 53 47 52Z" fill="#f45e70"/>
        <path d="M31 29Q45 51 67 40 52 63 35 43Z" fill="#d54361" stroke="none"/>
        <path d="M34 21L36 29M65 22L58 27" stroke="#ffd3a7" strokeWidth="4"/>
      </g>
    </>
  );
}

export function Daisy({ at }: { at: string }) {
  return (
    <g transform={at}>
      {Array.from({ length: 10 }, (_, i) => (
        <ellipse key={i} cy="-16" rx="6.8" ry="13" transform={`rotate(${i * 36})`} fill="#fffef6" stroke="#c69b56" strokeWidth="1.3"/>
      ))}
      <circle r="12" fill="#f2a62d" stroke="#bd7422" strokeWidth="1.6"/>
      <ellipse cy="-3" rx="10" ry="8" fill="#ffd447"/>
      <path d="M-6-4Q-4-7 0-7" stroke="#fff3a6" strokeWidth="3" fill="none"/>
      <path d="M4 3h.5M-2 5h.5M7-1h.5" stroke="#e68b1b" strokeWidth="2.5"/>
    </g>
  );
}

function DaisyPlant() {
  return (
    <>
      <Stem d="M51 79Q56 56 45 34M53 71Q72 66 74 51"/>
      <Leaf at="translate(50 76) scale(-.91 .74) rotate(-5)"/>
      <Leaf at="translate(54 79) scale(.78 .5) rotate(14)" light/>
      <Daisy at="translate(76 50) scale(.52)"/>
      <Daisy at="translate(43 33) rotate(11)"/>
    </>
  );
}

function Bluebells() {
  return (
    <>
      <Stem d="M51 78Q65-10 32 26M54 45Q67 19 76 38M51 59Q41 35 28 49"/>
      <Leaf at="translate(50 79) scale(.98 .78)"/>
      <Leaf at="translate(48 80) scale(-.75 .6) rotate(20)" light/>
      {["32 24", "76 36", "27 48"].map((pos, i) => (
        <g key={pos} transform={`translate(${pos}) rotate(${i === 1 ? -23 : 29}) scale(${1 - i * .1})`}>
          <path d="M-5 18Q-1 36 5 19" stroke="#da8522" strokeWidth="4"/>
          <path d="M-16 19C-7 11-16-3 0-3S8 10 16 19Q11 24 6 20 0 28-6 20-11 24-16 19" fill="#8070d4" stroke="#544499" strokeWidth="2"/>
          <path d="M-6 17Q-4-11 6 17L0 20" fill="#aa99ff"/>
          <path d="M-7 9Q-7 4-4 3" stroke="#ded5ff" strokeWidth="3"/>
        </g>
      ))}
    </>
  );
}

function Rosebush() {
  return (
    <>
      <path d="M45 80Q9 76 17 46T61 26Q83 21 83 55T45 80" fill="#236d4a"/>
      {["37 50 -1 -1", "60 49 1 -1", "43 67 -1 1", "57 68 1 1", "49 76 -.65 .65", "51 77 .7 .7"].map((v, i) => {
        const [x, y, sx, sy] = v.split(" ");
        return <Leaf key={v} at={`translate(${x} ${y}) scale(${sx} ${sy}) rotate(22)`} light={i % 3 === 1}/>;
      })}
      {["26 45", "70 48", "50 24"].map(pos => (
        <g key={pos} transform={`translate(${pos})`} stroke="#ae3151" strokeWidth="1.8">
          <path d="M0 15Q-11 20-13 10-23 3-15-6-15-16-5-15 4-23 10-14 23-12 16 2 19 12 8 12Q6 17 0 15" fill="#ff718a"/>
          <path d="M-11-4Q2-17 11-6C14 6-8 18-9 2Q-4-8 5-1T-2 5M-14-4Q-17 8 1 12M12-8Q17 7 3 12" fill="#e84769"/>
          <path d="M-9-10L-5-12M-5 0Q-3-3 1-2" stroke="#ffccba" strokeWidth="3"/>
        </g>
      ))}
    </>
  );
}

function Tree({ blooming }: { blooming: boolean }) {
  return (
    <>
      <path d="M34 83Q56 70 23 37L47 57 50 28 56 55 78 40Q47 70 67 83L52 80Z" fill="#a7653d" stroke="#76402c" strokeWidth="2"/>
      <path d="M47 77Q53 70 50 57" fill="none" stroke="#e4a464" strokeWidth="3"/>
      <path d="M48 60Q38 68 27 58C4 62-1 36 14 31Q11 11 33 13 49-7 67 13 86 9 85 29C104 39 91 66 75 59Q62 70 48 60" fill={blooming ? "#e57691" : "#44954d"} stroke={blooming ? "#aa496b" : "#307246"} strokeWidth="2"/>
      <path d="M11 41Q7 33 19 29 17 12 35 15 50-4 65 16 85 13 82 32Q94 36 88 46 78 52 67 43 51 57 37 42 20 53 11 41" fill={blooming ? "#ffb7bf" : "#80c34d"}/>
      <path d="M25 26Q26 20 33 21M42 15Q46 10 53 12M60 29l4-2M29 36l2-2" stroke={blooming ? "#ffe8cc" : "#cbeb6a"} strokeWidth="5" fill="none"/>
      {["22 38", "45 25", "70 21", "50 50", "77 45"].map(pos => blooming ? (
        <Daisy key={pos} at={`translate(${pos}) scale(.25)`}/>
      ) : (
        <g key={pos} transform={`translate(${pos})`}>
          <path d="M0 0L3-8" stroke="#734227" strokeWidth="2"/>
          <circle cy="2" r="6" fill="#ef5541" stroke="#ba432d"/>
          <circle cx="-2" r="1.7" fill="#ffbb82"/>
        </g>
      ))}
      {blooming && <path d="M8 60l3 6 5 2-5 2-3 6-2-6-5-2 5-2ZM83 5l2 5 5 2-5 2-2 6-2-6-5-2 5-2Z" fill="#ecaa28"/>}
    </>
  );
}

const stages = [null, <Seedling key="1"/>, <Clover key="2"/>, <Tulip key="3"/>, <DaisyPlant key="4"/>,
  <Bluebells key="5"/>, <Rosebush key="6"/>, <Tree key="7" blooming={false}/>, <Tree key="8" blooming/>];

export function Plant({ level }: { level: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="49" cy="85" rx="36" ry="6" fill="#a69255" opacity=".22"/>
      <path d="M21 83Q22 78 31 78 36 70 49 72 60 69 67 78 76 78 78 84 47 91 21 83" fill="#a76a44" stroke="#8a5333" strokeWidth="1.6"/>
      <path d="M29 80l5-1M37 76l4-1M61 80h3M42 83h1" stroke="#e0a566" strokeWidth="3"/>
      <path d="M16 82h1M82 80h1M29 85h1M55 84h3" stroke="#885139" strokeWidth="3"/>
      {stages[level]}
    </svg>
  );
}
