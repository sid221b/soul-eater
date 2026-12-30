"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Art, Icon, Wordmark } from "./Art";
import { subjectAt, type Subject } from "./Board";
import { Board3D } from "./Board3D";
import { buildFloor } from "./floors";
import { FLOORS, type Dir } from "./model";
import { Dialog, Foes, Inspect, Log, Status, Tutorial, Upgrades } from "./Panels";
import { act, CHARM_HEAL, choose, newRun, stats, type Action, type Effect, type Run, type UpgradeId } from "./rules";
import { EMPTY_SAVE, record, restore, SAVE_KEY, type SaveFile } from "./save";
import { useDungeonSound } from "./sound";
import s from "./dungeon.module.css";

const KEYS: Record<string, Action> = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  Space: "wait", Period: "wait", KeyQ: "potion", KeyE: "charm",
};

const PAD: { dir: Dir; label: string }[] = [
  { dir: "up", label: "Move up" }, { dir: "left", label: "Move left" },
  { dir: "down", label: "Move down" }, { dir: "right", label: "Move right" },
];

/** A real generated floor, so the title always matches the game. */
const SHOWCASE: Run = { ...newRun(8), floor: 3, map: buildFloor(8, 3), hasKey: true };

interface Beat {
  count: number;
  effects: Effect[];
  notice?: string;
}

