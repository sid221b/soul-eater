import Link from "next/link";
import { LetterField } from "@/components/LetterField";
import { GAMES } from "@/games/registry";
import { GhostRacePreview } from "@/games/ghost-race/Preview";
import { LaserLabPreview } from "@/games/laser-lab/Preview";
import { MergeGardenPreview } from "@/games/merge-garden/Preview";
import { NeonDodgePreview } from "@/games/neon-dodge/ui/NeonDodgePreview";
import { DungeonPreview } from "@/games/pocket-dungeon/Preview";
import { PersonalBest } from "@/games/neon-dodge/ui/PersonalBest";
import flight from "@/games/neon-dodge/ui/flight.module.css";
import styles from "./landing.module.css";

/** Optional live extras per game. Games without them still get a full card. */
const EXTRAS: Record<string, { preview: React.ReactNode; best?: React.ReactNode }> = {
  "neon-dodge": { preview: <NeonDodgePreview />, best: <PersonalBest /> },
  "ghost-race": { preview: <GhostRacePreview /> },
  "laser-lab": { preview: <LaserLabPreview /> },
  "merge-garden": { preview: <MergeGardenPreview /> },
  "pocket-dungeon": { preview: <DungeonPreview /> },
};

export default function HomePage() {
  const featured = GAMES.find((game) => game.slug === "neon-dodge")!;
  
  return (
    <main className={styles.page}>
      <LetterField lines={["Got three", "minutes?"]}>
        <div className={flight.sky} aria-hidden="true" />
        <p className={styles.intro}>
          Pilot a neon interceptor through a swarm of drones. Collect energy, upgrade your ship and survive.
        </p>
        <div className={styles.actions}>
          <Link href={featured.href} className={styles.play}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2 22 12 4 22Z" fill="currentColor" /></svg>
            Play {featured.title}
          </Link>
          <a href="#games" className={styles.jump}>All games ↓</a>
        </div>
      </LetterField>

      <section id="games" className={styles.games} aria-labelledby="games-title">
        <h2 id="games-title">All games</h2>
        <ul className={styles.list}>
          {GAMES.map((game) => (
            <li key={game.slug} className={styles.game}>
              {EXTRAS[game.slug]?.preview}
              <div className={styles.details}>
                <h3>{game.title}</h3>
                <p>{game.summary}</p>
                <ul className={styles.facts}>
                  {game.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
                {EXTRAS[game.slug]?.best}
                <Link href={game.href} className={styles.play}>
                  Open game →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <footer className={styles.footer}>
        Progress is stored in this browser only. Clearing your browser data may erase it.
      </footer>
    </main>
  );
}
