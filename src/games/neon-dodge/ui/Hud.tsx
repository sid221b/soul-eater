"use client";

import { useSyncExternalStore } from "react";
import { UPGRADE_INTERVAL, WIN_SECONDS } from "../core/config";
import { TUTORIAL_STEPS, type TutorialStep } from "../core/tutorial";
import type { GameController, Hud as HudValues } from "../engine/controller";
import { formatScore, formatTime } from "./format";
import { PauseIcon, SoundIcon } from "./icons";
import styles from "./neon-dodge.module.css";

interface HudProps {
  controller: GameController;
  endless: boolean;
  soundOn: boolean;
  onToggleSound: () => void;
  onSkipTutorial: () => void;
}

export function Hud({ controller, endless, soundOn, onToggleSound, onSkipTutorial }: HudProps) {
  const hud = useSyncExternalStore(controller.subscribeHud, controller.getHud, controller.getHud);
  return (
    <header className={styles.hud}>
      {hud.tutorialStep ? <TutorialPanel hud={hud} /> : <RunStats hud={hud} endless={endless} />}
      <div className={styles.hudButtons}>
        {hud.tutorialStep && (
          <button type="button" className={styles.skipButton} onClick={onSkipTutorial}>
            Skip
          </button>
        )}
        <button
          type="button"
          className={styles.iconButton}
          onClick={onToggleSound}
          aria-label={soundOn ? "Mute sound" : "Unmute sound"}
        >
          <SoundIcon on={soundOn} />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          onClick={controller.pause}
          aria-label="Pause game"
        >
          <PauseIcon />
        </button>
      </div>
    </header>
  );
}

function RunStats({ hud, endless }: { hud: HudValues; endless: boolean }) {
  const finalStretch = !endless && hud.seconds >= WIN_SECONDS - UPGRADE_INTERVAL;
  const remaining = finalStretch ? WIN_SECONDS - hud.seconds : hud.nextUpgrade;
  return (
    <div className={styles.stats}>
      <div className={styles.vitals}>
        <p className={styles.health} aria-live="polite">
          <span className={styles.srOnly}>{`Health ${hud.hp} of ${hud.maxHp}`}</span>
          {Array.from({ length: hud.maxHp }, (_, i) => (
            <svg key={i} className={styles.pip} data-full={i < hud.hp} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21 3 12C-2 5 7-1 12 6 17-1 26 5 21 12Z" />
            </svg>
          ))}
        </p>
        <p className={styles.abilities}>
          {hud.shield !== null && <Ability name="Shield" seconds={hud.shield} />}
          {hud.pulse !== null && <Ability name="Pulse" seconds={hud.pulse} />}
        </p>
      </div>
      <div className={styles.clock}>
        <p className={styles.time}>
          <span className={styles.srOnly}>Survival time </span>
          {formatTime(hud.seconds)}
        </p>
        <p className={styles.next}>
          {finalStretch ? "Finish" : "Upgrade"} <span className={styles.nextLabel}>in </span>
          {remaining}s
        </p>
        <span className={styles.nextTrack} aria-hidden="true">
          <span style={{ transform: `scaleX(${1 - remaining / UPGRADE_INTERVAL})` }} />
        </span>
      </div>
      <div className={styles.scoreBlock}>
        <p className={styles.score}>
          <span className={styles.srOnly}>Score </span>
          {formatScore(hud.score)}
        </p>
        <p className={styles.chain} data-active={hud.chain > 1}>{hud.chain > 1 ? `Chain ×${hud.chain}` : "Score"}</p>
      </div>
    </div>
  );
}

function Ability({ name, seconds }: { name: string; seconds: number }) {
  return (
    <span className={styles.ability} data-ready={seconds === 0}>
      {name} {seconds === 0 ? "ready" : `${seconds}s`}
    </span>
  );
}

function tutorialText(step: TutorialStep, wasHit: boolean): { text: string; touchText?: string } {
  switch (step) {
    case "move":
      return {
        text: "Move with WASD or the arrow keys.",
        touchText: "Touch anywhere and drag to move.",
      };
    case "collect":
      return { text: "Collect the green orbs. Grabbing them in quick succession scores more." };
    case "chaser":
      return {
        text: wasHit
          ? "That was a hit. Hits are free here, so try again."
          : "Edge markers show where enemies enter. Avoid the chaser for 5 seconds.",
      };
    case "charger":
      return {
        text: wasHit
          ? "It caught you. Leave the lane on its next try."
          : "Chargers mark a lane, then dash down it. Step out of the lane.",
      };
    default:
      return { text: "Every 20 seconds you pick an upgrade. Choose one." };
  }
}

function TutorialPanel({ hud }: { hud: HudValues }) {
  const step = hud.tutorialStep ?? "move";
  const index = Math.max(0, (TUTORIAL_STEPS as readonly string[]).indexOf(step));
  const { text, touchText } = tutorialText(step, hud.tutorialHit);
  return (
    <div className={styles.tutorial}>
      <p className={styles.tutorialText} aria-live="polite">
        {touchText ? (
          <>
            <span className={styles.keyboardOnly}>{text}</span>
            <span className={styles.touchOnly}>{touchText}</span>
          </>
        ) : (
          text
        )}
      </p>
      <div className={styles.tutorialSteps} aria-hidden="true">
        {TUTORIAL_STEPS.map((name, i) => (
          <span key={name}>
            <span
              style={{
                transform: `scaleX(${i < index ? 1 : i === index ? hud.tutorialProgress : 0})`,
              }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}
