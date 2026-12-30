import type { Metadata, Viewport } from "next";
import { PocketDungeon } from "@/games/pocket-dungeon/PocketDungeon";

export const metadata: Metadata = {
  title: "Pocket Dungeon",
  description: "A compact turn-based dungeon crawler. Find the key, outthink three kinds of enemy and escape five floors.",
};

export const viewport: Viewport = { themeColor: "#272c2d" };

export default function PocketDungeonPage() {
  return <PocketDungeon />;
}
