import type { Metadata, Viewport } from "next";
import { NeonDodge } from "@/games/neon-dodge/ui/NeonDodge";

export const metadata: Metadata = {
  title: "Neon Dodge",
  description: "A top-down survival game. Dodge everything for three minutes.",
};

export const viewport: Viewport = { themeColor: "#060b1a" };

export default function NeonDodgePage() {
  return <NeonDodge />;
}
