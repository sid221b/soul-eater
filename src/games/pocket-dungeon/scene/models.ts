import type { EnemyKind, ItemKind } from "../model";
import { node, type Mesh, type Node } from "./renderer";
import { Sculpt } from "./sculpt";

const GOLD = "#ffc93a";
const STEEL = "#dfe8ee";
const DARK = "#1b2023";
const BONE = "#f4ead2";
const RED = "#ff4a2e";
const GREEN = "#3df09a";

/** Sculpts each part once and hands out shared meshes. */
export class Kit {
  private meshes = new Map<string, Mesh>();
  constructor(private upload: (data: number[]) => Mesh) {}

  part(name: string, build: (sculpt: Sculpt) => Sculpt): Mesh {
    let mesh = this.meshes.get(name);
    if (!mesh) this.meshes.set(name, mesh = this.upload(build(new Sculpt()).data));
    return mesh;
  }
}

/** A character standing at the origin and facing the camera, with the parts that get animated. */
export interface Figure {
  root: Node;
  body: Node;
  head?: Node;
  /** Swings when attacking. */
  arm?: Node;
  /** Swings while walking. */
  legs?: Node[];
  awake?: Node;
  asleep?: Node;
  shield?: Node;
  lamp?: Node;
}

export function hero(kit: Kit): Figure {
  const head = node(kit.part("hero-head", s => s
    .paint("#6aa0ff").at(0, 0.02, 0).ball(0.215, 1, 20)
    .at(0, 0.13, -0.12, -0.9).rod(0.13, 0.01, 0.24)
    .paint("#3f78ea").at(0, 0, 0.055, 0.12).ring(0.165, 0.045, 24)
    .paint("#ffd9ae", { gloss: 0.25 }).at(0, -0.005, 0.075).ball(0.155, 1, 18)
    .paint(DARK, { gloss: 0.9 }).at(-0.058, 0.005, 0.215).ball(0.026, 1.35, 8).at(0.058, 0.005, 0.215).ball(0.026, 1.35, 8)
    .paint("#f59a7d").at(-0.1, -0.045, 0.19).ball(0.024, 0.7, 8).at(0.1, -0.045, 0.19).ball(0.024, 0.7, 8)), [0, 0.57, 0]);
  const arm = node(kit.part("hero-arm", s => s
    .paint("#3f78ea").at(0, 0.02, 0, 1.9).rod(0.05, 0.075, 0.19)
    .paint("#ffd9ae").at(0, -0.05, 0.19).ball(0.055, 1, 10)
    .paint("#8a5a34").at(0, -0.09, 0.19).rod(0.024, 0.024, 0.13)
    .paint(GOLD, { gloss: 0.8 }).at(0, 0.05, 0.19).block(0.17, 0.035, 0.055, 0.012).at(0, -0.1, 0.19).ball(0.034, 1, 8)
    .paint(STEEL, { gloss: 1 }).at(0, 0.24, 0.19).block(0.065, 0.35, 0.026, 0.012).at(0, 0.415, 0.19).crystal(0.034, 0.16, 4)), [0.235, 0.36, 0]);
  const lamp = node(kit.part("hero-lamp", s => s
    .paint("#3f78ea").at(0, 0.02, 0, 1.9).rod(0.05, 0.075, 0.17)
    .paint("#ffd9ae").at(0, -0.05, 0.17).ball(0.055, 1, 10)
    .paint("#5a4632").at(0, -0.1, 0.18).block(0.12, 0.03, 0.12, 0.01).at(0, -0.24, 0.18).block(0.12, 0.03, 0.12, 0.01)
    .paint("#ffc266", { glow: 1 }).at(0, -0.17, 0.18).block(0.085, 0.11, 0.085, 0.015)), [-0.235, 0.36, 0]);
  const shield = node(kit.part("hero-shield", s => s
    .paint("#3f78ea").at(0, 0.02, 0, 1.9).rod(0.05, 0.075, 0.17)
    .paint("#a8713f").at(0, -0.05, 0.2, Math.PI / 2).lathe([[0, 0], [0.19, 0], [0.19, 0.03], [0, 0.07]], 20)
    .paint(GOLD, { gloss: 0.8 }).at(0, -0.05, 0.225).ring(0.18, 0.024, 24)
    .paint(STEEL, { gloss: 1 }).at(0, -0.05, 0.27).ball(0.05, 1, 12)), [-0.22, 0.38, 0]);
  shield.visible = false;
  const body = node(kit.part("hero-body", s => s
    .paint("#2458c9").lathe([[0, 0.03], [0.26, 0.03], [0.28, 0.08], [0.22, 0.26], [0.15, 0.42], [0, 0.47]], 20)
    .paint(GOLD, { gloss: 0.6 }).lathe([[0.27, 0.05], [0.292, 0.07], [0.286, 0.105], [0.262, 0.115]], 20)
    .lathe([[0.215, 0.235], [0.238, 0.25], [0.232, 0.285], [0.205, 0.295]], 20)
    .at(0, 0.265, 0.225).block(0.085, 0.075, 0.03, 0.01)
    .paint("#4a3424").at(-0.1, 0.03, 0.1).ball(0.075, 0.7, 10).at(0.1, 0.03, 0.1).ball(0.075, 0.7, 10)), [0, 0, 0], head, arm, lamp, shield);
  return { root: node(null, [0, 0, 0], body), body, head, arm, shield, lamp };
}

