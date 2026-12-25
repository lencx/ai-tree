import type { Motion } from "./motion";
import type { TreeSound } from "./sound";
import type { Language, Milestone } from "../data";
export type Item = { event: Milestone; part: number };
export type Level = { priority: number[]; items: Item[]; links: Milestone[] };
export type Spot = {
  event: Milestone;
  angle: number;
  ratio: number;
  kind: number;
  r: number;
};
export interface Frame {
  t: number;
  lang: Language;
  rotation?: number;
  ambient?: number | null;
  warp?: number;
  voyage?: number;
  highlightId?: number;
  orbit?: number | null;
  travel?: number;
  motion?: Motion;
  sound?: TreeSound;
  treeOnly?: "tree" | "particles" | "globe" | "floating";
  effectTime?: number;
  variant?: number;
}
export interface Burst {
  id: number;
  z: number;
  x: number;
  y: number;
  t: number;
  tx: number;
  ty: number;
  fuse: number;
  c: number;
  r: number;
  hero?: boolean;
}
