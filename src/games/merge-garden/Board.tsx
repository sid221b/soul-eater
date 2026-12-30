import { useRef, useState, type KeyboardEvent } from "react";
import { adjacent, legal, MAX_LEVEL, PLANTS, SIZE, type Game } from "./game";
import { Plant } from "./Plants";
import s from "./garden.module.css";

export type Effect = { to: number; spawned: number; points: number; bonus: number };

type Props = {
  game: Game;
  selected: number | null;
  effect: Effect | null;
  onPick: (index: number | null) => void;
};

export function Board({ game, selected, effect, onPick }: Props) {
  const { board } = game.current;
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const [cursor, setCursor] = useState(0);

  function navigate(event: KeyboardEvent, index: number) {
    if (event.key === "Escape") return onPick(null);
    const delta: Record<string, number> = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 };
    const offset = delta[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    if (adjacent(index, index + offset)) cells.current[index + offset]?.focus();
  }

  return (
    <div className={s.board} role="group" aria-label="Garden, five rows by five columns" aria-describedby="garden-hint">
      {board.map((level, i) => {
        const valid = selected !== null && legal(board, selected, i);
        const action = valid ? (level ? "merge" : "move") : undefined;
        const name = level ? `${PLANTS[level - 1]}, level ${level}${level === MAX_LEVEL ? ", maximum" : ""}` : "Empty";
        const animation = effect?.spawned === i ? s.spawn
          : effect?.to === i ? (effect.points ? s.merge : s.arrive) : undefined;
        return (
          <button
            type="button"
            key={i}
            ref={element => { cells.current[i] = element; }}
            tabIndex={cursor === i ? 0 : -1}
            onFocus={() => setCursor(i)}
            onKeyDown={event => navigate(event, i)}
            onClick={() => { setCursor(i); onPick(i); }}
            className={s.cell}
            data-level={level}
            data-action={action}
            aria-label={`Row ${1 + Math.floor(i / SIZE)}, column ${1 + i % SIZE}: ${name}${action ? `, ${action} here` : ""}`}
            aria-pressed={selected === i}
          >
            {level > 0 && (
              <>
                <span className={`${s.plant} ${animation ?? ""}`} key={animation ? game.current.rng : "still"}>
                  <Plant level={level}/>
                </span>
                {game.settings.numbers && <span className={s.number}>{level}</span>}
              </>
            )}
            {effect?.to === i && effect.points > 0 && (
              <span aria-hidden="true" key={game.current.rng} className={s.gain}>+{effect.points + effect.bonus}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
