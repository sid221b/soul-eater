import Link from "next/link";
import type { SaveSnapshot } from "../core/save";
import { SaveNotice } from "./dialogs";
import { formatScore, formatTime } from "./format";
import { EnemyIcon } from "./icons";
import styles from "./neon-dodge.module.css";

interface TitleScreenProps {
  save: SaveSnapshot;
  onPlay: () => void;
  onEndless: () => void;
  onTutorial: () => void;
  onSettings: () => void;
}

export function TitleScreen({ save, onPlay, onEndless, onTutorial, onSettings }: TitleScreenProps) {
  const { data, issue } = save;
  const { classic, endless } = data.records;
  return (
    <div className={styles.title}>
      <div className={styles.titlePanel}>
        <Link href="/" prefetch={false} className={styles.back}>
          All games
        </Link>
        <h1 className={styles.wordmark} aria-label="Neon Dodge">
          <span aria-hidden="true">Neon</span>
          <span aria-hidden="true">
            D<i className={styles.wordmarkShip} />
            dge
          </span>
        </h1>
        <p className={styles.tagline}>
          Stay alive for three minutes. Green is good. Everything else hurts.
        </p>
        <div className={styles.menu}>
          <button type="button" className={styles.primary} onClick={onPlay}>
            Play
          </button>
          <button
            type="button"
            className={styles.secondary}
            onClick={onTutorial}
            data-suggested={!data.tutorialDone}
          >
            {data.tutorialDone ? "Tutorial" : "Learn to play in a minute"}
          </button>
          <button
            type="button"
            className={styles.secondary}
            onClick={onEndless}
            disabled={!data.endlessUnlocked}
          >
            {data.endlessUnlocked ? "Endless" : "Endless: win once to unlock"}
          </button>
          <button type="button" className={styles.secondary} onClick={onSettings}>
            Settings
          </button>
        </div>
        <SaveNotice issue={issue} />
        {data.totalRuns > 0 && (
          <dl className={styles.records}>
            <div>
              <dt>Best score</dt>
              <dd>{formatScore(classic.bestScore)}</dd>
            </div>
            <div>
              <dt>Longest</dt>
              <dd>{formatTime(classic.longestSurvival)}</dd>
            </div>
            {endless.longestSurvival > 0 && (
              <div>
                <dt>Endless</dt>
                <dd>
                  {formatScore(endless.bestScore)} <small>in {formatTime(endless.longestSurvival)}</small>
                </dd>
              </div>
            )}
            <div>
              <dt>Runs</dt>
              <dd>{formatScore(data.totalRuns)}</dd>
            </div>
          </dl>
        )}
        <ul className={styles.legend}>
          <li>
            <EnemyIcon kind="chaser" /> Chaser follows you
          </li>
          <li>
            <EnemyIcon kind="drifter" /> Drifter bounces off walls
          </li>
          <li>
            <EnemyIcon kind="charger" /> Charger marks a lane, then dashes
          </li>
        </ul>
      </div>
    </div>
  );
}
