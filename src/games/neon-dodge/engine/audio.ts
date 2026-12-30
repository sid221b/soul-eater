import type { SimEvent } from "../core/types";

interface Tone {
  type: OscillatorType;
  from: number;
  to?: number;
  duration: number;
  gain: number;
  delay?: number;
}

/** Short synthesized effects. The audio context is only created by `unlock`, after a gesture. */
export class SoundEffects {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private volume = 0.6;

  configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    if (this.master) this.master.gain.value = enabled ? volume : 0;
  }

  unlock(): void {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.enabled ? this.volume : 0;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === "suspended") void this.context.resume().catch(() => {});
    } catch {
      // Audio is optional. Without it the game plays silently.
      this.context = null;
      this.master = null;
    }
  }

  play(event: SimEvent): void {
    switch (event.type) {
      case "orb": {
        const pitch = 520 * 2 ** ((event.chain - 1) / 6);
        return this.tones({ type: "sine", from: pitch, to: pitch * 1.5, duration: 0.11, gain: 0.35 });
      }
      case "hit":
        return this.tones(
          { type: "sawtooth", from: 210, to: 60, duration: 0.32, gain: 0.4 },
          { type: "square", from: 95, to: 45, duration: 0.24, gain: 0.25 },
        );
      case "block":
        return this.tones({ type: "triangle", from: 880, to: 330, duration: 0.24, gain: 0.45 });
      case "pulse":
        return this.tones({ type: "sine", from: 150, to: 520, duration: 0.26, gain: 0.4 });
      case "warning":
        return this.tones({ type: "triangle", from: 330, duration: 0.05, gain: 0.12 });
      case "windup":
        return this.tones({ type: "triangle", from: 260, to: 420, duration: 0.3, gain: 0.16 });
      case "dash":
        return this.tones({ type: "sawtooth", from: 420, to: 130, duration: 0.2, gain: 0.14 });
      case "shieldReady":
        return this.tones(
          { type: "sine", from: 660, duration: 0.08, gain: 0.22 },
          { type: "sine", from: 990, duration: 0.12, gain: 0.22, delay: 0.08 },
        );
      case "upgradeReady":
        return this.tones(
          { type: "triangle", from: 440, duration: 0.1, gain: 0.3 },
          { type: "triangle", from: 660, duration: 0.16, gain: 0.3, delay: 0.09 },
        );
      case "upgraded":
        return this.tones({ type: "triangle", from: 520, to: 1040, duration: 0.18, gain: 0.32 });
      case "won":
        return this.tones(
          ...[523, 659, 784, 1047].map((from, i) => ({
            type: "triangle" as const,
            from,
            duration: 0.24,
            gain: 0.34,
            delay: i * 0.12,
          })),
        );
      case "lost":
        return this.tones(
          ...[392, 311, 233].map((from, i) => ({
            type: "triangle" as const,
            from,
            to: from * 0.94,
            duration: 0.3,
            gain: 0.34,
            delay: i * 0.17,
          })),
        );
    }
  }

  /** A short blip so volume changes can be heard. */
  preview(): void {
    this.tones({ type: "sine", from: 620, to: 900, duration: 0.1, gain: 0.35 });
  }

  destroy(): void {
    void this.context?.close().catch(() => {});
    this.context = null;
    this.master = null;
  }

  private tones(...tones: Tone[]): void {
    const { context, master } = this;
    if (!context || !master || !this.enabled || context.state !== "running") return;
    for (const tone of tones) {
      const start = context.currentTime + (tone.delay ?? 0);
      const end = start + tone.duration;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(tone.from, start);
      if (tone.to) oscillator.frequency.exponentialRampToValueAtTime(tone.to, end);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.gain, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(master);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  }
}
