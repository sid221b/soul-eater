import type { Metadata, Viewport } from "next";
import { LaserLab } from "@/games/laser-lab/ui/LaserLab";

export const metadata: Metadata = {
  title: "Laser Lab",
  description:
    "A grid puzzle where you rotate mirrors to guide a laser into a target across twenty hand-authored levels.",
};

export const viewport: Viewport = { themeColor: "#060a1b" };

export default function LaserLabPage() {
  return <LaserLab />;
}
