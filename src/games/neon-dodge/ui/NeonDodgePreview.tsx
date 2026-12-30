"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/useReducedMotion";
import { botInput, createDemoSim } from "../core/bot";
import { arenaForAspect, chooseUpgrade, stepSim } from "../core/simulation";
import type { SimState, Vec } from "../core/types";
import { Effects } from "../engine/effects";
import { FixedStepper, FrameLoop } from "../engine/loop";
import { Renderer } from "../engine/renderer";
import styles from "./preview.module.css";

/** A live demo that plays itself until a mouse moves over it, then follows the cursor. */
export function NeonDodgePreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const still = reducedMotion || paused;
  const loopRef = useRef<{ sync: (still: boolean) => void } | null>(null);
  const stillRef = useRef(still);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let renderer: Renderer;
    try {
      renderer = new Renderer(element, 0);
    } catch {
      return;
    }
    const effects = new Effects();
    const stepper = new FixedStepper();
    let sim: SimState;
    let cursor: { x: number; y: number } | null = null;
    let visible = false;
    let isStill = stillRef.current;

    const step = (input: Vec) => {
      stepSim(sim, input);
      for (const event of sim.events) effects.handle(event, true);
      sim.events = [];
      if (sim.phase === "upgrade") chooseUpgrade(sim, sim.offers[0]!);
      if (sim.phase === "lost") begin();
    };
    const begin = () => {
      sim = createDemoSim(arenaForAspect(renderer.aspect), (Math.random() * 0x7fffffff) | 0);
      effects.clear();
    };
    const draw = (alpha: number, seconds: number) =>
      renderer.draw(sim, effects, seconds, { alpha, reducedMotion: true, resumeCue: 0 });

    const steer = (): Vec => {
      if (!cursor) return botInput(sim);
      const view = renderer.viewFor(sim.arena);
      const dx = (cursor.x - view.x) / view.scale - sim.player.x;
      const dy = (cursor.y - view.y) / view.scale - sim.player.y;
      // Ease off close to the cursor so the ship settles without jitter.
      return { x: dx / 40, y: dy / 40 };
    };
    const loop = new FrameLoop((seconds) => {
      const alpha = stepper.advance(seconds, () => (step(steer()), true));
      effects.update(Math.min(seconds, 0.1));
      draw(alpha, seconds);
    });
    const sync = () => {
      if (visible && !isStill && !document.hidden) loop.start();
      else loop.stop();
    };

    const resize = () => {
      renderer.resize(element.clientWidth, element.clientHeight);
      const arena = arenaForAspect(renderer.aspect);
      if (!sim || sim.arena.w !== arena.w) begin();
      draw(1, 0);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") cursor = { x: event.offsetX, y: event.offsetY };
    };
    const onLeave = () => {
      cursor = null;
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      sync();
    });
    visibility.observe(element);
    document.addEventListener("visibilitychange", sync);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    loopRef.current = {
      sync: (next) => {
        isStill = next;
        sync();
      },
    };
    return () => {
      loop.stop();
      loopRef.current = null;
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", sync);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  useEffect(() => {
    stillRef.current = still;
    loopRef.current?.sync(still);
  }, [still]);

  return (
    <div className={styles.preview}>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      {!reducedMotion && (
        <div className={styles.bar}>
          <span className={styles.hint}>Point at the arena to steer</span>
          <button type="button" className={styles.toggle} onClick={() => setPaused(!paused)}>
            {paused ? "Resume demo" : "Pause demo"}
          </button>
        </div>
      )}
    </div>
  );
}
