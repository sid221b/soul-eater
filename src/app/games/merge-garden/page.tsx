import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/nunito";
import { MergeGarden } from "@/games/merge-garden/MergeGarden";

export const metadata: Metadata = {
  title: "Merge Garden",
  description: "Match neighboring plants, complete garden goals and grow eight varieties from seedlings to magnificent trees.",
};

export const viewport: Viewport = { themeColor: "#fbf2d6" };

export default function MergeGardenPage() {
  return <MergeGarden/>;
}
