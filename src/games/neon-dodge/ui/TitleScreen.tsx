import Link from "next/link";
import type { SaveSnapshot } from "../core/save";
import { SaveNotice } from "./dialogs";
import { formatScore, formatTime } from "./format";
import { EnemyIcon, SoundIcon } from "./icons";
import flight from "./flight.module.css";
import styles from "./title.module.css";

interface TitleScreenProps {
  save: SaveSnapshot;
  onPlay: () => void;
  onEndless: () => void;
  onTutorial: () => void;
  onSettings: () => void;
  onToggleSound: () => void;
  reducedMotion: boolean;
}

export function TitleScreen({
  save, onPlay, onEndless, onTutorial, onSettings, onToggleSound, reducedMotion,
}: TitleScreenProps) {
  const { data, issue } = save;
  const { classic, endless } = data.records;
  return (
    <div className={styles.scroll}>
      <div className={styles.title}>
        <div className={flight.sky} data-reduced={reducedMotion} aria-hidden="true" />
        <header className={styles.nav}>
          <Link href="/" prefetch={false}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8" /></svg>
            All games
          </Link>
          <button onClick={onToggleSound} aria-label={data.settings.sound ? "Mute sound" : "Unmute sound"}>
            <SoundIcon on={data.settings.sound} />
          </button>
          <button onClick={onSettings} aria-label="Settings">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m10 2-.7 2.6-2.2 1.3-2.7-.6-2 3.5 1.9 2v2.4l-1.9 2 2 3.5 2.7-.6 2.2 1.3L10 22h4l.7-2.6 2.2-1.3 2.7.6 2-3.5-1.9-2v-2.4l1.9-2-2-3.5-2.7.6-2.2-1.3L14 2z" />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
          </button>
        </header>
        <section className={styles.panel}>
          <p className={styles.label}>Survival arena</p>
          <h1 className={styles.wordmark}>Neon Dodge</h1>
          <p className={styles.tagline}>
            Dodge the swarm. Collect energy orbs.<br />
            Survive <strong>3 minutes</strong> to win.
          </p>
          <div className={styles.actions}>
            <button className={styles.play} onClick={onPlay}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2 22 12 5 22Z" fill="currentColor" /></svg>
              Play
            </button>
            <button className={styles.tutorial} onClick={onTutorial}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" />
                <path d="M9 9a3 3 0 1 1 4.3 2.7Q12 12.3 12 14m0 3v.1" />
              </svg>
              {data.tutorialDone ? "Tutorial" : "How to play"}
            </button>
          </div>
          <button className={styles.endless} onClick={onEndless} disabled={!data.endlessUnlocked}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {data.endlessUnlocked
                ? <path d="M12 12C6 2 1 7 1 12s5 10 11 0 11-5 11 0-5 10-11 0Z" />
                : <path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />}
            </svg>
            Endless {data.endlessUnlocked ? null : <small>Win once to unlock</small>}
          </button>
          <SaveNotice issue={issue} />
        </section>
        <footer className={styles.footer}>
          <dl className={styles.records}>
            <div><dt>Best score</dt><dd>{formatScore(classic.bestScore)}</dd></div>
            <div><dt>Longest</dt><dd>{formatTime(classic.longestSurvival)}</dd></div>
            <div><dt>Runs</dt><dd>{formatScore(data.totalRuns)}</dd></div>
            {endless.longestSurvival > 0 && (
              <div><dt>Endless best</dt><dd>{formatScore(endless.bestScore)} · {formatTime(endless.longestSurvival)}</dd></div>
            )}
          </dl>
          <ul className={styles.legend}>
            <li><EnemyIcon kind="chaser" /> Chaser <span>Follows</span></li>
            <li><EnemyIcon kind="drifter" /> Drifter <span>Bounces</span></li>
            <li><EnemyIcon kind="charger" /> Charger <span>Dashes</span></li>
          </ul>
        </footer>
      </div>
    </div>
  );
}