function slime(kit: Kit): Figure {
  const awake = node(kit.part("slime-awake", s => s
    .paint("#ffffff", { gloss: 0.9 }).at(-0.11, 0.24, 0.25).ball(0.072, 1.15, 12).at(0.11, 0.24, 0.25).ball(0.072, 1.15, 12)
    .paint(DARK, { gloss: 1 }).at(-0.1, 0.235, 0.305).ball(0.038, 1.2, 10).at(0.1, 0.235, 0.305).ball(0.038, 1.2, 10)
    .at(0, 0.125, 0.33, -0.2).block(0.13, 0.03, 0.03, 0.012)));
  const asleep = node(kit.part("slime-asleep", s => s
    .paint(DARK, { gloss: 0.5 }).at(-0.115, 0.21, 0.3, -0.3).block(0.115, 0.024, 0.03, 0.01)
    .at(0.115, 0.21, 0.3, -0.3).block(0.115, 0.024, 0.03, 0.01)));
  const body = node(kit.part("slime-body", s => s
    .paint("#a55cff", { gloss: 1, glow: 0.12 })
    .lathe([[0, 0.01], [0.3, 0.01], [0.355, 0.06], [0.35, 0.14], [0.31, 0.25], [0.23, 0.35], [0.12, 0.41], [0, 0.425]], 26)
    .paint("#7d3bd6", { gloss: 1 }).lathe([[0.3, 0.005], [0.385, 0.015], [0.36, 0.055], [0.3, 0.06]], 26)
    .paint("#e6ccff", { gloss: 1, glow: 0.35 }).at(-0.13, 0.35, 0.12, 0.5, 0, 0.5).ball(0.05, 0.6, 10).at(-0.05, 0.4, 0.09, 0.4).ball(0.022, 0.7, 8)), [0, 0, 0], awake, asleep);
  return { root: node(null, [0, 0, 0], body), body, awake, asleep };
}

function skeleton(kit: Kit): Figure {
  const head = node(kit.part("skeleton-head", s => s
    .paint(BONE, { gloss: 0.3 }).at(0, 0.05, 0).block(0.36, 0.29, 0.32, 0.09).at(0, -0.12, 0.03).block(0.22, 0.09, 0.23, 0.03)
    .paint(DARK).at(-0.088, 0.03, 0.135).ball(0.07, 1.1, 12).at(0.088, 0.03, 0.135).ball(0.07, 1.1, 12)
    .at(0, -0.045, 0.16).block(0.04, 0.05, 0.03, 0.012)
    .at(-0.05, -0.12, 0.146).block(0.014, 0.07, 0.01, 0.002).at(0, -0.12, 0.146).block(0.014, 0.07, 0.01, 0.002).at(0.05, -0.12, 0.146).block(0.014, 0.07, 0.01, 0.002)
    .paint(RED, { glow: 1 }).at(-0.088, 0.03, 0.195).ball(0.026, 1, 8).at(0.088, 0.03, 0.195).ball(0.026, 1, 8)), [0, 0.72, 0.01]);
  const arm = node(kit.part("skeleton-arm", s => s
    .paint(BONE, { gloss: 0.3 }).at(0, 0, 0).ball(0.05, 1, 8).at(0, 0, 0, 1.9).rod(0.03, 0.026, 0.2).at(0, -0.065, 0.19).ball(0.045, 1, 8)
    .paint("#77604a").at(0, -0.14, 0.19).rod(0.022, 0.022, 0.13)
    .paint("#9a7a5a", { gloss: 0.5 }).at(0, 0, 0.19).block(0.15, 0.03, 0.045, 0.01)
    .paint("#b9b3a6", { gloss: 0.7 }).at(0, 0.17, 0.19).block(0.075, 0.3, 0.024, 0.01).at(0.015, 0.33, 0.19, 0, 0, 0.4).block(0.05, 0.07, 0.022, 0.01)), [0.19, 0.47, 0]);
  const leg = (x: number) => node(kit.part("skeleton-leg", s => s
    .paint(BONE, { gloss: 0.3 }).at(0, -0.21, 0).rod(0.03, 0.026, 0.22).at(0, -0.21, 0.03).block(0.09, 0.05, 0.14, 0.02)), [x, 0.235, 0]);
  const legs = [leg(-0.075), leg(0.075)];
  const body = node(kit.part("skeleton-body", s => s
    .paint(BONE, { gloss: 0.3 }).at(0, 0.24, -0.02).rod(0.032, 0.032, 0.34)
    .at(0, 0.5, 0).block(0.34, 0.05, 0.13, 0.022).at(0, 0.425, 0).block(0.29, 0.045, 0.15, 0.02).at(0, 0.355, 0).block(0.23, 0.045, 0.13, 0.02)
    .at(0, 0.24, 0).block(0.2, 0.07, 0.12, 0.025)
    .at(-0.19, 0.49, 0).ball(0.05, 1, 8).at(-0.19, 0.49, 0, 2.7).rod(0.03, 0.026, 0.22).at(-0.19, 0.28, 0.09).ball(0.045, 1, 8)), [0, 0, 0], head, arm, ...legs);
  return { root: node(null, [0, 0, 0], body), body, head, arm, legs };
}

