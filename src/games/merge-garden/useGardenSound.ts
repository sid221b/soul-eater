import { useEffect, useRef } from "react";

// Frequencies in a shared pentatonic scale so quick turns harmonize.
const cues = {
  select: [523],
  move: [392, 523],
  merge: [523, 659, 784],
  reward: [523, 659, 784, 1047, 1319],
  undo: [659, 523],
  start: [392, 523, 659],
  over: [784, 659, 523, 392],
};

function chime(ctx: AudioContext, frequency: number, start: number, duration: number) {
  const tone = ctx.createOscillator();
  const envelope = ctx.createGain();
  tone.frequency.value = frequency;
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(0.09, start + 0.009);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  tone.connect(envelope).connect(ctx.destination);
  tone.start(start);
  tone.stop(start + duration);
}

export function useGardenSound(enabled: boolean) {
  const context = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      void context.current?.close().catch(() => {});
      context.current = null;
    };
  }, [enabled]);

  // Only call from a player gesture, never while restoring a saved board.
  return (cue: keyof typeof cues) => {
    if (!enabled) return;
    try {
      const ctx = context.current ??= new AudioContext();
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
      const start = ctx.currentTime;
      const spacing = cue === "over" ? 0.15 : 0.075;
      const duration = cue === "select" ? 0.11 : cue === "move" ? 0.18 : 0.42;
      cues[cue].forEach((frequency, i) => chime(ctx, frequency, start + i * spacing, duration));
    } catch {
      // Web Audio may be unavailable or blocked. Keep the board playable.
    }
  };
}
