import { useEffect, useRef, type ReactNode } from "react";
import { Book, Cup, Icon, Star } from "./Artwork";
import { MAX_LEVEL, mergeValue, objective, PLANTS, TRACKS, type Garden } from "./game";
import { Plant } from "./Plants";
import s from "./garden.module.css";

export function Stats({ garden }: { garden: Garden }) {
  return (
    <div className={s.stats}>
      <div><Star/><span>Score<strong>{garden.score.toLocaleString("en-US")}</strong></span></div>
      <div><Cup/><span>Best<strong>{garden.best.toLocaleString("en-US")}</strong></span></div>
    </div>
  );
}

export function Goals({ garden }: { garden: Garden }) {
  return (
    <section className={s.goals} aria-labelledby="goals-heading">
      <h2 id="goals-heading"><Icon name="flag"/>Garden goals</h2>
      {TRACKS.map(track => {
        const { progress, tier } = garden.goals[track];
        const { target, label, level, reward } = objective(track, tier);
        return (
          <div className={s.goal} key={track} title={`Reward: +${reward} points`}>
            <div data-track={track}>
              {track === "points" ? <Star/> : <Plant level={level || 1}/>}
            </div>
            <div>
              <div className={s.label}>{label}<span>{progress}/{target}</span></div>
              <progress aria-label={label} value={progress} max={target}/>
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function BookButton({ count, open }: { count: number; open: () => void }) {
  return (
    <button type="button" className={s.bookButton} onClick={open}>
      <Book/>
      <span><strong>Plant book</strong>{count} of {MAX_LEVEL} discovered</span>
      <Icon name="next"/>
    </button>
  );
}

export function Collection({ count }: { count: number }) {
  return (
    <>
      <p>{count} of {MAX_LEVEL} discovered. Merge a matching pair to grow the next plant.</p>
      <ol className={s.collection}>
        {PLANTS.map((plant, i) => (
          <li key={plant} data-locked={i >= count}>
            <div><Plant level={i + 1}/>{i >= count && <Icon name="lock"/>}</div>
            <strong>{i < count ? plant : "Undiscovered"}</strong>
            <span>Lv. {i + 1}{i > 0 && i < count && ` · ${mergeValue(i + 1)} pts`}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

export function Instructions() {
  return (
    <>
      <div className={s.example}><Plant level={1}/>+<Plant level={1}/>=<Plant level={2}/></div>
      <p>Tap a plant, then a highlighted tile directly above, below, left or right. Move into a space or merge a matching pair. Tap the selected plant again to cancel.</p>
      <p>Every valid turn adds a seedling. Merging keeps the same number of spaces open. Level {MAX_LEVEL} trees can move but can’t merge.</p>
      <p>Merges earn points. Complete goals for bonuses, which don’t count toward point goals. Your book and goals carry over to new gardens.</p>
      <p>When no moves remain, undo the last turn or start a new garden.</p>
      <p><b>Keyboard:</b> Tab to the board, use the arrow keys to navigate, Enter or Space to choose, and Escape to cancel.</p>
    </>
  );
}

export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="garden-dialog"
      className={s.dialog}
      onCancel={close}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
    >
      <div>
        <button className={s.round} aria-label="Close" onClick={close}><Icon name="close"/></button>
        <h2 id="garden-dialog">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
