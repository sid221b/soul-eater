import type { Metadata, Viewport } from "next";
import { LaserLab } from "@/games/laser-lab/LaserLab";

export const metadata: Metadata = {
  title: "Laser Lab",
  description: "Rotate mirrors to steer a laser through 20 optical puzzles. Find the shortest solution to earn three stars.",
};

export const viewport: Viewport = { themeColor: "#0a111e" };

export default function LaserLabPage() {
  return <LaserLab />;
}
