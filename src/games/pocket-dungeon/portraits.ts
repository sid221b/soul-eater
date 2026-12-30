import type { ArtName } from "./Art";
import { lookAt, multiply, perspective, type Vec3 } from "./scene/math";
import { enemy, gate, hero, item, Kit, trinket } from "./scene/models";
import { Renderer, Sprites, type Node, type Solid } from "./scene/renderer";
import { flatten } from "./scene/flatten";

type Portraits = Partial<Record<ArtName, string>>;

const EMPTY: Portraits = {};
let portraits = EMPTY;
const listeners = new Set<() => void>();

export const getPortraits = () => portraits;
export const noPortraits = () => EMPTY;
export function watchPortraits(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function subjects(kit: Kit): Partial<Record<ArtName, { model: Node; middle: number; size: number; turn?: number }>> {
  const slime = enemy.slime(kit);
  slime.asleep!.visible = false;
  const resting = enemy.slime(kit);
  resting.awake!.visible = false;
  resting.root.size = [1.12, 0.74, 1.12];
  const locked = gate(kit);
  locked.portal.visible = false;
  const open = gate(kit);
  open.bars.visible = open.lock.visible = open.dusk.visible = false;
  return {
    hero: { model: hero(kit).root, middle: 0.44, size: 0.5 },
    slime: { model: slime.root, middle: 0.2, size: 0.42 },
    slimeRest: { model: resting.root, middle: 0.17, size: 0.42 },
    skeleton: { model: enemy.skeleton(kit).root, middle: 0.48, size: 0.52 },
    sentinel: { model: enemy.sentinel(kit).root, middle: 0.58, size: 0.72 },
    key: { model: item.key(kit), middle: -0.02, size: 0.36 },
    potion: { model: item.potion(kit), middle: 0.03, size: 0.34 },
    treasure: { model: item.treasure(kit), middle: 0.02, size: 0.38 },
    locked: { model: locked.root, middle: 0.52, size: 0.62 },
    open: { model: open.root, middle: 0.52, size: 0.62 },
    gem: { model: trinket.gem(kit), middle: 0.03, size: 0.43 },
    heart: { model: trinket.heart(kit), middle: -0.02, size: 0.44 },
    sword: { model: trinket.sword(kit), middle: 0.06, size: 0.6 },
    charm: { model: trinket.charm(kit), middle: 0.05, size: 0.44 },
    buckler: { model: trinket.buckler(kit), middle: 0, size: 0.44, turn: 0.55 },
  };
}

/** Photographs each model once, so the panels show the same characters as the board. */
export function takePortraits(): void {
  if (portraits !== EMPTY || typeof document === "undefined") return;
  try {
    const canvas = document.createElement("canvas");
    const renderer = new Renderer(canvas);
    renderer.resize(192, 192);
    const kit = new Kit(data => renderer.mesh(data));
    const sprites = new Sprites();
    const taken: Portraits = {};
    for (const [name, subject] of Object.entries(subjects(kit))) {
      const { model, middle, size, turn = 0.32 } = subject;
      const target: Vec3 = [0, middle, 0];
      const eye: Vec3 = [Math.sin(turn) * size * 7, middle + size * 2, Math.cos(turn) * size * 7];
      const solids: Solid[] = [];
      flatten(solids, model, null, [0, 0, 0, 0], 0.9);
      renderer.draw({
        camera: multiply(perspective(0.3, 1, size, size * 20), lookAt(eye, target)), eye, solids, sprites, rise: 99,
        lights: [{ at: [0.8, middle + 0.7, 1.6], color: [0.7, 0.6, 0.5], reach: 5 }],
        mood: { sun: [1.05, 1, 0.92], sky: [0.26, 0.29, 0.34], ground: [0.12, 0.12, 0.13] },
      });
      taken[name as ArtName] = canvas.toDataURL();
    }
    renderer.dispose();
    portraits = taken;
    listeners.forEach(listener => listener());
  } catch {
    // Without WebGL the flat icons stay.
  }
}
