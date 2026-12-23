import type { ModelName } from "@/components/landing/loot/models";

export const DEPTHS = {
  far: { scale: 0.62, blur: 2.5, opacity: 0.4, give: 0.45 },
  middle: { scale: 0.8, blur: 1.5, opacity: 0.55, give: 0.7 },
  near: { scale: 1, blur: 0, opacity: 0.75, give: 1 },
} as const;

export type Depth = keyof typeof DEPTHS;

export type Piece = { name: ModelName; depth: Depth; side: -1 | 1; size: number; tilt: number };

export const PIECES: readonly Piece[] = [
  { name: "sniperRifle", depth: "near", side: 1, size: 0.91, tilt: 0.12 },
  { name: "supplyCase", depth: "near", side: -1, size: 0.76, tilt: -0.06 },
  { name: "tacticalGloves", depth: "near", side: 1, size: 0.78, tilt: 0.05 },
  { name: "clawKnife", depth: "near", side: -1, size: 0.75, tilt: 0.1 },
  { name: "scimitar", depth: "near", side: 1, size: 0.71, tilt: -0.05 },
  { name: "sword", depth: "near", side: -1, size: 0.71, tilt: 0.05 },
  { name: "hornedHelmet", depth: "near", side: 1, size: 0.69, tilt: -0.08 },
  { name: "coins", depth: "near", side: -1, size: 0.66, tilt: 0.05 },
  { name: "cloak", depth: "near", side: 1, size: 0.66, tilt: 0.1 },
  { name: "chainWhip", depth: "near", side: -1, size: 0.64, tilt: 0.08 },
  { name: "dragonShield", depth: "near", side: -1, size: 0.62, tilt: 0.12 },
  { name: "crown", depth: "near", side: 1, size: 0.49, tilt: -0.14 },
  { name: "coin", depth: "near", side: -1, size: 0.31, tilt: 0.15 },
  { name: "supplyCase", depth: "middle", side: 1, size: 0.62, tilt: 0.15 },
  { name: "tacticalGloves", depth: "middle", side: -1, size: 0.62, tilt: -0.2 },
  { name: "hornedHelmet", depth: "middle", side: -1, size: 0.56, tilt: 0.16 },
  { name: "chainWhip", depth: "middle", side: 1, size: 0.55, tilt: -0.3 },
  { name: "dragonShield", depth: "middle", side: 1, size: 0.55, tilt: -0.15 },
  { name: "crown", depth: "middle", side: -1, size: 0.42, tilt: 0.2 },
  { name: "coin", depth: "middle", side: 1, size: 0.27, tilt: -0.2 },
  { name: "sniperRifle", depth: "far", side: -1, size: 0.78, tilt: -0.15 },
  { name: "clawKnife", depth: "far", side: 1, size: 0.62, tilt: -0.3 },
  { name: "sword", depth: "far", side: 1, size: 0.6, tilt: 0.3 },
  { name: "scimitar", depth: "far", side: -1, size: 0.6, tilt: 0.25 },
  { name: "cloak", depth: "far", side: -1, size: 0.55, tilt: -0.2 },
  { name: "coins", depth: "far", side: 1, size: 0.53, tilt: -0.1 },
];
