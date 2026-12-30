import Link from "next/link";
import { LetterField } from "@/components/LetterField";
import { GAMES } from "@/games/registry";
import { NeonDodgePreview } from "@/games/neon-dodge/ui/NeonDodgePreview";
import { PersonalBest } from "@/games/neon-dodge/ui/PersonalBest";
import styles from "./landing.module.css";

/** Optional live extras per game. Games without them still get a full card. */
const EXTRAS: Record<string, { preview: React.ReactNode; best: React.ReactNode }> = {
  "neon-dodge": { preview: <NeonDodgePreview />, best: <PersonalBest /> },
};

export default function HomePage() {
  return (
    <main className={styles.page}>
      <LetterField lines={["Got three", "minutes?"]}>
        <p className={styles.intro}>
          Short games that run right in your browser. No account needed, and your scores stay on
          this device.
        </p>
        <a href="#games" className={styles.jump}>
          See the games
        </a>
      </LetterField>

      <section id="games" className={styles.games} aria-labelledby="games-title">
        <h2 id="games-title">Games</h2>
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
                  Play {game.title}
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
