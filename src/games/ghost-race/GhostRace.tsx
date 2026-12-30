"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { courses } from "./courses";
import { Icon, Landscape, Logo } from "./graphics";
import { milestoneCount, outfitAt, outfits, totalStars } from "./outfits";
import { historySize, type Save } from "./replay";
import { time, type Action } from "./race";
import { useRace } from "./useRace";
import styles from "./ghost-race.module.css";

const number = (i: number) => String(i + 1).padStart(2, "0");

function Helmet({ index }: { index: number }) {
  const color = outfitAt(index);
  return (
    <svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true">
      <path fill={color.body} d="M4 1h8v1h2v2h1v7h-2v2H3v-2H1V4h1V2h2z" />
      <path fill={color.shine} d="M3 3h6v1H4v2H3z" />
      <path fill="#13142a" d="M6 5h9v5H6V9H5V6h1z" />
      <path fill="white" d="M9 6h2v3H9zm4 0h1v3h-1z" />
      <path fill={color.scarf} d="M3 12h10v2H3v1H0v-2h3z" />
    </svg>
  );
}

function Stars({ count }: { count: number }) {
  return (
    <em className={styles.stars} role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map(i => <span key={i} data-lit={i <= count}>★</span>)}
    </em>
  );
}

function Prisms({ save, equip }: { save: Save; equip: (id: number) => void }) {
  const count = milestoneCount(save.unlocked);
  const [rank, setRank] = useState(save.outfit >= outfits.length ? save.outfit - outfits.length + 1 : count);
  const id = outfits.length + rank - 1;
  return (
    <div className={styles.prisms}>
      <button aria-label="Previous Prism" disabled={rank === 1} onClick={() => setRank(rank - 1)}><Icon name="left" /></button>
      <button popoverTarget="runner-colors" popoverTargetAction="hide" onClick={() => equip(id)}>
        <Helmet index={id} /> {outfitAt(id).name}
        <small>{save.outfit === id ? "Equipped" : "Equip"}</small>
      </button>
      <button aria-label="Next Prism" disabled={rank === count} onClick={() => setRank(rank + 1)}><Icon name="right" /></button>
    </div>
  );
}

