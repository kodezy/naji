import type { ModelName } from "@/components/landing/loot/models";

type Piece = { name: ModelName; at: number; size: number; drift: number; tilt: number };

export const WANDER = 0.3;

export const PIECES: readonly Piece[] = [
  { name: "chest", at: 0, size: 0.88, drift: 0.1, tilt: -0.08 },
  { name: "coin", at: 0.06, size: 0.32, drift: 0.7, tilt: 0.5 },
  { name: "rune", at: 0.115, size: 0.6, drift: -0.4, tilt: 0.22 },
  { name: "hat", at: 0.2, size: 0.84, drift: 0.1, tilt: -0.2 },
  { name: "gem", at: 0.262, size: 0.36, drift: -0.6, tilt: -0.1 },
  { name: "knife", at: 0.335, size: 0.7, drift: 0.4, tilt: 0.45 },
  { name: "adventurer", at: 0.43, size: 0.9, drift: 0, tilt: 0.06 },
  { name: "key", at: 0.5, size: 0.56, drift: 0.6, tilt: -0.5 },
  { name: "helmet", at: 0.59, size: 0.8, drift: -0.2, tilt: -0.16 },
  { name: "potion", at: 0.66, size: 0.62, drift: 0.5, tilt: 0.3 },
  { name: "coins", at: 0.76, size: 0.8, drift: 0.2, tilt: 0.05 },
  { name: "shield", at: 0.85, size: 0.74, drift: -0.3, tilt: 0.24 },
  { name: "sword", at: 0.93, size: 0.86, drift: 0.3, tilt: -0.3 },
];
