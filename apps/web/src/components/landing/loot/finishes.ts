import { Color } from "three";

type Surface = { color: Color; metalness: number; roughness: number };

export type Finish = { body: Surface; accent: Surface };

const SILVER: Surface = { color: new Color("#d4d4d6"), metalness: 1, roughness: 0.26 };
const ONYX: Surface = { color: new Color("#58585a"), metalness: 0.9, roughness: 0.38 };
const PEARL: Surface = { color: new Color("#dededf"), metalness: 0, roughness: 0.38 };

export const FINISHES: readonly Finish[] = [
  { body: SILVER, accent: ONYX },
  { body: ONYX, accent: SILVER },
  { body: PEARL, accent: ONYX },
];
