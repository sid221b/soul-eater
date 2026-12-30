import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Art, Icon, type ArtName } from "./Art";
import { enemyArt, Health, Marks, type Subject } from "./Board";
import { ENEMIES, FLOORS, neighbors, type EnemyKind } from "./model";
import {
  enemyAt, forecast, gemValue, stats, threats, upgradeInfo, type LogTurn, type Run, type UpgradeId,
} from "./rules";
import s from "./dungeon.module.css";

export function Status({ run }: { run: Run }) {
  const { maxHp, attack } = stats(run);
  return (
    <section className={s.status} aria-label="Your hero">
      <div className={s.floor}>
        <h2>Floor {run.floor}<span> of {FLOORS}</span></h2>
        <span className={s.depth} aria-hidden="true">
          {Array.from({ length: FLOORS }, (_, i) => <i key={i} data-done={i < run.floor} />)}
        </span>
      </div>
      <div className={s.health} data-low={run.hp <= 4}>
        <Art name="heart" flat />
        <div><span style={{ width: `${run.hp / maxHp * 100}%` }} /></div>
        <strong>{run.hp}<small>/{maxHp}</small></strong>
      </div>
      <ul className={s.stats}>
        <li title="Attack power"><Art name="sword" flat /><span>Attack</span><strong>{attack}</strong></li>
        <li title="Gems"><Art name="gem" flat /><span>Gems</span><strong>{run.gems}</strong></li>
        <li title="Key" data-missing={!run.hasKey}>
          <Art name="key" flat /><span>Key</span><strong>{run.hasKey ? "Yes" : "No"}</strong>
        </li>
        {stats(run).guard > 0 && (
          <li title="Buckler blocks left on this floor" data-missing={!run.guard}>
            <Art name="buckler" flat /><span>Blocks</span><strong>{run.guard}</strong>
          </li>
        )}
      </ul>
    </section>
  );
}

