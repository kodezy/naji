import type { BufferGeometry } from "three";

export type Vector = [x: number, y: number, z: number];

export type Part = {
  geometry: BufferGeometry;
  material: "body" | "accent" | "shadow";
  position?: Vector;
  rotation?: Vector;
  scale?: Vector;
};

export type Model = { parts: Part[]; rotation: Vector; scale: number };
