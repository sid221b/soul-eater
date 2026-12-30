export interface GameEntry {
  slug: string;
  href: string;
  title: string;
  summary: string;
  facts: string[];
}

/** Every game listed on the landing page. Add an entry here when adding a route. */
export const GAMES: GameEntry[] = [
  {
    slug: "neon-dodge",
    href: "/games/neon-dodge/",
    title: "Neon Dodge",
    summary:
      "Stay alive for three minutes while the arena fills up. Grab orbs, pick an upgrade every 20 seconds, and never stop moving.",
    facts: ["3 minutes a run", "Keyboard or touch", "Endless mode to unlock"],
  },
];