export function Log({ log, notice }: { log: LogTurn[]; notice?: string }) {
  return (
    <section className={s.log} aria-label="Combat log">
      <h2>Log</h2>
      <ol aria-live="polite">
        {notice && <li data-notice>{notice}</li>}
        {log.slice(0, 12).map(({ turn, parts }, i) => (
          <li key={`${turn}-${log.length - i}`}>
            {turn > 0 && <span>{turn}</span>}
            <p>{parts.map((part, j) => <em key={j} data-tone={part.tone}>{part.text} </em>)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

interface Details {
  art: ArtName;
  name: string;
  meta?: ReactNode;
  text: string;
  /** The line that matters most right now. */
  now?: ReactNode;
}

function inspect(run: Run, subject: Subject | null): Details {
  const { map } = run;
  const danger = threats(run);
  // With nothing chosen, an enemy you could attack is the most useful thing to show.
  const beside = map.enemies.find(enemy => neighbors(map.player).includes(enemy.pos));
  const enemy = subject === null ? beside
    : "enemy" in subject ? map.enemies.find(e => e.id === subject.enemy)
    : enemyAt(run, subject.tile);
  if (enemy) {
    const { name, hp, damage, behavior } = ENEMIES[enemy.kind];
    const plan = forecast(run, enemy);
    return {
      art: enemyArt(enemy), name, text: behavior,
      meta: <><Health hp={enemy.hp} max={hp} />{enemy.hp}/{hp} health · hits for {damage}</>,
      now: neighbors(map.player).includes(enemy.pos)
        ? <>Attack: deal <b>{plan.damage}</b>{plan.left ? `, leaving ${plan.left}` : " and defeat it"}. {plan.taken
          ? <>You take <b data-bad>{plan.taken}</b>.</> : "You take no damage."}</>
        : `${enemy.ready ? enemy.kind === "sentinel" ? "On guard." : "Acts after your next action." : "Resting. Skips your next action."} Falls in ${plan.hits} ${plan.hits === 1 ? "hit" : "hits"}.`,
    };
  }
  const pos = subject && "tile" in subject ? subject.tile : null;
  if (pos === null || pos === map.player) {
    const taken = danger.get(map.player);
    return {
      art: "hero", name: "You",
      text: pos === null ? "Select anything on the board to see what it does." : "Move one tile at a time. Walk into an enemy to attack it.",
      now: taken ? <>Stay here and you take <b data-bad>{taken}</b>.</>
        : taken === 0 ? "Stay here and your buckler takes the hit." : undefined,
    };
  }
  const cost = danger.get(pos);
  const risk = cost ? <>Ending an action here now costs <b data-bad>{cost}</b> health.</>
    : cost === 0 ? "Your buckler would block the hit here." : undefined;
  if (map.walls[pos]) return { art: "wall", name: "Wall", text: "Solid stone. Walking into it uses no turn." };
  if (pos === map.exit) {
    return run.hasKey
      ? { art: "open", name: "Open gate", text: "Step in to finish this floor." }
      : { art: "locked", name: "Locked gate", text: "Find this floor’s key to open it." };
  }
  switch (map.items.find(item => item.pos === pos)?.kind) {
    case "key": return { art: "key", name: "Key", text: "Opens the gate on this floor.", now: risk };
    case "potion": return {
      art: "potion", name: "Potion", text: `Goes in your pack. Drinking heals ${stats(run).potionHeal} and uses a turn.`, now: risk,
    };
    case "treasure": return { art: "treasure", name: "Treasure", text: `Worth ${gemValue(run.floor)} gems toward your best haul.`, now: risk };
  }
  return { art: "floor", name: "Floor", text: risk ? "An enemy can strike this tile." : "Safe for your next action.", now: risk };
}

export function Inspect({ run, subject }: { run: Run; subject: Subject | null }) {
  const { art, name, meta, text, now } = inspect(run, subject);
  return (
    <section className={s.inspect} aria-label="Inspect">
      <Art name={art} />
      <div>
        <h2>{name}</h2>
        {meta && <p className={s.meta}>{meta}</p>}
        <p>{text}</p>
        {now && <p className={s.now}>{now}</p>}
      </div>
    </section>
  );
}

export function Foes({ run, subject, pick }: { run: Run; subject: Subject | null; pick: (id: number) => void }) {
  return (
    <section className={s.foes}>
      <h2>Enemies <kbd>I</kbd></h2>
      {run.map.enemies.length === 0 && <p>This floor is clear.</p>}
      <div>
        {run.map.enemies.map(enemy => {
          const { name, hp } = ENEMIES[enemy.kind];
          return (
            <button key={enemy.id} onClick={() => pick(enemy.id)} aria-label={`Inspect ${name}, ${enemy.hp} of ${hp} health`}
              aria-pressed={subject !== null && "enemy" in subject && subject.enemy === enemy.id}>
              <Art name={enemyArt(enemy)} />
              <Health hp={enemy.hp} max={hp} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** A native modal: focus is trapped, the page behind is inert, and focus returns on close. */
export function Dialog({ title, close, onKey, wide, children }: {
  title: string;
  /** Leave out when a choice has to be made. */
  close?: () => void;
  onKey?: (key: string) => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Focus the dialog and not a button, so a key still held from play can't press anything.
    dialog.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} tabIndex={-1} aria-labelledby={id} className={s.dialog} data-wide={wide}
      onCancel={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (!event.repeat) close?.();
        } else if (!event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) {
          onKey?.(event.key);
        }
      }}>
      <header>
        <h2 id={id}>{title}</h2>
        {close && <button className={s.icon} onClick={close} aria-label="Close"><Icon name="close" /></button>}
      </header>
      {children}
    </dialog>
  );
}

const UPGRADE_ART: Record<UpgradeId, ArtName> = {
  heart: "heart", edge: "sword", charm: "charm", buckler: "buckler", brew: "potion",
};

export function Upgrades({ run, pick }: { run: Run; pick: (id: UpgradeId) => void }) {
  return (
    <Dialog title={`Floor ${run.floor} cleared`} wide onKey={key => {
      const id = run.offers[Number(key) - 1];
      if (id) pick(id);
    }}>
      <p>Choose one upgrade for the rest of your run. You have {run.hp} of {stats(run).maxHp} health.</p>
      <div className={s.offers}>
        {run.offers.map((id, i) => {
          const { name, text, change } = upgradeInfo(run, id);
          return (
            <button key={id} onClick={() => pick(id)}>
              <Art name={UPGRADE_ART[id]} />
              <span>
                <strong>{name}</strong>
                {text}
                <em>{change}</em>
              </span>
              <kbd>{i + 1}</kbd>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}

const PATTERNS: Record<EnemyKind, [string, boolean][]> = {
  slime: [["Rest", false], ["Act", true], ["Rest", false], ["Act", true]],
  skeleton: [["Act", true], ["Act", true], ["Act", true], ["Act", true]],
  sentinel: [["Guard", true], ["Guard", true], ["Guard", true], ["Guard", true]],
};

const LESSONS: { title: string; body: ReactNode }[] = [
  {
    title: "Find the key, reach the gate",
    body: (
      <>
        <div className={s.strip} aria-hidden="true">
          {(["hero", null, "key", null, "locked"] as const).map((name, i) => <span key={i}>{name && <Art name={name} />}</span>)}
        </div>
        <p>Each floor hides one key. Take it to open the green gate, then step through. Clear five floors to escape.</p>
        <p>You move one tile per action, then every enemy takes one turn. Bumping a wall costs nothing.</p>
        <dl className={s.keys}>
          <div><dt><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Move or attack</dd></div>
          <div><dt><kbd>Space</kbd></dt><dd>Wait one turn</dd></div>
          <div><dt><kbd>Q</kbd> <kbd>E</kbd></dt><dd>Drink a potion, use a charm</dd></div>
          <div><dt><kbd>I</kbd></dt><dd>Inspect the next enemy</dd></div>
        </dl>
      </>
    ),
  },
  {
    title: "Know your enemies",
    body: (
      <ul className={s.bestiary}>
        {(Object.keys(ENEMIES) as EnemyKind[]).map(kind => {
          const { name, hp, damage, behavior } = ENEMIES[kind];
          return (
            <li key={kind}>
              <Art name={kind} />
              <div>
                <h3>{name}<span>{hp} health · hits for {damage}</span></h3>
                <p>{behavior}</p>
                <ol aria-label={`${name}, four turns in a row`}>
                  {PATTERNS[kind].map(([label, active], i) => <li key={i} data-active={active}>{label}</li>)}
                </ol>
              </div>
            </li>
          );
        })}
      </ul>
    ),
  },
  {
    title: "Strike first",
    body: (
      <>
        <ul className={s.legend}>
          <li>
            <span className={s.danger}><Marks damage={3} /></span>
            <p><strong>Red corners are danger.</strong> End your action there and you lose the health shown.</p>
          </li>
          <li>
            <span className={s.sample}><Art name="skeleton" /><b className={s.plan}>−2</b></span>
            <p><strong>Walk into an enemy to attack.</strong> The tag shows your damage. KO means it falls and can’t hit back.</p>
          </li>
          <li>
            <span className={s.sample}><Art name="slimeRest" /><b className={s.mood} data-ready={false}>z</b></span>
            <p><strong>A resting slime</strong> skips your next action. Hit it now.</p>
          </li>
        </ul>
        <p>When a skeleton is two steps away, wait. It walks up to you and you land the first hit.</p>
        <p>You never have to pass a sentinel to reach the key or the gate. It may be guarding treasure.</p>
      </>
    ),
  },
];

export function Tutorial({ close, onTurn }: { close: () => void; onTurn: () => void }) {
  const [page, setPage] = useState(0);
  const turn = (to: number) => {
    setPage(to);
    onTurn();
  };
  const { title, body } = LESSONS[page]!;
  const last = page === LESSONS.length - 1;
  return (
    <Dialog title={title} close={close} onKey={key => {
      if (key === "ArrowRight" && !last) turn(page + 1);
      if (key === "ArrowLeft" && page) turn(page - 1);
    }}>
      <div className={s.lesson}>{body}</div>
      <footer>
        <span>{page + 1} of {LESSONS.length}</span>
        {page > 0 && <button className={s.button} onClick={() => turn(page - 1)}>Back</button>}
        <button className={s.primary} onClick={() => last ? close() : turn(page + 1)}>{last ? "Play" : "Next"}</button>
      </footer>
    </Dialog>
  );
}
