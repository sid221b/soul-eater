import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emits plain HTML/CSS/JS into `out/`. No server is needed to host it.
  output: "export",
  // Writes `games/neon-dodge/index.html`, which every static host can resolve.
  trailingSlash: true,
};

export default nextConfig;
