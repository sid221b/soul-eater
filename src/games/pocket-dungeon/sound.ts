import { useEffect, useRef } from "react";
import type { Cue, Effect } from "./rules";
import { ENEMY_START, hitTime } from "./timeline";

/** One layer of a sound: a pitched tone, or filtered noise for anything that scrapes or thuds. */
interface Layer {
  wave: OscillatorType | "noise";
  from: number;
  to?: number;
  length: number;
  gain: number;
  delay?: number;
}

const notes = (wave: OscillatorType, pitches: number[], gap: number, length: number, gain: number): Layer[] =>
  pitches.map((from, i) => ({ wave, from, length, gain, delay: i * gap }));

/** Player sounds are bright, enemies are low, and anything that hurts has a hard thud in it. */
export const SOUNDS: Record<Cue, Layer[]> = {
  // Moving around
  step: [
    { wave: "noise", from: 900, to: 300, length: 0.06, gain: 0.5 },
    { wave: "sine", from: 150, to: 80, length: 0.07, gain: 0.3 },
  ],
  wait: [
    { wave: "triangle", from: 440, length: 0.05, gain: 0.13 },
    { wave: "triangle", from: 330, length: 0.07, gain: 0.13, delay: 0.09 },
  ],
  bump: [
    { wave: "noise", from: 320, to: 120, length: 0.09, gain: 0.6 },
    { wave: "square", from: 90, to: 60, length: 0.08, gain: 0.1 },
  ],
  locked: [
    { wave: "square", from: 210, length: 0.05, gain: 0.1 },
    { wave: "square", from: 170, length: 0.08, gain: 0.1, delay: 0.08 },
    { wave: "noise", from: 2600, length: 0.04, gain: 0.3, delay: 0.08 },
  ],
  refuse: notes("triangle", [240, 190], 0.08, 0.09, 0.2),

  // Finding and using things
  key: notes("triangle", [784, 988, 1319], 0.07, 0.24, 0.24),
  pack: [
    { wave: "sine", from: 420, to: 640, length: 0.09, gain: 0.26 },
    { wave: "sine", from: 640, to: 880, length: 0.1, gain: 0.22, delay: 0.08 },
  ],
  gems: notes("sine", [1319, 1568, 2093, 2637], 0.045, 0.16, 0.15),
  drink: [
    { wave: "sine", from: 260, to: 420, length: 0.08, gain: 0.3 },
    { wave: "sine", from: 300, to: 480, length: 0.08, gain: 0.3, delay: 0.1 },
    { wave: "sine", from: 340, to: 760, length: 0.2, gain: 0.3, delay: 0.2 },
  ],
  charm: notes("sine", [523, 784, 1047, 1568], 0.06, 0.42, 0.17),

  // Fighting
  hit: [
    { wave: "noise", from: 3200, to: 900, length: 0.08, gain: 0.85 },
    { wave: "square", from: 260, to: 110, length: 0.09, gain: 0.22, delay: 0.03 },
  ],
  defeat: [
    { wave: "noise", from: 3200, to: 500, length: 0.16, gain: 0.85 },
    { wave: "square", from: 330, to: 55, length: 0.26, gain: 0.22, delay: 0.03 },
  ],
  slimeMove: [{ wave: "sine", from: 170, to: 300, length: 0.09, gain: 0.16 }],
  skeletonMove: [
    { wave: "noise", from: 1900, length: 0.025, gain: 0.26 },
    { wave: "noise", from: 1500, length: 0.025, gain: 0.26, delay: 0.05 },
  ],
  slimeHit: [
    { wave: "sine", from: 380, to: 90, length: 0.15, gain: 0.22 },
    { wave: "noise", from: 700, to: 250, length: 0.1, gain: 0.35 },
  ],
  skeletonHit: [
    { wave: "noise", from: 2200, to: 500, length: 0.1, gain: 0.55 },
    { wave: "sawtooth", from: 230, to: 70, length: 0.17, gain: 0.24 },
  ],
  sentinelHit: [
    { wave: "noise", from: 500, to: 90, length: 0.26, gain: 0.9 },
    { wave: "sawtooth", from: 120, to: 38, length: 0.3, gain: 0.42 },
  ],
  block: [
    { wave: "triangle", from: 1180, to: 1040, length: 0.26, gain: 0.26 },
    { wave: "square", from: 1770, to: 1700, length: 0.1, gain: 0.05 },
    { wave: "noise", from: 3800, length: 0.03, gain: 0.35 },
  ],

  // Turning points
  start: notes("triangle", [196, 294, 392], 0.1, 0.3, 0.24),
  clear: notes("triangle", [392, 523, 659, 784], 0.08, 0.28, 0.24),
  upgrade: notes("triangle", [523, 784, 1047], 0.06, 0.3, 0.22),
  won: notes("triangle", [523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.38, 0.26),
  dead: [
    ...notes("triangle", [330, 262, 208, 147], 0.17, 0.4, 0.28),
    { wave: "noise", from: 260, to: 80, length: 0.5, gain: 0.5, delay: 0.5 },
  ],
  tap: [{ wave: "triangle", from: 700, length: 0.035, gain: 0.12 }],
};

export interface Timed {
  cue: Cue;
  at: number;
}

const isEnemyMove = (cue: Cue) => cue === "slimeMove" || cue === "skeletonMove";
const isEnemyHit = (cue: Cue) => cue === "slimeHit" || cue === "skeletonHit" || cue === "sentinelHit" || cue === "block";

/**
 * Spaces out one turn's cues, in seconds: you, then the enemies. Hits land one after another so
 * each can be counted. Footsteps play once per kind, so a crowd doesn't turn into a racket.
 */
export function schedule(effects: Effect[]): Timed[] {
  const result: Timed[] = [];
  let yours = 0;
  let hits = 0;
  for (const effect of effects) {
    if (effect.type !== "sound") continue;
    const { cue } = effect;
    if (isEnemyMove(cue)) {
      if (!result.some(other => other.cue === cue)) result.push({ cue, at: cue === "slimeMove" ? ENEMY_START : ENEMY_START + 0.03 });
    } else if (isEnemyHit(cue)) {
      result.push({ cue, at: hitTime(hits++) });
    } else if (cue === "dead") {
      result.push({ cue, at: hitTime(hits) + 0.12 });
    } else {
      result.push({ cue, at: yours++ * 0.07 });
    }
  }
  return result;
}

interface Output {
  context: AudioContext;
  input: AudioNode;
  noise: AudioBuffer;
}

function open(): Output {
  const context = new AudioContext();
  // Several enemies can strike at once. The compressor keeps that from clipping.
  const compressor = context.createDynamicsCompressor();
  const master = context.createGain();
  master.gain.value = 0.55;
  master.connect(compressor).connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return { context, input: master, noise };
}

function sound({ context, input, noise }: Output, layer: Layer, start: number, pitch: number) {
  const begin = start + (layer.delay ?? 0);
  const end = begin + layer.length;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, begin);
  envelope.gain.exponentialRampToValueAtTime(layer.gain, begin + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  envelope.connect(input);

  const sweep = (frequency: AudioParam) => {
    frequency.setValueAtTime(layer.from * pitch, begin);
    if (layer.to) frequency.exponentialRampToValueAtTime(layer.to * pitch, end);
  };
  if (layer.wave === "noise") {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = "bandpass";
    sweep(filter.frequency);
    source.connect(filter).connect(envelope);
    source.start(begin, Math.random() * 0.4);
    source.stop(end);
  } else {
    const source = context.createOscillator();
    source.type = layer.wave;
    sweep(source.frequency);
    source.connect(envelope);
    source.start(begin);
    source.stop(end);
  }
}

/** Returns a player for cues. Only call it from an input event, or browsers will keep it silent. */
export function useDungeonSound(enabled: boolean) {
  const output = useRef<Output | null>(null);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      void output.current?.context.close().catch(() => {});
      output.current = null;
    };
  }, [enabled]);

  return (cues: Cue | Effect[], on = enabled) => {
    if (!on) return;
    try {
      const out = output.current ??= open();
      if (out.context.state !== "running") void out.context.resume().catch(() => {});
      const now = out.context.currentTime;
      for (const { cue, at } of typeof cues === "string" ? [{ cue: cues, at: 0 }] : schedule(cues)) {
        // A little drift keeps repeated steps and blows from sounding mechanical.
        const pitch = 0.96 + Math.random() * 0.08;
        const steady = SOUNDS[cue].length > 2;
        for (const layer of SOUNDS[cue]) sound(out, layer, now + at, steady ? 1 : pitch);
      }
    } catch {
      // Web Audio may be missing or blocked. The game plays on without it.
    }
  };
}
