"use client";

import { useEffect, useRef, useState } from "react";
import { VICTORY_BONUS_PER_HEALTH } from "../core/config";
import type { MotionPreference, RecordedRun, RunResult, SaveIssue, Settings } from "../core/save";
import {
  UPGRADE_CAPS,
  describeUpgrade,
  isCapped,
  type UpgradeId,
  type UpgradeLevels,
} from "../core/upgrades";
import { formatScore, formatTime } from "./format";
import { UpgradeIcon } from "./icons";
import { Modal } from "./Modal";
import styles from "./neon-dodge.module.css";

/** Ignores input briefly so a tap or key meant for the game cannot pick an upgrade. */
const CHOICE_LOCK_MS = 350;

interface UpgradeDialogProps {
  offers: UpgradeId[];
  levels: UpgradeLevels;
  onChoose: (id: UpgradeId) => void;
}

export function UpgradeDialog({ offers, levels, onChoose }: UpgradeDialogProps) {
  const openedAt = useRef(Infinity);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);

  const choose = (id: UpgradeId | undefined) => {
    if (id && performance.now() - openedAt.current >= CHOICE_LOCK_MS) onChoose(id);
  };

  const handleKey = (code: string) => {
    const digit = /^(?:Digit|Numpad)([123])$/.exec(code);
    if (digit) {
      choose(offers[Number(digit[1]) - 1]);
      return true;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[code];
    if (!step) return false;
    const buttons = [...(list.current?.querySelectorAll("button") ?? [])];
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(current + step + buttons.length) % buttons.length]?.focus();
    // Left unhandled so movement keys held through the choice still register.
    return false;
  };

  return (
    <Modal title="Choose an upgrade" wide onKey={handleKey}>
      <div className={styles.cards} ref={list}>
        {offers.map((id, i) => {
          const { name, effect } = describeUpgrade(id, levels);
          return (
            <button
              key={id}
              type="button"
              className={styles.card}
              data-autofocus={i === 0 ? "" : undefined}
              onClick={() => choose(id)}
            >
              <span className={styles.cardIcon}>
                <UpgradeIcon id={id} />
              </span>
              <span className={styles.cardBody}>
                <span className={styles.cardName}>{name}</span>
                <span className={styles.cardEffect}>{effect}</span>
                {isCapped(id) ? (
                  <span className={styles.levels}>
                    <span className={styles.srOnly}>
                      {`Level ${levels[id] + 1} of ${UPGRADE_CAPS[id]}`}
                    </span>
                    {Array.from({ length: UPGRADE_CAPS[id] }, (_, level) => (
                      <span
                        key={level}
                        aria-hidden="true"
                        data-state={level < levels[id] ? "owned" : level === levels[id] ? "next" : "empty"}
                      />
                    ))}
                  </span>
                ) : (
                  <span className={styles.cardOnce}>Used right away</span>
                )}
              </span>
              <kbd className={styles.cardKey} aria-hidden="true">
                {i + 1}
              </kbd>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

interface PauseDialogProps {
  training: boolean;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
}

export function PauseDialog({ training, onResume, onRestart, onSettings, onQuit }: PauseDialogProps) {
  const handleKey = (code: string) => {
    if (code !== "KeyP") return false;
    onResume();
    return true;
  };
  return (
    <Modal title="Paused" onEscape={onResume} onKey={handleKey}>
      <div className={styles.menu}>
        <button type="button" className={styles.primary} onClick={onResume} data-autofocus>
          Resume
        </button>
        <button type="button" className={styles.secondary} onClick={onRestart}>
          {training ? "Restart tutorial" : "Restart run"}
        </button>
        <button type="button" className={styles.secondary} onClick={onSettings}>
          Settings
        </button>
        <button type="button" className={styles.secondary} onClick={onQuit}>
          {training ? "Leave tutorial" : "End run"}
        </button>
      </div>
      {!training && (
        <p className={styles.note}>Ending or restarting still counts this run toward your records.</p>
      )}
    </Modal>
  );
}

export interface FinishedRun {
  result: RunResult;
  recorded: RecordedRun;
}

interface ResultDialogProps {
  run: FinishedRun;
  issue: SaveIssue;
  onRetry: () => void;
  onEndless: () => void;
  onMenu: () => void;
}

export function ResultDialog({ run, issue, onRetry, onEndless, onMenu }: ResultDialogProps) {
  const { result, recorded } = run;
  const won = result.outcome === "won";
  const best = recorded.save.records[result.mode];
  return (
    <Modal title={won ? "You survived" : "Ship destroyed"} onEscape={onMenu}>
      <p className={styles.resultLead}>
        {won
          ? `Three minutes with ${result.victoryBonus / VICTORY_BONUS_PER_HEALTH} health left, worth ${formatScore(result.victoryBonus)} bonus points.`
          : result.mode === "endless"
            ? `You lasted ${formatTime(result.time)} in endless.`
            : `You lasted ${formatTime(result.time)} of 3:00.`}
      </p>
      {recorded.unlockedEndless && (
        <p className={styles.unlock}>Endless mode unlocked. No finish line, and it keeps getting faster.</p>
      )}
      <table className={styles.results}>
        <thead>
          <tr>
            <td />
            <th scope="col">This run</th>
            <th scope="col">{result.mode === "endless" ? "Endless best" : "Your best"}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Score</th>
            <td>{formatScore(result.score)}</td>
            <td data-new={recorded.newBestScore}>
              {formatScore(best.bestScore)}
              {recorded.newBestScore && <span className={styles.newTag}>New</span>}
            </td>
          </tr>
          <tr>
            <th scope="row">Survival</th>
            <td>{formatTime(result.time)}</td>
            <td data-new={recorded.newLongestSurvival}>
              {formatTime(best.longestSurvival)}
              {recorded.newLongestSurvival && <span className={styles.newTag}>New</span>}
            </td>
          </tr>
        </tbody>
      </table>
      <p className={styles.note}>
        {`${result.orbs} ${result.orbs === 1 ? "orb" : "orbs"} collected. ${recorded.save.totalRuns} ${recorded.save.totalRuns === 1 ? "run" : "runs"} played.`}
      </p>
      <SaveNotice issue={issue} />
      <div className={styles.menu}>
        <button type="button" className={styles.primary} onClick={onRetry} data-autofocus>
          Play again
        </button>
        {won && (
          <button type="button" className={styles.secondary} onClick={onEndless}>
            Play endless
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={onMenu}>
          Main menu
        </button>
      </div>
    </Modal>
  );
}

export function TutorialDoneDialog({ onPlay, onMenu }: { onPlay: () => void; onMenu: () => void }) {
  return (
    <Modal title="You’re ready" onEscape={onMenu}>
      <p className={styles.resultLead}>
        In a real run you have three health points. Survive three minutes to win. Drifters, the
        violet hexagons, travel in straight lines and bounce off walls.
      </p>
      <div className={styles.menu}>
        <button type="button" className={styles.primary} onClick={onPlay} data-autofocus>
          Play
        </button>
        <button type="button" className={styles.secondary} onClick={onMenu}>
          Main menu
        </button>
      </div>
    </Modal>
  );
}

interface SettingsDialogProps {
  settings: Settings;
  issue: SaveIssue;
  onChange: (settings: Settings) => void;
  onPreviewSound: () => void;
  onReset: () => void;
  onClose: () => void;
}

const MOTION_LABELS: Record<MotionPreference, string> = {
  system: "Match device",
  reduced: "Reduced",
  full: "Full",
};

export function SettingsDialog(props: SettingsDialogProps) {
  const { settings, issue, onChange, onPreviewSound, onReset, onClose } = props;
  const [confirming, setConfirming] = useState(false);
  const [wasReset, setWasReset] = useState(false);
  return (
    <Modal title="Settings" onEscape={onClose}>
      <div className={styles.settings}>
        <label className={styles.settingRow}>
          <span>Sound effects</span>
          <input
            type="checkbox"
            role="switch"
            className={styles.switch}
            checked={settings.sound}
            onChange={(event) => onChange({ ...settings, sound: event.target.checked })}
          />
        </label>
        <label className={styles.settingRow}>
          <span>Volume</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(settings.volume * 100)}
            disabled={!settings.sound}
            onChange={(event) => onChange({ ...settings, volume: Number(event.target.value) / 100 })}
            onPointerUp={onPreviewSound}
            onKeyUp={(event) => event.key.startsWith("Arrow") && onPreviewSound()}
          />
        </label>
        <label className={styles.settingRow}>
          <span>Shake and particles</span>
          <select
            value={settings.motion}
            onChange={(event) =>
              onChange({ ...settings, motion: event.target.value as MotionPreference })
            }
          >
            {(Object.keys(MOTION_LABELS) as MotionPreference[]).map((value) => (
              <option key={value} value={value}>
                {MOTION_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.storage}>
        <p className={styles.note}>
          Progress is stored in this browser, on this device only. Clearing your browser data may
          erase it.
        </p>
        <SaveNotice issue={issue} />
        <button type="button" className={styles.danger} onClick={() => setConfirming(true)}>
          Reset progress
        </button>
        <p className={styles.note} role="status">
          {wasReset ? "Progress has been reset." : ""}
        </p>
      </div>
      <div className={styles.menu}>
        <button type="button" className={styles.primary} onClick={onClose} data-autofocus>
          Done
        </button>
      </div>
      {confirming && (
        <Modal title="Reset progress?" onEscape={() => setConfirming(false)}>
          <p className={styles.resultLead}>
            This erases your records, run count and endless unlock. It can’t be undone. Your
            settings stay as they are.
          </p>
          <div className={styles.menu}>
            <button
              type="button"
              className={styles.danger}
              onClick={() => {
                onReset();
                setConfirming(false);
                setWasReset(true);
              }}
            >
              Reset progress
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => setConfirming(false)}
              data-autofocus
            >
              Keep progress
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

export function SaveNotice({ issue }: { issue: SaveIssue }) {
  if (!issue) return null;
  return (
    <p className={styles.saveNotice} role="status">
      {issue === "unavailable"
        ? "This browser is blocking storage, so progress won’t be saved. You can still play."
        : "Your saved progress couldn’t be read, so you’re starting fresh."}
    </p>
  );
}
