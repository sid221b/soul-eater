/** Pure types for the Laser Lab puzzle, with no DOM or React references. */

export type Direction = "N" | "E" | "S" | "W";
export type Orientation = "slash" | "backslash";

export interface Pos {
  x: number;
  y: number;
}

export interface Emitter {
  pos: Pos;
  dir: Direction;
}

export interface Target {
  pos: Pos;
}

export interface Mirror {
  pos: Pos;
  orientation: Orientation;
  fixed: boolean;
}

export interface Level {
  id: number;
  name: string;
  cols: number;
  rows: number;
  emitter: Emitter;
  target: Target;
  walls: Pos[];
  mirrors: Mirror[];
}

export interface BeamSegment {
  from: Pos;
  to: Pos;
  dir: Direction;
}

export type BeamEnd = "target" | "wall" | "bounds" | "loop" | "emitter";

export interface BeamResult {
  segments: BeamSegment[];
  solved: boolean;
  looped: boolean;
  endReason: BeamEnd;
}
