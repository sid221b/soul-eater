"use client";

import { useEffect, useRef } from "react";
import { Logo } from "./graphics";
import { landscape } from "./scenery";

export function GhostRacePreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    landscape(canvas.current!.getContext("2d")!, 0);
  }, []);
  return (
    <div aria-hidden="true" style={{ position: "relative", minHeight: 220 }}>
      <canvas ref={canvas} width={448} height={216}
        style={{ position: "absolute", width: "100%", height: "100%", imageRendering: "pixelated", objectFit: "cover" }} />
      <div style={{ position: "absolute", inset: "23% 11% auto" }}><Logo /></div>
    </div>
  );
}
