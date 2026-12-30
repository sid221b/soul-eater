import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/useReducedMotion";
import { Board, describe, Health, Risk, type BoardProps } from "./Board";
import { ENEMIES, neighbors, step } from "./model";
import { takePortraits } from "./portraits";
import { enemyAt, forecast, threats } from "./rules";
import { Stage } from "./scene/stage";
import { timeline } from "./timeline";
import s from "./dungeon.module.css";

interface Board3DProps extends BoardProps {
  /** Turns slowly with no labels, for the title screen. */
  showcase?: boolean;
}

/** The dungeon as a 3D diorama. Falls back to the flat board where WebGL is missing. */
export function Board3D({ showcase = false, ...props }: Board3DProps) {
  const { run, effects = [], beat = 0, subject = null, onInspect, onHover } = props;
  const { map } = run;
  const still = useReducedMotion();
  const [flat, setFlat] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const hovered = useRef<number | null>(null);

  const danger = threats(run);
  // Labels sit above heads, except in front of the hero, where that would cover the hero.
  const front = enemyAt(run, step(map.player, "down"));
  const playing = run.phase === "play" && !showcase;
  const selected = !subject ? null
    : "tile" in subject ? subject.tile
    : map.enemies.find(enemy => enemy.id === subject.enemy)?.pos ?? null;

  useLayoutEffect(() => {
    if (flat) return;
    try {
      stage.current = new Stage(host.current!, labels.current!, { still, showcase, onLost: () => setFlat(true) });
    } catch {
      setFlat(true);
      return;
    }
    return () => {
      stage.current?.dispose();
      stage.current = null;
    };
  }, [flat, still, showcase]);

  useLayoutEffect(() => {
    stage.current?.show({ run, effects, beat, selected, danger: [...danger.keys()].filter(pos => !enemyAt(run, pos)) });
  });

  useEffect(() => {
    // After the first frame, so the board appears without waiting for the portraits.
    const timer = setTimeout(takePortraits, 250);
    return () => clearTimeout(timer);
  }, []);

  if (flat) return <Board {...props} />;

  const hover = (pos: number | null) => {
    if (pos === hovered.current) return;
    hovered.current = pos;
    onHover?.(pos);
  };

  return (
    <div className={s.diorama} role="img" aria-label={describe(run)}
      onClick={onInspect && (event => {
        const pos = stage.current?.tileUnder(event) ?? null;
        if (pos !== null) onInspect(pos);
      })}
      onPointerMove={onHover && (event => { if (event.pointerType === "mouse") hover(stage.current?.tileUnder(event) ?? null); })}
      onPointerLeave={onHover && (() => hover(null))}>
      <div ref={host} className={s.canvas} />
      <div ref={labels} className={s.labels}>
        {playing && map.enemies.map(enemy => {
          const plan = neighbors(map.player).includes(enemy.pos) ? forecast(run, enemy) : null;
          return (
            <div key={enemy.id} data-actor={enemy.id} data-near={plan !== null} data-lift={enemy === front ? "low" : undefined}>
              <span className={enemy === front ? s.under : s.tag}>
                {plan ? <b className={s.plan}>{plan.left ? `−${plan.damage}` : "KO"}</b>
                  : enemy.kind === "slime" && <b className={s.mood} data-ready={enemy.ready}>{enemy.ready ? "!" : "z"}</b>}
                <Health hp={enemy.hp} max={ENEMIES[enemy.kind].hp} />
              </span>
            </div>
          );
        })}
        {playing && danger.has(map.player) && (
          <div data-actor={0} data-lift="low" data-near><span className={s.beside}><Risk damage={danger.get(map.player)!} /></span></div>
        )}
        {playing && neighbors(map.player).filter(pos => danger.has(pos) && !enemyAt(run, pos)).map(pos => (
          <div key={`risk-${pos}`} data-tile={pos} data-lift="0.05"><span className={s.mark}><Risk damage={danger.get(pos)!} /></span></div>
        ))}
        {timeline(effects).floats.map(({ tile, text, tone, at }, i) => (
          <div key={`${beat}-${i}`} data-tile={tile} data-lift="0.75">
            <span className={s.rise} data-tone={tone} style={{ animationDelay: `${at * 1000}ms` }}>{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
