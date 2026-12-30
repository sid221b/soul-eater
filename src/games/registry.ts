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
      "Rotate mirrors to guide a laser around walls and into the target. Find the shortest path to earn three stars.",
    facts: ["20 puzzles", "Hints and undo", "Keyboard or touch"],
  },
  {
    slug: "merge-garden",
    href: "/games/merge-garden/",
    title: "Merge Garden",
    summary:
      "Pair neighboring plants to grow a tiny garden. Complete goals and fill your plant book before you run out of space.",
    facts: ["8 plants to discover", "One-step undo", "Keyboard or touch"],
  },
  {
    slug: "pocket-dungeon",
    href: "/games/pocket-dungeon/",
    title: "Pocket Dungeon",
    summary:
      "Find the key, reach the gate and stay one step ahead of what lives there. Every move you make gives the enemies a turn too.",
    facts: ["5 floors, new layouts every run", "Saves after every turn", "Keyboard or touch"],
  },
];
