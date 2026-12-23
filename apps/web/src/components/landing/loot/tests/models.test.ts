import { Euler, Matrix4, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { PIECES } from "@/components/landing/loot/arrangement";
import { MODELS } from "@/components/landing/loot/models";
import type { Model, Vector } from "@/components/landing/loot/models/model";

const names = Object.keys(MODELS) as (keyof typeof MODELS)[];
const ORIGIN: Vector = [0, 0, 0];
const UNIT: Vector = [1, 1, 1];

describe.each(names)("%s", (name) => {
  it("fills the circle the scene reserves for it without leaving it", () => {
    const reach = reachOf(MODELS[name]);

    expect(reach).toBeGreaterThan(0.85);
    expect(reach).toBeLessThan(1.05);
  });

  it("appears once on each side, and only one of the two is sharp", () => {
    const pieces = PIECES.filter((piece) => piece.name === name);

    expect(pieces.map(({ side }) => side).toSorted()).toEqual([-1, 1]);
    expect(pieces.filter(({ depth }) => depth === "near")).toHaveLength(1);
  });
});

function reachOf({ parts, rotation: [pitch, yaw, roll], scale }: Model): number {
  const pose = new Matrix4()
    .makeRotationFromEuler(new Euler(pitch, 0, roll))
    .multiply(new Matrix4().makeRotationY(yaw))
    .scale(new Vector3(scale, scale, scale));
  let reach = 0;

  for (const { geometry, position = ORIGIN, rotation = ORIGIN, scale: stretch = UNIT } of parts) {
    const place = new Matrix4()
      .makeRotationFromEuler(new Euler(...rotation))
      .scale(new Vector3(...stretch))
      .setPosition(...position)
      .premultiply(pose);
    const points = geometry.getAttribute("position");
    const point = new Vector3();

    for (let index = 0; index < points.count; index += 1) {
      point.fromBufferAttribute(points, index).applyMatrix4(place);
      reach = Math.max(reach, Math.hypot(point.x, point.y));
    }
  }

  return reach;
}
