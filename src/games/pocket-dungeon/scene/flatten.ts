import { compose, multiply, type Mat4 } from "./math";
import type { Node, Solid } from "./renderer";

/** Walks a model and lists its visible meshes with their final positions. */
export function flatten(solids: Solid[], node: Node, parent: Mat4 | null, flash: Solid["flash"], rim: number): void {
  if (!node.visible) return;
  const own = compose(node.position, node.rotation, node.size);
  const matrix = parent ? multiply(parent, own) : own;
  if (node.mesh) solids.push({ mesh: node.mesh, matrix, flash, rim });
  for (const child of node.children) flatten(solids, child, matrix, flash, rim);
}
