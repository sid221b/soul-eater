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
  {
    slug: "ghost-race",
    href: "/games/ghost-race/",
    title: "Ghost Race",
    summary:
      "Bounce across gaps, chain midair jumps and race your fastest ghost. Collect stars to unlock new runner colors.",
    facts: ["10 courses + Infinite mode", "15–40 seconds a run", "Keyboard or touch"],
  },
  {
    slug: "laser-lab",
    href: "/games/laser-lab/",
    title: "Laser Lab",
    summary:
      "Rotate crisp diagonal mirrors to guide the laser from the emitter to the target. Twenty hand-authored puzzles across four difficulty tiers.",
    facts: ["20 levels", "Undo & hint", "Keyboard or touch"],
  },
];
