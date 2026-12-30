import { useEffect, useRef, useState } from "react";
import { courses, spawnX } from "./courses";
import { Race, time, type Action, type Cue } from "./race";
import { defaults, load, persist } from "./replay";
import { Renderer } from "./renderer";

const keys: Record<string, Action> = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "jump", KeyW: "jump", ArrowUp: "jump",
};

const notes: Record<Cue, number[]> = {
  count: [440], go: [880], jump: [520, 760], reset: [240, 140], finish: [523, 659, 784, 1047],
  spring: [330, 660, 990], ring: [784, 1175, 1568], star: [1319, 1760],
};

function snapshot(race: Race, notice = "") {
  const { save, phase, paused, index, count, previousBest, failure } = race;
  return { save, phase, paused, index, count, previousBest, failure, notice, course: race.course,
    best: race.best, result: race.ticks, collected: race.pickups.size };
}

export function useRace() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const timer = useRef<HTMLTimeElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const session = useRef<Race | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const [screen, setScreen] = useState(() => snapshot(new Race(defaults())));

  function unlockAudio() {
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === "suspended") void audio.current.resume().catch(() => {});
    } catch { /* Audio is optional. */ }
  }

  function start(index?: number) {
    unlockAudio();
    session.current?.start(index);
    canvas.current?.focus({ preventScroll: true });
    canvas.current?.scrollIntoView({ block: "nearest" });
  }

  function toggle(key: "showGhost" | "sound") {
    const race = session.current;
    if (!race) return;
    if (key === "sound") unlockAudio();
    race.save = { ...race.save, [key]: !race.save[key] };
  }

  useEffect(() => {
    const renderer = new Renderer(canvas.current!);
    const loaded = load();
    let notice = loaded.notice;
    const race = new Race(loaded.save, (event) => {
      const ctx = audio.current;
      if (!ctx || !race.save.sound) return;
      notes[event].forEach((frequency, i) => {
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        const at = ctx.currentTime + i * (event === "jump" ? 0.035 : 0.09);
        tone.type = "triangle";
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.12, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.13);
        tone.connect(gain).connect(ctx.destination);
        tone.start(at);
        tone.stop(at + 0.14);
      });
    });
    if (race.save.unlocked > courses.length) race.select(race.save.unlocked - 1);
    session.current = race;
    let shown = snapshot(race, notice);
    setScreen(shown);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, lastDraw = -Infinity, dirty = true;
    const observer = new ResizeObserver(() => { dirty = true; });
    observer.observe(canvas.current!);

    function update(now: number) {
      race.advance(now);
      if (shown.save !== race.save) notice = persist(race.save);
      if (shown.phase !== race.phase || shown.failure !== race.failure || shown.paused !== race.paused || shown.save !== race.save ||
          shown.index !== race.index || shown.count !== race.count || shown.collected !== race.pickups.size) {
        shown = snapshot(race, notice);
        setScreen(shown);
        dirty = true;
      }
      const animateMenu = race.phase === "select" && !reduced.matches && now - lastDraw >= 1000 / 30;
      if (dirty || animateMenu || (race.phase === "running" && !race.paused)) {
        renderer.draw(race, reduced.matches ? 0 : now);
        if (timer.current) timer.current.textContent = time(race.ticks);
        if (progress.current) {
          const distance = (race.player.x - spawnX) / (race.course.finish - spawnX);
          progress.current.style.transform = `scaleX(${Math.max(0, Math.min(1, distance))})`;
        }
        dirty = false;
        lastDraw = now;
      }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);

    function keydown(e: KeyboardEvent) {
      if (e.metaKey || e.altKey || e.ctrlKey) return;
      if (race.phase === "select") {
        if ((e.code === "Enter" || e.code === "Space") && !e.repeat &&
            !(e.target instanceof HTMLElement && e.target.closest("button,a"))) {
          e.preventDefault();
          start();
        }
        return;
      }
      if (e.code === "Escape" && !e.repeat) {
        race.pause(!race.paused);
      } else if (e.code === "KeyR" && !e.repeat) {
        race.restart();
      } else if (keys[e.code] && !race.paused && race.phase !== "results") {
        e.preventDefault();
        if (!e.repeat) race.press(e.code, keys[e.code]!);
      }
    }
    function keyup(e: KeyboardEvent) { race.release(e.code); }
    function blur() { race.pause(true); }
    function visibility() { if (document.hidden) blur(); }
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      session.current = null;
      void audio.current?.close().catch(() => {});
      audio.current = null;
    };
  }, []);

  return { canvas, timer, progress, session, screen, start, toggle };
}
