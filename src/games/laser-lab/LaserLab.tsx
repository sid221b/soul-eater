"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Piece } from "./Artwork";
import { Board } from "./Board";
import { initial, play, position, restore, selectLevel, stars, storageKey, type Progress } from "./game";
import { Icon, Logo, Stars } from "./icons";
import { levels } from "./levels";
import { solve, type Tile } from "./optics";
import styles from "./lab.module.css";

const pad = (n: number) => String(n).padStart(2, "0");
const moveText = (n: number) => `${n} ${n === 1 ? "move" : "moves"}`;
const components: [Tile, string][] = [
  [">", "Emitter"], ["T", "Target"], ["/", "Mirror"], ["A", "Fixed mirror"], ["#", "Wall"],
];

function Legend({ walls }: { walls: boolean }) {
  return (
    <section className={styles.legend}>
      <h3 className={styles.label}>Components</h3>
      <ul>
        {components.map(([tile, label]) => (tile !== "#" || walls) && (
          <li key={tile}>
            <svg width="36" height="36" viewBox="-50 -50 100 100" aria-hidden="true">
              <Piece tile={tile} />
            </svg>
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LevelPicker({ game, choose }: { game: Progress; choose: (level: number) => void }) {
  const total = game.best.reduce((sum, moves, i) => sum + stars(moves, levels[i]!.minimum), 0);
  return (
    <>
      <p>{game.best.length} of {levels.length} solved · {total} of {levels.length * 3} stars</p>
      <div className={styles.picker}>
        {levels.map(({ name, minimum }, i) => {
          const best = game.best[i];
          const locked = i > game.best.length;
          const moves = game.runs[i]?.length;
          const summary = best ? `Best: ${moveText(best)}` : moves ? `${moveText(moves)} in progress` : "Unplayed";
          const label = `${pad(i + 1)}. ${name} — ${locked ? "Locked" : summary}`;
          return (
            <button key={name} disabled={locked} aria-current={i === game.current} title={label}
              aria-label={label} onClick={() => choose(i)}>
              {pad(i + 1)}
              {locked ? <Icon name="lock" size={15} /> : <Stars count={best ? stars(best, minimum) : 0} />}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function LaserLab() {
  const [game, setGame] = useState(initial);
  const [storageIssue, setStorageIssue] = useState(false);
  const [hint, setHint] = useState<number | null>(null);
  const [panel, setPanel] = useState<"Levels" | "How to play">("Levels");
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const { current, best, sound, glow } = game;
  const { board, beam, name, minimum, mask, moves, won } = position(game);
  const last = current === levels.length - 1;

  useEffect(() => {
    try {
      setGame(restore(window.localStorage.getItem(storageKey)));
    } catch {
      setStorageIssue(true);
    }
    return () => { void audio.current?.close(); };
  }, []);

  function save(next: Progress) {
    setGame(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageIssue(false);
    } catch {
      setStorageIssue(true);
    }
  }

  function chime(notes: number[]) {
    try {
      const context = audio.current ??= new AudioContext();
      if (context.state === "suspended") void context.resume();
      notes.forEach((frequency, i) => {
        const start = context.currentTime + i * 0.095;
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.065, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);
        tone.connect(gain).connect(context.destination);
        tone.start(start);
        tone.stop(start + 0.27);
      });
    } catch {
      // Audio is optional on browsers without Web Audio support.
    }
  }

  function act(action: number | "reset" | "undo") {
    const next = play(game, action);
    setHint(null);
    save(next);
    if (sound) chime(position(next).won ? [523, 659, 784, 1047] : [typeof action === "number" ? 740 : 380]);
  }

  function open(panel: "Levels" | "How to play") {
    setPanel(panel);
    dialog.current?.showModal();
  }

  function choose(index: number) {
    setHint(null);
    save(selectLevel(game, index));
    dialog.current?.close();
  }

  const status = won ? `Solved in ${moveText(moves)}. Best: ${moveText(best[current]!)}.`
    : hint !== null ? `Rotate the highlighted mirror in row ${Math.floor(hint / board.width) + 1}, column ${hint % board.width + 1}.`
    : beam.end === "loop" ? "The beam is looping. Turn a mirror on its path."
    : current === 10 ? "Locked mirrors reflect the beam, but you can’t rotate them."
    : current === 5 ? "Walls block the beam. Find a way around them."
    : "Rotate the mirrors to guide the laser into the target.";

  return (
    <main className={styles.lab}>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link href="/#games" className={styles.iconButton} aria-label="All games" title="All games">
            <Icon name="back" />
          </Link>
          <Logo />
          <button className={styles.levelButton} onClick={() => open("Levels")} aria-label="Levels">
            <Icon name="levels" size={17} /><span>Levels</span>
          </button>
          <button className={styles.iconButton} aria-pressed={sound} aria-label="Sound" title={sound ? "Mute" : "Enable sound"}
            onClick={() => { save({ ...game, sound: !sound }); if (!sound) chime([660]); }}>
            <Icon name={sound ? "sound" : "mute"} />
          </button>
          <button className={styles.iconButton} onClick={() => open("How to play")} aria-label="How to play" title="How to play">
            <Icon name="help" size={22} />
          </button>
        </div>
      </header>

      <div className={styles.workspace}>
        <div className={styles.stage}>
          <Board key={current} board={board} mask={mask} beam={beam} glow={glow} hint={hint} rotate={act} />
          <div className={styles.keys} aria-hidden="true">
            <span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd></span> Navigate
            <span><kbd>Enter</kbd> / <kbd>Space</kbd></span> Rotate
          </div>
        </div>
        <div className={styles.console}>
          <div className={styles.intro}>
            <div className={styles.level}>
              <span className={styles.label}>Level {pad(current + 1)} <span>/ {levels.length}</span></span>
              <div className={styles.progress} aria-hidden="true">
                {levels.map((level, i) => <i key={level.name} data-lit={i <= current} />)}
              </div>
            </div>
            <div aria-live="polite" aria-atomic="true">
              <h2 data-won={won}>{won ? last ? "Lab complete!" : "Level clear!" : name}</h2>
              <p data-hint={hint !== null}>{status}</p>
            </div>
          </div>

          <div className={styles.tools}>
            <div className={styles.stats}>
              <div><strong>{moves}</strong><span>Moves</span></div>
              <div>
                <Stars count={won ? stars(moves, minimum) : 3} />
                <span>{won ? `${stars(moves, minimum)} of 3 stars` : `Goal: ${moveText(minimum)}`}</span>
              </div>
            </div>
            <div className={styles.actions}>
              <button disabled={!moves} onClick={() => act("undo")}><Icon name="undo" />Undo</button>
              <button onClick={() => act("reset")}><Icon name="reset" size={18} />{won ? "Replay" : "Reset Level"}</button>
              {won ? (
                <button className={styles.primary} onClick={() => last ? open("Levels") : choose(current + 1)}>
                  {last ? "View levels" : "Next level"} <Icon name="next" />
                </button>
              ) : (
                <button className={styles.primary} aria-pressed={hint !== null}
                  onClick={() => setHint(hint !== null ? null : solve(board, mask)?.[0] ?? null)}>
                  <Icon name="hint" />{hint === null ? "Show Hint" : "Hide Hint"}
                </button>
              )}
            </div>
            {storageIssue && <p role="alert">Saving unavailable. Progress will last for this session only.</p>}
          </div>
          <Legend walls={board.tiles.includes("#")} />
        </div>
      </div>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="lab-dialog-title">
        <div className={styles.dialogTop}>
          <h2 id="lab-dialog-title">{panel}</h2>
          <button className={styles.iconButton} aria-label="Close" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </div>
        {panel === "Levels" ? <LevelPicker game={game} choose={choose} /> : (
          <>
            <p>Guide the red beam into the green target. Click or tap a mirror to turn it 90°. Each turn counts as one move.</p>
            <p>Use the arrow keys to navigate and Enter or Space to rotate. Locked mirrors reflect but can’t turn. Walls stop the beam.</p>
            <p>Match the goal for three stars. One or two extra moves earn two stars. Any other solution earns one. Hints cost no moves.</p>
            <label className={styles.setting}>
              Beam glow
              <input type="checkbox" checked={glow} onChange={() => save({ ...game, glow: !glow })} />
            </label>
          </>
        )}
      </dialog>
    </main>
  );
}
