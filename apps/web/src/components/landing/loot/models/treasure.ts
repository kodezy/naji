import { type BufferGeometry, SphereGeometry } from "three";

import { box, lathe, type Point, shade, tube } from "@/components/landing/loot/geometry";
import { emblem } from "@/components/landing/loot/models/emblem";
import type { Model, Part, Vector } from "@/components/landing/loot/models/model";

const STACKED_RADIUS = 0.36;
const STACKED_THICKNESS = 0.12;
const FACING: Vector = [Math.PI / 2, 0, 0];

const rimBead = shade(new SphereGeometry(0.035, 10, 8));
const stackedCoin = coinDisc(STACKED_RADIUS, STACKED_THICKNESS);

export const supplyCase: Model = {
  parts: [
    { geometry: box(1.4, 0.52, 0.86, 0.06), material: "accent", position: [0, -0.3, 0] },
    { geometry: box(1.4, 0.32, 0.86, 0.09), material: "accent", position: [0, 0.16, 0] },
    { geometry: box(1.43, 0.04, 0.89, 0.015), material: "body", position: [0, -0.02, 0] },
    ...[-0.62, 0.62].flatMap((x): Part[] => [
      ...[-0.36, 0.36].flatMap((z): Part[] => [
        { geometry: box(0.24, 0.2, 0.22, 0.05), material: "body", position: [x, -0.49, z] },
        { geometry: box(0.24, 0.17, 0.22, 0.05), material: "body", position: [x, 0.26, z] },
      ]),
      { geometry: box(0.07, 0.12, 0.42, 0.02), material: "body", position: [x * 1.15, -0.22, 0] },
    ]),
    ...[-0.42, 0.42].flatMap((x): Part[] => [
      { geometry: box(0.15, 0.25, 0.07), material: "body", position: [x, -0.02, 0.45] },
      { geometry: box(0.09, 0.07, 0.04, 0.01), material: "accent", position: [x, -0.07, 0.49] },
    ]),
    { geometry: box(0.52, 0.44, 0.05, 0.02), material: "accent", position: [0, -0.3, 0.43] },
    { geometry: emblem(0.2, 0.03), material: "body", position: [0, -0.3, 0.475] },
    {
      geometry: tube(
        [
          [-0.3, 0.3, 0],
          [-0.27, 0.46, 0],
          [-0.16, 0.5, 0],
          [0.16, 0.5, 0],
          [0.27, 0.46, 0],
          [0.3, 0.3, 0],
        ],
        () => 0.04,
      ),
      material: "body",
    },
  ],
  rotation: [0.36, -0.5, 0],
  scale: 0.97,
};

export const coin: Model = {
  parts: [
    { geometry: coinDisc(1, 0.22), material: "body", rotation: FACING },
    ...[0, Math.PI].flatMap((turn): Part[] => [
      {
        geometry: emblem(0.56, 0.05),
        material: "accent",
        position: [0, 0, 0.09 * Math.cos(turn)],
        rotation: [0, turn, 0],
      },
      ...Array.from({ length: 20 }, (_, index): Part => {
        const angle = (index / 20) * Math.PI * 2;

        return {
          geometry: rimBead,
          material: "body",
          position: [Math.cos(angle) * 0.74, Math.sin(angle) * 0.74, 0.08 * Math.cos(turn)],
        };
      }),
    ]),
  ],
  rotation: [0.1, 0.45, 0],
  scale: 0.95,
};

export const coins: Model = {
  parts: [
    ...[
      { x: -0.5, z: -0.12, count: 6 },
      { x: 0.32, z: -0.3, count: 9 },
      { x: 0.62, z: 0.42, count: 3 },
    ].flatMap(({ x, z, count }) =>
      Array.from(
        { length: count },
        (_, level): Part => ({
          geometry: stackedCoin,
          material: "body",
          position: [
            x + Math.sin(level * 2.3 + x) * 0.03,
            level * STACKED_THICKNESS - 0.6,
            z + Math.cos(level * 1.7) * 0.03,
          ],
        }),
      ),
    ),
    { geometry: stackedCoin, material: "body", position: [-0.12, -0.34, 0.46], rotation: [1.25, 0, 0] },
    { geometry: emblem(0.2, 0.03), material: "accent", position: [-0.12, -0.323, 0.51], rotation: [-0.32, 0, 0] },
  ],
  rotation: [0.42, -0.1, 0],
  scale: 0.79,
};

function coinDisc(radius: number, thickness: number): BufferGeometry {
  const half = thickness / 2;
  const face = half * 0.7;
  const side: Point[] = [
    [0, -face],
    [radius * 0.82, -face],
    [radius * 0.86, -half],
    [radius * 0.96, -half],
    [radius, -half * 0.7],
  ];

  return lathe([...side, ...side.toReversed().map(([x, y]): Point => [x, -y])], 48);
}
