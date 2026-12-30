"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, Sprig } from "./Artwork";
import { Board, type Effect } from "./Board";
import { gameOver, legal, newGarden, play, PLANTS, undo, type Game } from "./game";
import { Meadow } from "./Meadow";
import { BookButton, Collection, Dialog, Goals, Instructions, Stats } from "./Panels";
import { restore, SAVE_KEY } from "./save";
import { useGardenSound } from "./useGardenSound";
import s from "./garden.module.css";

const titles = {
  help: "How to play",
  settings: "Settings",
  restart: "New garden?",
  book: "Plant book",
  over: "Garden complete",
};

const preferences = [
  ["sound", "Sound effects"],
  ["numbers", "Show plant levels"],
  ["motion", "Plant animations"],
] as const;

function seed() {
  return Math.floor(Math.random() * 2 ** 32);
}

export function MergeGarden() {
  const [game, setGame] = useState(() => newGarden(0));
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [panel, setPanel] = useState<keyof typeof titles | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [effect, setEffect] = useState<Effect | null>(null);
  const { current, settings } = game;
  const sound = useGardenSound(settings.sound);
  const over = gameOver(current.board);

  useEffect(() => {
    let saved: Game | null = null;
    try {
      saved = restore(localStorage.getItem(SAVE_KEY));
    } catch {
      setSaveError(true);
    }
    const initial = saved ?? newGarden(seed());
    setGame(initial);
    if (gameOver(initial.current.board)) setPanel("over");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(game));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [ready, game]);

  function reset(action: "undo" | "start") {
    sound(action);
    setSelected(null);
    setEffect(null);
    setPanel(null);
    setGame(action === "undo" ? undo(game) : newGarden(seed(), game));
  }

  function pick(index: number | null) {
    if (!ready) return;
    if (over) return setPanel("over");
    if (index === null || index === selected) return setSelected(null);
    if (selected !== null) {
      const turn = play(game, selected, index);
      if (turn) {
        setGame(turn.game);
        setEffect({ to: index, spawned: turn.spawned, points: turn.points, bonus: turn.bonus });
        setSelected(null);
        const next = turn.game.current;
        if (gameOver(next.board)) {
          sound("over");
          setPanel("over");
        } else if (turn.bonus || next.discovered > current.discovered) {
          sound("reward");
        } else {
          sound(turn.points ? "merge" : "move");
        }
        return;
      }
    }
    if (current.board[index]) {
      sound("select");
      setSelected(index);
    }
  }

  let hint = "Tap a plant, then a neighboring tile to move or merge.";
  if (effect?.bonus) hint = `Goal complete! +${effect.bonus} bonus points.`;
  if (game.undo && current.discovered > game.undo.discovered) {
    hint = `Discovered ${PLANTS[current.discovered - 1]}!${effect?.bonus ? ` +${effect.bonus} goal bonus.` : " See your plant book."}`;
  }
  if (selected !== null) {
    const plant = PLANTS[current.board[selected]! - 1];
    hint = current.board.some((_, i) => legal(current.board, selected, i))
      ? `${plant} selected. Choose a highlighted tile.`
      : `${plant} is blocked. Choose another plant.`;
  }
  if (over) hint = "No moves left. Undo a turn or start a new garden.";

  return (
    <main className={s.page} data-motion={settings.motion}>
      <Meadow/>
      <div className={s.wrap}>
        <header className={s.header}>
          <Link href="/#games" aria-label="All games" className={s.back}><Icon name="back"/><span>All games</span></Link>
          <h1><Sprig/>Merge Garden<Sprig/></h1>
          <div>
            <button className={s.round} onClick={() => setPanel("help")} aria-label="How to play"><Icon name="help"/></button>
            <button className={s.round} onClick={() => setPanel("settings")} aria-label="Settings"><Icon name="settings"/></button>
          </div>
        </header>
        <p className={s.hint} aria-live="polite" id="garden-hint">{hint}</p>
        <div className={s.layout}>
          <Board game={game} selected={selected} onPick={pick} effect={effect}/>
          <Stats garden={current}/>
          <Goals garden={current}/>
          <BookButton count={current.discovered} open={() => setPanel("book")}/>
          <div className={s.actions}>
            <button disabled={!game.undo} onClick={() => reset("undo")}><Icon name="undo"/>Undo</button>
            <button className={s.primary} disabled={!ready} onClick={() => setPanel("restart")}><Icon name="reset"/>New garden</button>
          </div>
        </div>
        {saveError && <p role="alert" className={s.error}>Browser storage unavailable. This garden won’t be saved.</p>}
      </div>
      {panel && (
        <Dialog title={titles[panel]} close={() => setPanel(null)}>
          {panel === "help" && <Instructions/>}
          {panel === "book" && <Collection count={current.discovered}/>}
          {panel === "settings" && (
            <>
              {preferences.map(([key, label]) => (
                <label key={key} className={s.switch}>
                  {label}
                  <input type="checkbox" checked={settings[key]} onChange={event => setGame({
                    ...game, settings: { ...settings, [key]: event.target.checked },
                  })}/>
                </label>
              ))}
              <p>Progress is saved in this browser. Animations also respect your device’s reduced motion setting.</p>
            </>
          )}
          {(panel === "restart" || panel === "over") && (
            <>
              <p>{panel === "over"
                ? `No moves remain. You scored ${current.score} points!`
                : "Start over with a fresh board and a score of zero?"} Your best score, plant book and goals will carry over.</p>
              <div className={s.actions}>
                {panel === "over" && game.undo
                  ? <button onClick={() => reset("undo")}>Undo</button>
                  : <button onClick={() => setPanel(null)}>Cancel</button>}
                <button className={s.primary} onClick={() => reset("start")}>New garden</button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </main>
  );
}
