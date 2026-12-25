import type { Motion } from "./motion";
import type { TreeSound } from "./sound";
import type { Language, Milestone } from "../data";
export type Item = { event: Milestone; part: number };
export type Level = { priority: number[]; items: Item[]; links: Milestone[] };
export type Spot = Item & {
  angle: number;
  ratio: number;
  size: number;
  kind: number;
  width: number;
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
  treeOnly?: "tree" | "particles";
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
export interface Hit {
  x: number;
  y: number;
  width: number;
  height: number;
  e: Milestone;
}
