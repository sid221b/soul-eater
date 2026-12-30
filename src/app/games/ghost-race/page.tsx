import type { Metadata, Viewport } from "next";
import { GhostRace } from "@/games/ghost-race/GhostRace";

export const metadata: Metadata = {
  title: "Ghost Race",
  description: "Race your best ghost, collect 30 stars and unlock Infinite mode with new courses and Lunar Trials.",
};

export const viewport: Viewport = { themeColor: "#101021" };

export default function GhostRacePage() {
  return <GhostRace />;
}