function sentinel(kit: Kit): Figure {
  const head = node(kit.part("sentinel-head", s => s
    .paint("#7c89a6", { gloss: 0.35 }).at(0, 0.03, 0).block(0.34, 0.31, 0.33, 0.06)
    .paint("#5b6784", { gloss: 0.4 }).at(0, 0.21, -0.01).block(0.08, 0.13, 0.36, 0.03)
    .paint(DARK).at(0, 0.02, 0.15).block(0.27, 0.085, 0.05, 0.015).at(0, -0.075, 0.155).block(0.045, 0.14, 0.03, 0.01)
    .paint(RED, { glow: 1.2 }).at(-0.07, 0.02, 0.175).block(0.075, 0.034, 0.02, 0.008).at(0.07, 0.02, 0.175).block(0.075, 0.034, 0.02, 0.008)), [0, 0.8, 0]);
  const arm = node(kit.part("sentinel-arm", s => s
    .paint("#7c89a6", { gloss: 0.35 }).at(0, 0, 0).block(0.19, 0.18, 0.24, 0.05)
    .paint("#4b556d", { gloss: 0.3 }).at(0, -0.12, 0.08, 0.5).block(0.12, 0.25, 0.12, 0.03).at(0, -0.21, 0.19).block(0.12, 0.11, 0.12, 0.03)
    .paint("#5a4632").at(0, -0.55, 0.22).rod(0.026, 0.026, 1.12)
    .paint(STEEL, { gloss: 0.9 }).at(0, 0.55, 0.22).block(0.05, 0.13, 0.05, 0.015).at(0, 0.62, 0.22).crystal(0.045, 0.24, 4)
    .at(0.085, 0.5, 0.22, 0, 0, 0.15).block(0.16, 0.2, 0.028, 0.012)), [0.31, 0.58, 0]);
  const body = node(kit.part("sentinel-body", s => s
    .paint("#8d8f8c").at(0, 0.045, 0).block(0.74, 0.09, 0.74, 0.03)
    .paint("#4b556d", { gloss: 0.3 }).at(0, 0.24, 0).block(0.42, 0.32, 0.34, 0.05)
    .paint("#66738f", { gloss: 0.35 }).at(0, 0.5, 0).block(0.5, 0.28, 0.38, 0.07)
    .paint(RED, { glow: 0.7 }).at(0, 0.52, 0.19).crystal(0.05, 0.13, 4)
    .paint("#7c89a6", { gloss: 0.35 }).at(-0.31, 0.58, 0).block(0.19, 0.18, 0.24, 0.05)
    .paint("#4b556d", { gloss: 0.3 }).at(-0.31, 0.42, 0.02).block(0.12, 0.24, 0.12, 0.03).at(-0.3, 0.29, 0.05).block(0.13, 0.12, 0.13, 0.03)), [0, 0, 0], head, arm);
  return { root: node(null, [0, 0, 0], body), body, head, arm };
}

export const enemy: Record<EnemyKind, (kit: Kit) => Figure> = { slime, skeleton, sentinel };

