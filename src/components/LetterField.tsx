"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "@/app/landing.module.css";
import { useReducedMotion } from "./useReducedMotion";

const REACH = 150;
const PUSH = 5200;
const SPRING = 95;
const DAMPING = 8;

interface Letter {
  element: HTMLElement;
  /** Resting center, relative to the hero. */
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  loose: boolean;
}

/** A headline whose letters dodge the pointer and spring back. Purely decorative. */
export function LetterField({ lines, children }: { lines: string[]; children: ReactNode }) {
  const hero = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const root = hero.current;
    if (!root || reducedMotion) return;
    const letters: Letter[] = [...root.querySelectorAll<HTMLElement>("[data-letter]")].map(
      (element) => ({ element, homeX: 0, homeY: 0, x: 0, y: 0, vx: 0, vy: 0, loose: false }),
    );
    let frame = 0;
    let last = 0;
    let pointer: { x: number; y: number } | null = null;

    const measure = () => {
      const origin = root.getBoundingClientRect();
      for (const letter of letters) {
        const box = letter.element.getBoundingClientRect();
        letter.homeX = box.left + box.width / 2 - origin.left - letter.x;
        letter.homeY = box.top + box.height / 2 - origin.top - letter.y;
      }
    };

    const animate = (now: number) => {
      // Small substeps keep the springs stable at low frame rates.
      const elapsed = Math.min((now - last) / 1000, 0.05);
      last = now;
      const steps = Math.max(1, Math.ceil(elapsed / 0.008));
      const dt = elapsed / steps;
      let moving = false;
      for (const letter of letters) {
        for (let i = 0; i < steps; i++) {
          let ax = -SPRING * letter.x - DAMPING * letter.vx;
          let ay = -SPRING * letter.y - DAMPING * letter.vy;
          if (pointer) {
            const dx = letter.homeX + letter.x - pointer.x;
            const dy = letter.homeY + letter.y - pointer.y;
            const distance = Math.hypot(dx, dy) || 1;
            if (distance < REACH) {
              const force = PUSH * (1 - distance / REACH);
              ax += (dx / distance) * force;
              ay += (dy / distance) * force;
            }
          }
          letter.vx += ax * dt;
          letter.vy += ay * dt;
          letter.x += letter.vx * dt;
          letter.y += letter.vy * dt;
        }
        const offset = Math.hypot(letter.x, letter.y);
        if (offset > 0.1 || Math.hypot(letter.vx, letter.vy) > 1) moving = true;
        letter.element.style.transform = `translate(${letter.x.toFixed(2)}px, ${letter.y.toFixed(2)}px) rotate(${(letter.x * 0.18).toFixed(2)}deg)`;
        const loose = offset > 9;
        if (loose !== letter.loose) {
          letter.loose = loose;
          letter.element.dataset.loose = String(loose);
        }
      }
      frame = moving ? requestAnimationFrame(animate) : 0;
    };

    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(animate);
    };
    const onMove = (event: PointerEvent) => {
      const box = root.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      wake();
    };
    const onLeave = () => {
      pointer = null;
      wake();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    root.addEventListener("pointerdown", onMove);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointercancel", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      root.removeEventListener("pointerdown", onMove);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointercancel", onLeave);
      for (const { element } of letters) {
        element.style.transform = "";
        delete element.dataset.loose;
      }
    };
  }, [reducedMotion]);

  return (
    <header ref={hero} className={styles.hero}>
      <h1 className={styles.headline} aria-label={lines.join(" ")}>
        {lines.map((line) => (
          <span key={line} className={styles.line} aria-hidden="true">
            {[...line].map((character, i) => (
              <span key={i} className={styles.letter} data-letter="">
                {character}
              </span>
            ))}
          </span>
        ))}
      </h1>
      {children}
    </header>
  );
}