export function PocketDungeon() {
  const [save, setSave] = useState<SaveFile>(EMPTY_SAVE);
  const [run, setRun] = useState<Run | null>(null);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  const [dialog, setDialog] = useState<"tutorial" | "confirm" | null>(null);
  const [beat, setBeat] = useState<Beat>({ count: 0, effects: [] });
  const [picked, setPicked] = useState<Subject | null>(null);
  const [hovered, setHovered] = useState<Subject | null>(null);
  // Input reads these, so two fast key presses never act on the same stale turn.
  const live = useRef<{ run: Run | null; save: SaveFile }>({ run: null, save: EMPTY_SAVE });
  const stage = useRef<HTMLDivElement>(null);
  const sound = useDungeonSound(save.sound);

  useEffect(() => {
    try {
      const { save, damaged } = restore(localStorage.getItem(SAVE_KEY));
      live.current.save = save;
      setSave(save);
      if (damaged) setWarning("Your saved run could not be read, so it can’t be continued.");
    } catch {
      setWarning("Browser storage is unavailable. Runs won’t be saved.");
    }
    setReady(true);
  }, []);

  function store(next: SaveFile) {
    live.current.save = next;
    setSave(next);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
      setWarning("");
    } catch {
      setWarning("Browser storage is unavailable. This run won’t be saved.");
    }
  }

  /** Shows a new state and saves it in the same step, before any other input can arrive. */
  function commit(next: Run, effects: Effect[] = []) {
    live.current.run = next;
    setRun(next);
    setBeat(old => ({ count: old.count + 1, effects }));
    store(record(live.current.save, next));
  }

  function perform(action: Action) {
    const current = live.current.run;
    if (!current || current.phase !== "play" || dialog) return;
    const { run: next, effects, notice } = act(current, action);
    sound(effects);
    if (next === current) setBeat(old => ({ count: old.count + 1, effects, notice }));
    else commit(next, effects);
  }

  function enter(next: Run) {
    setPicked(null);
    setHovered(null);
    commit(next);
    requestAnimationFrame(() => stage.current?.focus());
  }

  function start() {
    sound("start");
    enter(newRun(Math.floor(Math.random() * 2 ** 32)));
    setDialog(live.current.save.tutorialSeen ? null : "tutorial");
  }

  function show(next: "tutorial" | "confirm" | null) {
    sound("tap");
    setDialog(next);
  }

  function pick(next: Subject) {
    sound("tap");
    setPicked(JSON.stringify(picked) === JSON.stringify(next) ? null : next);
  }

  function toggleSound() {
    const on = !live.current.save.sound;
    sound("key", on); // Turning sound on answers with a chime. Turning it off is silent.
    store({ ...live.current.save, sound: on });
  }

  function closeTutorial() {
    show(null);
    if (!live.current.save.tutorialSeen) store({ ...live.current.save, tutorialSeen: true });
    requestAnimationFrame(() => stage.current?.focus());
  }

  function leave() {
    sound("tap");
    live.current.run = null;
    setRun(null);
  }

  function cycle() {
    const enemies = live.current.run?.map.enemies ?? [];
    if (!enemies.length) return;
    sound("tap");
    setPicked(old => {
      const index = enemies.findIndex(e => old && "enemy" in old && e.id === old.enemy);
      return { enemy: enemies[(index + 1) % enemies.length]!.id };
    });
  }

  const handler = useRef<(event: KeyboardEvent) => void>(() => {});
  handler.current = event => {
    const button = event.target instanceof Element && event.target.closest("button, a");
    const press = event.code === "Space" || event.code === "Enter";
    // A held key must never repeat an action, including on a focused on-screen button.
    if (button && press) {
      if (event.repeat) event.preventDefault();
      return;
    }
    if (!run || dialog || run.phase !== "play" || event.metaKey || event.ctrlKey || event.altKey) return;
    const action = KEYS[event.code];
    if (action) {
      event.preventDefault();
      if (!event.repeat) perform(action);
    } else if (event.code === "KeyI" && !event.repeat) {
      cycle();
    } else if (event.code === "Escape") {
      setPicked(null);
    }
  };

  useEffect(() => {
    // Some platforms resend keydown without the repeat flag, so held keys are tracked too.
    const held = new Set<string>();
    const down = (event: KeyboardEvent) => {
      if (held.has(event.code) && !event.repeat) {
        event.preventDefault();
        return;
      }
      held.add(event.code);
      handler.current(event);
    };
    const up = (event: KeyboardEvent) => {
      // macOS drops keyup for other keys while Command is held.
      if (event.key === "Meta") held.clear();
      else held.delete(event.code);
    };
    const clear = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);

  const tutorial = dialog === "tutorial" && <Tutorial close={closeTutorial} onTurn={() => sound("tap")} />;
  // Clicking these leaves focus on the board, so Space still waits instead of pressing them again.
  const keepFocus = { onMouseDown: (event: React.MouseEvent) => event.preventDefault() };
  const soundLabel = save.sound ? "Mute sound" : "Turn sound on";
  const soundButton = (
    <button className={s.icon} onClick={toggleSound} aria-label={soundLabel} title={soundLabel} {...keepFocus}>
      <Icon name={save.sound ? "sound" : "mute"} />
    </button>
  );

  if (!run) {
    return (
      <main className={s.page}>
        <header className={s.header}>
          <Link href="/#games" className={s.back}><Icon name="left" /><span>All games</span></Link>
          {soundButton}
        </header>
        <div className={s.title}>
          <div>
            <h1 aria-label="Pocket Dungeon"><Wordmark lines={["POCKET", "DUNGEON"]} /></h1>
            <p>Five floors, one key each. Every step you take, the dungeon takes one too.</p>
            <div className={s.choices}>
              {save.run && (
                <button className={s.primary} onClick={() => { sound("start"); enter(save.run!); }}>
                  Continue Run
                  <small>Floor {save.run.floor}, {save.run.hp}/{stats(save.run).maxHp} health</small>
                </button>
              )}
              <button className={save.run ? s.button : s.primary} disabled={!ready}
                onClick={() => save.run ? show("confirm") : start()}>New Run</button>
              <button className={s.button} onClick={() => show("tutorial")}>How to play</button>
            </div>
            {(save.wins > 0 || save.bestGems > 0) && (
              <p className={s.records}><Art name="gem" />Best haul {save.bestGems} · Escapes {save.wins}</p>
            )}
            {warning && <p role="alert" className={s.warning}>{warning}</p>}
          </div>
          <div className={s.showcase} aria-hidden="true"><Board3D run={SHOWCASE} showcase /></div>
        </div>
        {tutorial}
        {dialog === "confirm" && save.run && (
          <Dialog title="Start a new run?" close={() => show(null)}>
            <p>This replaces your saved run on floor {save.run.floor}. Your records are kept.</p>
            <footer>
              <button className={s.button} onClick={() => show(null)}>Cancel</button>
              <button className={s.primary} onClick={start}>New Run</button>
            </footer>
          </Dialog>
        )}
      </main>
    );
  }

  const { maxHp, potionHeal } = stats(run);
  const full = run.hp === maxHp;
  const over = run.phase === "won" || run.phase === "dead";

  return (
    <main className={s.page}>
      <header className={s.header}>
        <Link href="/#games" className={s.back} aria-label="All games"><Icon name="left" /><span>All games</span></Link>
        <h1 aria-label="Pocket Dungeon"><Wordmark lines={["POCKET DUNGEON"]} /></h1>
        <div>
          {soundButton}
          <button className={s.icon} onClick={() => show("tutorial")} aria-label="How to play" title="How to play"><Icon name="help" /></button>
          <button className={s.icon} onClick={leave} aria-label="Menu. Your run is saved." title="Menu (your run is saved)"><Icon name="menu" /></button>
        </div>
      </header>

      <div className={s.game}>
        <Status run={run} />
        <div className={s.stage} ref={stage} tabIndex={-1}>
          <Board3D run={run} effects={beat.effects} beat={beat.count} subject={hovered ?? picked}
            onHover={pos => setHovered(pos === null ? null : subjectAt(run, pos))}
            onInspect={pos => pick(subjectAt(run, pos))} />
          {warning && <p role="alert" className={s.warning}>{warning}</p>}
        </div>
        <Inspect run={run} subject={hovered ?? picked} />
        <Foes run={run} subject={picked} pick={id => pick({ enemy: id })} />
        <section className={s.controls} aria-label="Controls">
          {PAD.map(({ dir, label }) => (
            <button key={dir} data-key={dir} aria-label={label} onClick={() => perform(dir)} {...keepFocus}><Icon name={dir} /></button>
          ))}
          <button data-key="wait" onClick={() => perform("wait")} {...keepFocus}><Icon name="wait" />Wait</button>
          <button data-key="potion" disabled={!run.potions || full} onClick={() => perform("potion")} {...keepFocus}
            aria-label={`Drink potion, heals ${potionHeal}, ${run.potions} left`} title="Drink potion (Q). Uses a turn">
            <Art name="potion" /><span>+{potionHeal}</span><b>{run.potions}</b>
          </button>
          {run.upgrades.includes("charm") && <button data-key="charm" disabled={!run.charms || full} onClick={() => perform("charm")} {...keepFocus}
            aria-label={`Use mending charm, heals ${CHARM_HEAL}, ${run.charms} left`} title="Use charm (E). Uses no turn">
            <Art name="charm" /><span>+{CHARM_HEAL}</span><b>{run.charms}</b>
          </button>}
        </section>
        <Log log={run.log} notice={beat.notice} />
      </div>

      {tutorial}
      {run.phase === "upgrade" && <Upgrades run={run} pick={(id: UpgradeId) => { sound("upgrade"); enter(choose(run, id)); }} />}
      {over && (
        <Dialog title={run.phase === "won" ? "You escaped!" : `You fell on floor ${run.floor}`}>
          <div className={s.result}>
            <Art name={run.phase === "won" ? "open" : "skeleton"} />
            <p>
              {run.phase === "won"
                ? `All ${FLOORS} floors cleared in ${run.turn} turns.`
                : `${run.log[0]!.parts.filter(part => part.tone === "hurt").map(part => part.text).join(" ")} Turns survived: ${run.turn}.`}
            </p>
          </div>
          <p className={s.records}>
            <Art name="gem" />{run.gems} gems{save.bestGems > 0 && (run.gems >= save.bestGems ? ", your best haul" : ` · Best haul ${save.bestGems}`)}
          </p>
          <footer>
            <button className={s.button} onClick={leave}>Menu</button>
            <button className={s.primary} onClick={start}>New Run</button>
          </footer>
        </Dialog>
      )}
    </main>
  );
}