/** Pickups are centered on the origin, so they can float and spin. */
export const item: Record<ItemKind, (kit: Kit) => Node> = {
  key: kit => node(kit.part("key", s => s
    .paint("#ffb81f", { gloss: 0.7, glow: 0.1 }).at(0, 0.17, 0).ring(0.115, 0.042, 22)
    .at(0, -0.29, 0).rod(0.038, 0.038, 0.36).at(0.08, -0.25, 0).block(0.13, 0.055, 0.06, 0.015).at(0.065, -0.15, 0).block(0.1, 0.055, 0.06, 0.015)
    .paint("#ff9d2e", { gloss: 1 }).at(0, 0.055, 0).ball(0.055, 0.7, 10))),
  potion: kit => node(kit.part("potion", s => s
    .paint("#ff5cb4", { gloss: 1, glow: 0.3 }).lathe([[0, -0.24], [0.13, -0.24], [0.2, -0.16], [0.215, -0.06], [0.19, 0.02], [0, 0.02]], 20)
    .paint("#ffe3f2", { gloss: 1 }).lathe([[0.19, 0.02], [0.13, 0.09], [0.075, 0.13], [0.07, 0.2], [0.095, 0.215], [0.095, 0.245], [0, 0.245]], 20)
    .paint("#a8713f").at(0, 0.24, 0).rod(0.062, 0.072, 0.075)
    .paint("#ffffff", { glow: 0.6, gloss: 1 }).at(-0.1, -0.05, 0.165).ball(0.032, 1.5, 8).at(-0.055, 0.02, 0.175).ball(0.014, 1, 6))),
  treasure: kit => node(kit.part("treasure", s => s
    .paint("#9a5f30").at(0, -0.12, 0.02).block(0.52, 0.24, 0.36, 0.03)
    .paint("#3a2415").at(0, 0.005, 0.02).block(0.46, 0.02, 0.3, 0.005)
    .paint("#9a5f30").at(0, 0.14, -0.215, -0.5).block(0.52, 0.3, 0.09, 0.035)
    .paint(GOLD, { gloss: 0.9 }).at(-0.19, -0.12, 0.02).block(0.06, 0.255, 0.385, 0.015).at(0.19, -0.12, 0.02).block(0.06, 0.255, 0.385, 0.015)
    .at(-0.19, 0.14, -0.215, -0.5).block(0.06, 0.32, 0.11, 0.015).at(0.19, 0.14, -0.215, -0.5).block(0.06, 0.32, 0.11, 0.015)
    .at(0, -0.06, 0.205).block(0.1, 0.12, 0.03, 0.012)
    .paint("#3fd2ff", { gloss: 1, glow: 0.35 }).at(-0.13, 0.07, 0.03, 0.3, 0.2, 0.3).crystal(0.1, 0.22).at(0.03, 0.1, -0.01, -0.2, 0.6, -0.2).crystal(0.12, 0.27).at(0.16, 0.06, 0.05, 0.3, 0.1, -0.4).crystal(0.085, 0.2)
    .paint("#b5f1ff", { gloss: 1, glow: 0.35 }).at(-0.04, 0.05, 0.12, 0.5, 0.4, 0.2).crystal(0.07, 0.16))),
};

/** How far off the floor each pickup rests. */
export const HOVER: Record<ItemKind, number> = { key: 0.54, potion: 0.42, treasure: 0.31 };

export interface Gate {
  root: Node;
  bars: Node;
  lock: Node;
  portal: Node;
  /** The faint light behind the bars while the gate is shut. */
  dusk: Node;
}

