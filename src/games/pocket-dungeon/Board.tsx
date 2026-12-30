import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { Art, Terrain, type ArtName } from "./Art";
import { DIRS, ENEMIES, neighbors, SIZE, step, VECTORS, type Dir, type Enemy } from "./model";
import { enemyAt, forecast, threats, type Effect, type Run } from "./rules";
import s from "./dungeon.module.css";

export type Subject = { enemy: number } | { tile: number };

/** What was tapped: enemies are followed as they move, anything else stays a tile. */
export function subjectAt(run: Run, pos: number): Subject {
  const enemy = enemyAt(run, pos);
  return enemy ? { enemy: enemy.id } : { tile: pos };
}

const place = (pos: number): CSSProperties => ({
  transform: `translate(${pos % SIZE * 100}%, ${Math.floor(pos / SIZE) * 100}%)`,
});

export function Risk({ damage }: { damage: number }) {
  return <b className={s.risk} data-blocked={damage === 0}>{damage ? `−${damage}` : "Block"}</b>;
}

export function Marks({ damage }: { damage?: number }) {
  return (
    <>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M3 10V3h7M22 3h7v7M29 22v7h-7M10 29H3v-7" fill="none" stroke="#15191a" strokeWidth="5" />
        <path d="M3 10V3h7M22 3h7v7M29 22v7h-7M10 29H3v-7" fill="none" stroke="#ff5b3d" strokeWidth="2.600" />
      </svg>
      {damage !== undefined && <Risk damage={damage} />}
    </>
  );
}

export function enemyArt(enemy: Pick<Enemy, "kind" | "ready">): ArtName {
  return enemy.kind === "slime" && !enemy.ready ? "slimeRest" : enemy.kind;
}

export function Health({ hp, max }: { hp: number; max: number }) {
  return (
    <span className={s.pips} aria-hidden="true">
      {Array.from({ length: max }, (_, i) => <i key={i} data-full={i < hp} />)}
    </span>
  );
}

export function describe(run: Run): string {
  const { map } = run;
  const danger = threats(run);
  const around = DIRS.map(dir => {
    const pos = step(map.player, dir);
    const enemy = enemyAt(run, pos);
    const thing = pos === -1 || map.walls[pos] ? "wall"
      : enemy ? `${ENEMIES[enemy.kind].name}, ${enemy.hp} health`
      : pos === map.exit ? run.hasKey ? "open gate" : "locked gate"
      : map.items.find(item => item.pos === pos)?.kind ?? "floor";
    return `${dir}: ${thing}${danger.has(pos) && !enemy ? ` in danger of ${danger.get(pos)} damage` : ""}`;
  });
  const where = (pos: number) => `row ${Math.floor(pos / SIZE) + 1}, column ${pos % SIZE + 1}`;
  const key = map.items.find(item => item.kind === "key");
  return `Dungeon floor ${run.floor}. You are at ${where(map.player)}. ${around.join(". ")}. ` +
    `${key ? `Key at ${where(key.pos)}. ` : ""}Gate at ${where(map.exit)}.`;
}

export interface BoardProps {
  run: Run;
  effects?: Effect[];
  /** Changes on every action, which restarts the one-shot animations. */
  beat?: number;
  subject?: Subject | null;
  onInspect?: (pos: number) => void;
  onHover?: (pos: number | null) => void;
}

export function Board({ run, effects = [], beat = 0, subject = null, onInspect, onHover }: BoardProps) {
  const { map } = run;
  const danger = threats(run);
  const reach = new Set(neighbors(map.player));
  const strike = (by: "player" | number) => effects.find(e => e.type === "strike" && e.by === by) as { dir: Dir } | undefined;
  const lunge = (dir?: Dir) => dir && ({ "--dx": VECTORS[dir][0], "--dy": VECTORS[dir][1] } as CSSProperties);
  const selected = !subject ? null
    : "tile" in subject ? subject.tile
    : map.enemies.find(enemy => enemy.id === subject.enemy)?.pos ?? null;

  const locate = (event: MouseEvent<HTMLElement> | PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(SIZE - 1, Math.max(0, Math.floor(n * SIZE)));
    return clamp((event.clientY - box.top) / box.height) * SIZE + clamp((event.clientX - box.left) / box.width);
  };

  const standing = map.enemies.map(enemy => enemy.pos).concat(map.player);
  const playerStrike = strike("player")?.dir;
  return (
    <div className={s.frame}>
      <div key={`${run.seed}-${run.floor}`} className={s.board} role="img" aria-label={describe(run)}
        onClick={onInspect && (event => onInspect(locate(event)))}
        onPointerMove={onHover && (event => { if (event.pointerType === "mouse") onHover(locate(event)); })}
        onPointerLeave={onHover && (() => onHover(null))}>
        <Terrain walls={map.walls} />
        {run.phase === "play" && [...danger].filter(([pos]) => !enemyAt(run, pos)).map(([pos, damage]) => (
          <div key={pos} className={s.danger} style={place(pos)}>
            <Marks damage={reach.has(pos) ? damage : undefined} />
          </div>
        ))}
        <div className={`${s.cell} ${run.hasKey ? s.beacon : ""}`} style={place(map.exit)}>
          <Art name={run.hasKey ? "open" : "locked"} flat />
        </div>
        {map.items.map(item => (
          <div key={item.pos} className={s.cell} data-item={item.kind} data-covered={standing.includes(item.pos)} style={place(item.pos)}>
            <Art name={item.kind} flat />
          </div>
        ))}
        {map.enemies.map(enemy => {
          const dir = strike(enemy.id)?.dir;
          const plan = run.phase === "play" && neighbors(map.player).includes(enemy.pos) ? forecast(run, enemy) : null;
          return (
            <div key={enemy.id} className={`${s.cell} ${s.actor}`} style={place(enemy.pos)}>
              <span key={dir ? beat : 0} className={dir ? s.lunge : undefined} style={lunge(dir)}>
                <Art name={enemyArt(enemy)} flat />
              </span>
              <Health hp={enemy.hp} max={ENEMIES[enemy.kind].hp} />
              {plan ? <b className={s.plan}>{plan.left ? `−${plan.damage}` : "KO"}</b>
                : enemy.kind === "slime" && <b className={s.mood} data-ready={enemy.ready}>{enemy.ready ? "!" : "z"}</b>}
            </div>
          );
        })}
        <div className={`${s.cell} ${s.actor}`} data-hero data-fallen={run.phase === "dead"} style={place(map.player)}>
          <span key={playerStrike ? beat : 0} className={playerStrike ? s.lunge : undefined} style={lunge(playerStrike)}>
            <Art name="hero" flat />
          </span>
          {run.phase === "play" && danger.has(map.player) && <Risk damage={danger.get(map.player)!} />}
        </div>
        {selected !== null && <div className={s.selected} style={place(selected)} />}
        {effects.map((effect, i) => effect.type === "float" && (
          <div key={`${beat}-${i}`} className={s.float} data-tone={effect.tone} style={place(effect.at)}>
            <b style={{ animationDelay: `${effects.slice(0, i).filter(e => e.type === "float" && e.at === effect.at).length * 260}ms` }}>
              {effect.text}
            </b>
          </div>
        ))}
      </div>
    </div>
  );
}