function InfiniteMenu({ save, index, preview }: { save: Save; index: number; preview: (i: number) => void }) {
  const next = save.unlocked;
  const trial = Math.ceil(next / 5) * 5;
  return (
    <div className={styles.infinite}>
      <div>
        <strong>∞ Infinite mode</strong>
        <small>Lunar Trial at {trial} · Next Prism at {Math.ceil(next / 10) * 10}</small>
      </div>
      <button onClick={() => preview(next - 1)} aria-pressed={index === next - 1}>
        Level {next} <Icon name="right" size={16} />
      </button>
      {save.recent.length > 0 && (
        <div className={styles.history}>
          <small>Replay · last {historySize}</small>
          {save.recent.map(record => (
            <button key={record.index} onClick={() => preview(record.index)} aria-pressed={index === record.index}>
              <b>{number(record.index)}</b> {time(record.ticks)} <span>★ {record.stars}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Keys() {
  return (
    <div className={styles.keys}>
      <span><kbd>←</kbd><kbd>→</kbd> <small>or</small> <kbd>A</kbd><kbd>D</kbd> Move</span>
      <span><kbd>Space</kbd> <small>or</small> <kbd>W</kbd><kbd>↑</kbd> Jump</span>
      <span><kbd>R</kbd> Restart</span>
      <span><kbd>Esc</kbd> Pause</span>
    </div>
  );
}

export function GhostRace() {
  const { canvas, timer, progress, session, screen, start, toggle } = useRace();
  const { save, phase, paused, index, count, notice, result, previousBest } = screen;
  const selecting = phase === "select";
  const finished = phase === "results";
  const { best, course } = screen;
  const earned = totalStars(save.stars);
  const locked = index >= save.unlocked;
  const hasRing = course.launchers.some(l => l.kind === "ring");
  const hasSpring = course.launchers.some(l => l.kind === "spring");
  const tip = course.infinite?.moons.length ? "Jump from blue strips for low gravity"
    : hasRing && hasSpring ? "Run onto green pads · Jump again in pink rings"
    : hasRing ? "Jump into a pink ring, then jump again"
    : hasSpring ? "Run onto green pads to bounce across"
    : "Collect all three stars in one run";
  const delta = previousBest === null ? null : result - previousBest;
  const root = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);

  function equip(outfit: number) {
    const race = session.current;
    if (race) race.save = { ...race.save, outfit };
  }

  function preview(i: number) {
    session.current?.select(i);
    canvas.current?.scrollIntoView({ block: "nearest" });
  }

  useEffect(() => {
    function changed() { setExpanded(document.fullscreenElement === root.current); }
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled && root.current) {
      try { await root.current.requestFullscreen(); }
      catch { setExpanded(!expanded); }
    } else setExpanded(!expanded);
  }

  function pad(action: Action) {
    return (
      <button type="button" aria-label={action === "jump" ? "Jump" : `Move ${action}`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          session.current?.press(e.pointerId, action);
        }}
        onPointerUp={(e) => session.current?.release(e.pointerId)}
        onPointerCancel={(e) => session.current?.release(e.pointerId)}
        onLostPointerCapture={(e) => session.current?.release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}>
        <Icon name={action} size={26} />
      </button>
    );
  }

  return (
    <main ref={root} className={styles.page} data-expanded={expanded} data-playing={!selecting}>
      <div className={styles.shell}>
        <header className={styles.header}>
          {selecting ? (
            <Link href="/#games"><Icon name="back" size={18} /> All games</Link>
          ) : (
            <button onClick={() => session.current?.select()}><Icon name="back" size={18} /> Levels</button>
          )}
          <div className={styles.tools}>
            {selecting && (
              <button className={styles.runner} popoverTarget="runner-colors" aria-label="Choose runner color">
                <Helmet index={save.outfit} /><span>Runner</span>
              </button>
            )}
            <button className={styles.toggle} role="switch" aria-checked={save.showGhost}
              title="Show your best-run ghost" onClick={() => toggle("showGhost")}>
              <Icon name="ghost" size={18} /> Ghost <span />
            </button>
            <button aria-label={save.sound ? "Mute sound" : "Enable sound"} aria-pressed={save.sound}
              onClick={() => toggle("sound")}><Icon name={save.sound ? "sound" : "muted"} /></button>
            <button aria-label={expanded ? "Exit fullscreen" : "Fullscreen"} onClick={fullscreen}>
              <Icon name={expanded ? "shrink" : "expand"} />
            </button>
            {!selecting && !finished && (
              <button aria-label={paused ? "Resume" : "Pause"} onClick={() => session.current?.pause(!paused)}>
                <Icon name={paused ? "play" : "pause"} />
              </button>
            )}
          </div>
        </header>

        {selecting && (
          <section id="runner-colors" className={styles.wardrobe} popover="auto" aria-label="Runner colors">
            <div className={styles.heading}>
              <h2>Choose runner</h2>
              <button popoverTarget="runner-colors" popoverTargetAction="hide" aria-label="Close">×</button>
            </div>
            <p>★ {earned} / {courses.length * 3} · Earn stars to unlock more colors.</p>
            <div className={styles.swatches}>
              {outfits.map((color, i) => (
                <button key={color.name} disabled={color.cost > earned} aria-pressed={save.outfit === i}
                  popoverTarget="runner-colors" popoverTargetAction="hide"
                  onClick={() => equip(i)}>
                  <Helmet index={i} />
                  {color.name}
                  <small>{color.cost > earned ? `★ ${color.cost}` : save.outfit === i ? "Equipped" : "Equip"}</small>
                </button>
              ))}
            </div>
            {milestoneCount(save.unlocked) > 0 && <Prisms save={save} equip={equip} />}
          </section>
        )}

        <section className={styles.stage} aria-label="Ghost Race">
          <canvas ref={canvas} tabIndex={-1} className={styles.scene}
            aria-label="Run right and jump over gaps and spikes to reach the checkered flag." />
          {selecting ? (
            <>
              <h1 className={styles.logo}><Logo /></h1>
              {course.infinite && (
                <span className={styles.levelTag}>∞ {number(index)} · {course.name} · Tier {course.infinite.tier}</span>
              )}
              {locked ? (
                <div className={styles.preview} aria-live="polite">
                  <strong><Icon name="lock" size={16} /> Finish {courses[index - 1]!.name} to unlock</strong>
                  <button onClick={() => preview(save.unlocked - 1)}>Back to level {number(save.unlocked - 1)}</button>
                </div>
              ) : (
                <button className={`${styles.primary} ${styles.start}`} onClick={() => start()}>
                  <Icon name="play" size={22} /> {course.infinite ? `Race level ${index + 1}` : "Start race"}
                </button>
              )}
            </>
          ) : (
            <>
              <div className={styles.hud}>
                <span><b>{number(index)}</b> {course.name} <Stars count={screen.collected} /></span>
                <time ref={timer}>{time(0)}</time>
                <span><Icon name="clock" size={16} /> Best {best ? time(best.ticks) : "--:--.---"}</span>
              </div>
              <div className={styles.track}><div ref={progress} /></div>
              {!paused && (phase === "countdown" || phase === "ready") && (
                <div className={styles.count} aria-live="polite">
                  {phase === "countdown" ? (
                    <><strong key={count}>{count}</strong><small>{tip}</small></>
                  ) : screen.failure ? (
                    <>
                      {screen.failure === "hit" ? "You hit the spikes" : "You fell into a gap"}
                      <small>{screen.failure === "fell" && course.launchers.length ? tip : "Move or jump to retry"}</small>
                    </>
                  ) : "Move or jump to start"}
                </div>
              )}
            </>
          )}
          {(paused || finished) && (
            <div className={styles.overlay}>
              <div className={styles.panel} role="dialog" aria-label={paused ? "Paused" : "Race results"}>
                <small>{number(index)} &nbsp; / &nbsp; {course.name}</small>
                <h2>{paused ? "Paused" : delta === null || delta < 0 ? "New personal best!" : "Race complete"}</h2>
                <strong>{time(result)}</strong>
                <Stars count={screen.collected} />
                {finished && (
                  <p data-lost={delta !== null && delta > 0}>
                    {delta === null ? "First finish" : delta === 0 ? "Matched your best" :
                      `${delta > 0 ? "+" : "−"}${time(Math.abs(delta))} vs. previous best`}
                    {!best?.ghost && " · Replay unavailable"}
                    {delta === null && (index + 1) % 10 === 0 && ` · Prism ${(index + 1) / 10} unlocked`}
                  </p>
                )}
                <div>
                  {paused ? (
                    <button className={styles.primary} onClick={() => session.current?.pause(false)}>
                      <Icon name="play" /> Resume
                    </button>
                  ) : index + 1 < save.unlocked && (
                    <button className={styles.primary} onClick={() => start(index + 1)}>
                      {index === courses.length - 1 ? "Infinite mode" : "Next level"} <Icon name="right" />
                    </button>
                  )}
                  <button onClick={() => session.current?.restart()}><Icon name="restart" /> {paused ? "Restart" : "Race again"}</button>
                </div>
                <button onClick={() => session.current?.select()}>Level select</button>
              </div>
            </div>
          )}
        </section>

        {selecting ? (
          <section className={styles.select} aria-label="Level select">
            {save.unlocked > courses.length && <InfiniteMenu save={save} index={index} preview={preview} />}
            <div className={styles.heading}>
              <h2>Select level</h2>
              <span>
                <b>★ {earned} / {courses.length * 3}</b>
                <Icon name="flag" size={16} /> {save.bests.filter(Boolean).length} / {courses.length} completed
              </span>
            </div>
            <div className={styles.cards}>
              {courses.map((level, i) => {
                const unavailable = i >= save.unlocked;
                const record = save.bests[i];
                return (
                  <button key={level.id} data-locked={unavailable} aria-pressed={index === i}
                    title={unavailable ? `Preview ${level.name} · Finish ${courses[i - 1]!.name} to unlock` : level.name}
                    onClick={() => preview(i)}>
                    <div className={styles.art}>
                      <Landscape index={i} />
                      <b>{number(i)}</b>
                      {unavailable ? <i aria-label="Locked"><Icon name="lock" size={17} /></i> :
                        index === i && <i><Icon name="check" size={16} /></i>}
                      {!unavailable && <Stars count={save.stars[i]!} />}
                    </div>
                    <div className={styles.info}>
                      <strong>{level.name}</strong>
                      <span aria-label={record ? `Best time ${time(record.ticks)}` : "No best time"}>
                        <Icon name="clock" size={14} /> {record ? time(record.ticks) : "--:--.---"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {save.unlocked <= courses.length && (
              <div className={styles.infinite}>
                <div>
                  <strong>∞ Infinite mode</strong>
                  <small>Finish all 10 levels to unlock endless courses and Lunar Trials.</small>
                </div>
                <Icon name="lock" />
              </div>
            )}
          </section>
        ) : (
          <div className={styles.touch} inert={paused || finished} onContextMenu={(e) => e.preventDefault()}>
            {pad("left")}{pad("right")}
            <button aria-label="Restart"
              onPointerDown={(e) => { e.preventDefault(); session.current?.restart(); }}
              onClick={(e) => { if (e.detail === 0) session.current?.restart(); }}>
              <Icon name="restart" size={24} />
            </button>
            {pad("jump")}
          </div>
        )}
        <Keys />
        {notice && <p role="status" className={styles.notice}>{notice}</p>}
      </div>
    </main>
  );
}