export function gate(kit: Kit): Gate {
  const bars = node(kit.part("gate-bars", s => {
    s.paint("#5fd6a0", { gloss: 0.8, glow: 0.12 });
    for (const x of [-0.2, -0.067, 0.067, 0.2]) s.at(x, 0.02, 0.02).rod(0.024, 0.024, Math.abs(x) > 0.1 ? 0.66 : 0.76, 8);
    return s.at(0, 0.24, 0.02).block(0.5, 0.045, 0.04, 0.01).at(0, 0.54, 0.02).block(0.5, 0.045, 0.04, 0.01);
  }));
  const lock = node(kit.part("gate-lock", s => s
    .paint(STEEL, { gloss: 0.9 }).at(0, 0.09, 0).ring(0.065, 0.02, 16)
    .paint("#ffffff", { gloss: 0.6, glow: 0.12 }).at(0, -0.01, 0).block(0.2, 0.16, 0.085, 0.025)
    .paint(DARK).at(0, 0, 0.045).ball(0.026, 1, 8).at(0, -0.035, 0.044).block(0.018, 0.05, 0.01, 0.003)), [0, 0.36, 0.1]);
  const portal = node(kit.part("gate-portal", s => s
    .paint("#12b85e", { glow: 0.7 }).at(0, 0.29, -0.07).block(0.52, 0.58, 0.02, 0.005)
    .at(0, 0.58, -0.07, Math.PI / 2).rod(0.26, 0.26, 0.02, 24)));
  const dusk = node(kit.part("gate-dusk", s => s
    .paint("#0f5a3a", { glow: 0.35 }).at(0, 0.29, -0.07).block(0.52, 0.58, 0.02, 0.005)
    .at(0, 0.58, -0.07, Math.PI / 2).rod(0.26, 0.26, 0.02, 24)));
  const arch = kit.part("gate-arch", s => {
    s.paint("#b9b6aa");
    for (const x of [-0.36, 0.36]) {
      s.at(x, 0.09, 0).block(0.26, 0.18, 0.44, 0.035).at(x, 0.28, 0).block(0.2, 0.21, 0.36, 0.03).at(x, 0.49, 0).block(0.22, 0.21, 0.38, 0.03);
    }
    for (let i = 0; i < 7; i++) {
      const angle = (i + 0.5) / 7 * Math.PI;
      s.paint(i === 3 ? "#d8d4c6" : i % 2 ? "#b9b6aa" : "#a8a59a").at(Math.cos(angle) * 0.37, 0.59 + Math.sin(angle) * 0.37, 0, 0, 0, angle - Math.PI / 2)
        .block(0.19, i === 3 ? 0.27 : 0.21, i === 3 ? 0.44 : 0.36, 0.03);
    }
    return s.paint(GREEN, { glow: 1 }).at(0, 0.97, 0.225).crystal(0.055, 0.14, 4)
      .at(-0.36, 0.38, 0.19).crystal(0.035, 0.1, 4).at(0.36, 0.38, 0.19).crystal(0.035, 0.1, 4);
  });
  return { root: node(arch, [0, 0, 0], bars, lock, portal, dusk), bars, lock, portal, dusk };
}

/** Things that only appear in menus. */
export const trinket = {
  gem: (kit: Kit) => node(kit.part("gem", s => s.paint("#3fd2ff", { gloss: 1, glow: 0.25 }).crystal(0.32, 0.76, 6))),
  heart: (kit: Kit) => node(kit.part("heart", s => {
    const outline = Array.from({ length: 32 }, (_, i): [number, number] => {
      const t = i / 32 * Math.PI * 2;
      return [16 * Math.sin(t) ** 3 / 42, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 42];
    });
    return s.paint(RED, { gloss: 0.9, glow: 0.15 }).extrude(outline, 0.3, 0.72);
  })),
  sword: (kit: Kit) => node(kit.part("sword", s => s
    .paint(STEEL, { gloss: 1 }).at(0, 0.16, 0).block(0.15, 0.6, 0.05, 0.03).at(0, 0.46, 0).crystal(0.08, 0.3, 4)
    .paint(GOLD, { gloss: 0.9 }).at(0, -0.17, 0).block(0.42, 0.08, 0.11, 0.03).at(0, -0.44, 0).ball(0.07, 1, 12)
    .paint("#8a5a34").at(0, -0.4, 0).rod(0.045, 0.045, 0.22))),
  charm: (kit: Kit) => node(kit.part("charm", s => s
    .paint(GOLD, { gloss: 0.9 }).at(0, 0.36, 0).ring(0.1, 0.035, 18).at(0, -0.04, 0).ring(0.3, 0.05, 30)
    .paint("#ff5cb4", { gloss: 1, glow: 0.2 }).at(0, -0.04, 0).ball(0.29, 1, 20)
    .paint("#ffffff", { glow: 0.5 }).at(0, -0.04, 0.27).block(0.09, 0.28, 0.1, 0.02).at(0, -0.04, 0.27).block(0.28, 0.09, 0.1, 0.02))),
  buckler: (kit: Kit) => node(kit.part("buckler", s => s
    .paint("#a8713f").at(0, 0, 0, Math.PI / 2).lathe([[0, -0.03], [0.36, -0.03], [0.36, 0.03], [0.2, 0.09], [0, 0.11]], 28)
    .paint(GOLD, { gloss: 0.9 }).at(0, 0, 0.03).ring(0.36, 0.05, 30)
    .paint(STEEL, { gloss: 1 }).at(0, 0, 0.1).ball(0.12, 1, 16))),
};
