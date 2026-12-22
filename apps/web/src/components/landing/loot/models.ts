import { type BufferGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from "three";

import { bend, extrude, facet, lathe, polygon, shade, smooth } from "@/components/landing/loot/geometry";

type Vector = [number, number, number];

type Part = {
  geometry: BufferGeometry;
  material: "body" | "accent" | "glass" | "shadow";
  position?: Vector;
  rotation?: Vector;
  scale?: Vector;
};

export type Model = { parts: Part[]; rotation: Vector; scale: number };

const KNIFE_CENTER = { x: 0.47, y: -0.05 };
const KNIFE_RADIUS = 0.86;
const COIN_HEIGHT = 0.115;
const FLAT: Vector = [-Math.PI / 2, 0, 0.4];

const coin = lathe([
  [0, 0.035],
  [0.33, 0.035],
  [0.35, 0.055],
  [0.42, 0.055],
  [0.44, 0.035],
  [0.44, -0.035],
  [0.42, -0.055],
  [0.35, -0.055],
  [0.33, -0.035],
  [0, -0.035],
]);

const diamond = extrude(
  polygon([
    [0, 0.2],
    [0.13, 0],
    [0, -0.2],
    [-0.13, 0],
  ]),
  0.02,
  0.012,
);

const looseCoin: Part[] = [
  { geometry: coin, material: "body" },
  { geometry: diamond, material: "accent", position: [0, 0.04, 0], rotation: FLAT },
  { geometry: diamond, material: "accent", position: [0, -0.04, 0], rotation: FLAT },
];

const coins: Part[] = [
  { x: -0.4, z: -0.1, count: 7 },
  { x: 0.5, z: -0.2, count: 4 },
  { x: 0.12, z: 0.62, count: 2 },
].flatMap(({ x, z, count }): Part[] => [
  ...Array.from(
    { length: count },
    (_, level): Part => ({
      geometry: coin,
      material: "body",
      position: [x + Math.sin(level * 2.3) * 0.025, level * COIN_HEIGHT - 0.35, z + Math.cos(level * 1.7) * 0.025],
    }),
  ),
  { geometry: diamond, material: "accent", position: [x, (count - 1) * COIN_HEIGHT - 0.31, z], rotation: FLAT },
]);

const sword: Part[] = [
  {
    geometry: facet(new LatheGeometry([new Vector2(0.16, -0.65), new Vector2(0.125, 0.62), new Vector2(0, 0.98)], 4)),
    material: "body",
    position: [0, 0.4, 0],
    scale: [1, 1, 0.45],
  },
  {
    geometry: extrude(
      polygon([
        [-0.46, 0.1],
        [-0.4, -0.02],
        [-0.12, -0.08],
        [0.12, -0.08],
        [0.4, -0.02],
        [0.46, 0.1],
        [0.36, 0.08],
        [0.12, 0.06],
        [-0.12, 0.06],
        [-0.36, 0.08],
      ]),
      0.1,
      0.025,
    ),
    material: "accent",
    position: [0, -0.3, 0],
  },
  {
    geometry: lathe(
      Array.from({ length: 41 }, (_, step) => [0.062 + 0.01 * Math.sin(step * 1.25), step * 0.0115 - 0.23]),
    ),
    material: "accent",
    position: [0, -0.6, 0],
  },
  { geometry: shade(new SphereGeometry(0.115, 32, 24)), material: "body", position: [0, -0.9, 0] },
];

const knife: Part[] = [
  {
    geometry: extrude(
      crescent(158, 62, (along) => 0.19 * (1 - along) ** 0.65),
      0.02,
      0.045,
    ),
    material: "body",
  },
  {
    geometry: extrude(
      crescent(224, 160, (along) => 0.125 + 0.014 * Math.cos(along * Math.PI * 6)),
      0.1,
      0.035,
    ),
    material: "accent",
  },
  {
    geometry: extrude(
      crescent(163, 156, () => 0.165),
      0.12,
      0.03,
    ),
    material: "body",
  },
  { geometry: shade(new TorusGeometry(0.145, 0.045, 20, 48)), material: "body", position: [...onKnifeArc(236), 0] },
];

const potion: Part[] = [
  {
    geometry: lathe([
      ...smooth([
        [0, -0.57],
        [0.24, -0.55],
        [0.42, -0.42],
        [0.475, -0.22],
        [0.455, -0.06],
      ]),
      [0, -0.06],
    ]),
    material: "body",
  },
  {
    geometry: lathe(
      smooth([
        [0, -0.62],
        [0.26, -0.6],
        [0.45, -0.45],
        [0.52, -0.22],
        [0.47, 0.02],
        [0.32, 0.2],
        [0.18, 0.3],
        [0.15, 0.4],
        [0.15, 0.6],
      ]),
    ),
    material: "glass",
  },
  { geometry: shade(new TorusGeometry(0.17, 0.045, 16, 48)), material: "body", position: [0, 0.59, 0], rotation: FLAT },
  {
    geometry: lathe(
      smooth([
        [0, 0.58],
        [0.13, 0.6],
        [0.13, 0.68],
        [0.19, 0.74],
        [0.19, 0.82],
        [0.12, 0.88],
        [0, 0.89],
      ]),
    ),
    material: "accent",
  },
];

const rune: Part[] = [
  {
    geometry: extrude(
      polygon([
        [-0.3, 0.68],
        [0.26, 0.7],
        [0.5, 0.42],
        [0.52, -0.4],
        [0.28, -0.68],
        [-0.28, -0.7],
        [-0.52, -0.42],
        [-0.5, 0.4],
      ]),
      0.14,
      0.07,
    ),
    material: "accent",
  },
  ...[
    stroke([0, -0.42], [0, 0.42]),
    stroke([0, 0.42], [0.24, 0.16]),
    stroke([0.24, 0.16], [-0.24, -0.16]),
    stroke([-0.24, -0.16], [0, -0.42]),
  ].map((geometry): Part => ({ geometry, material: "body", position: [0, 0, 0.145] })),
];

const chest: Part[] = [
  { geometry: box(1.36, 0.62, 0.8), material: "accent", position: [0, -0.32, 0] },
  { geometry: chestLid(1.36, 0.4, 0.36), material: "accent", position: [0, 0.02, 0] },
  { geometry: box(1.42, 0.09, 0.86), material: "body", position: [0, -0.01, 0] },
  { geometry: box(1.42, 0.09, 0.86), material: "body", position: [0, -0.61, 0] },
  ...[-0.5, 0.5].flatMap((x): Part[] => [
    { geometry: box(0.13, 0.64, 0.86), material: "body", position: [x, -0.32, 0] },
    { geometry: chestLid(0.13, 0.43, 0.4), material: "body", position: [x, 0.02, 0] },
  ]),
  { geometry: box(0.26, 0.32, 0.08), material: "body", position: [0, -0.04, 0.45] },
  { geometry: box(0.05, 0.13, 0.03), material: "accent", position: [0, -0.07, 0.495] },
];

const hat: Part[] = [
  {
    geometry: bend(
      lathe([
        [0, -0.02],
        [0.5, -0.03],
        [0.86, -0.015],
        [0.88, 0.01],
        [0.84, 0.03],
        [0.4, 0.05],
      ]),
      (x, y, z) => [x, y + 0.12 * (x * x - z * z), z],
    ),
    material: "accent",
    position: [0, -0.5, 0],
  },
  {
    geometry: bend(
      lathe(
        smooth([
          [0.47, 0],
          [0.4, 0.25],
          [0.29, 0.6],
          [0.18, 0.95],
          [0.08, 1.25],
          [0, 1.4],
        ]),
      ),
      (x, y, z) => [x + 0.4 * Math.max(y - 0.45, 0) ** 2, y - 0.3 * Math.max(y - 0.85, 0) ** 2, z],
    ),
    material: "accent",
    position: [0, -0.5, 0],
  },
  {
    geometry: lathe([
      [0.45, 0.02],
      [0.49, 0.03],
      [0.455, 0.19],
      [0.41, 0.2],
    ]),
    material: "body",
    position: [0, -0.5, 0],
  },
  { geometry: diamond, material: "body", position: [0, -0.38, 0.49], scale: [1, 0.9, 2] },
];

const adventurer: Part[] = [
  {
    geometry: lathe(
      smooth([
        [0.5, -0.9],
        [0.44, -0.6],
        [0.32, -0.15],
        [0.3, 0.1],
        [0.24, 0.26],
        [0.1, 0.32],
      ]),
    ),
    material: "accent",
  },
  {
    geometry: lathe([
      [0, -0.99],
      [0.54, -0.99],
      [0.57, -0.96],
      [0.57, -0.91],
      [0.54, -0.88],
      [0, -0.88],
    ]),
    material: "body",
  },
  {
    geometry: shade(new TorusGeometry(0.325, 0.035, 16, 48)),
    material: "body",
    position: [0, -0.14, 0],
    rotation: FLAT,
  },
  {
    geometry: bend(new SphereGeometry(0.29, 48, 32), (x, y, z) => [x, y + 0.35 * Math.max(-z, 0) * (y > 0 ? 1 : 0), z]),
    material: "accent",
    position: [0, 0.5, 0],
    scale: [1, 1.12, 1],
  },
  {
    geometry: shade(new TorusGeometry(0.185, 0.035, 16, 48)),
    material: "body",
    position: [0, 0.49, 0.23],
    scale: [1, 1.2, 1],
  },
  {
    geometry: lathe([
      [0, -0.95],
      [0.035, -0.95],
      [0.035, 0.6],
      [0, 0.6],
    ]),
    material: "body",
    position: [0.6, 0, 0.2],
  },
  { geometry: gemstone(), material: "body", position: [0.6, 0.72, 0.2], scale: [0.26, 0.3, 0.26] },
  {
    geometry: new SphereGeometry(0.2, 32, 24),
    material: "shadow",
    position: [0, 0.49, 0.2],
    scale: [0.95, 1.15, 0.6],
  },
];

const shield: Part[] = [
  { geometry: heater(1), material: "body" },
  { geometry: heater(0.84), material: "accent", position: [0, 0, 0.05] },
  { geometry: extrude(rectangle(0.13, 1.28), 0.04, 0.02), material: "body", position: [0, 0, 0.13] },
  { geometry: extrude(rectangle(0.98, 0.13), 0.04, 0.02), material: "body", position: [0, 0.22, 0.12] },
  {
    geometry: shade(new SphereGeometry(0.16, 32, 24)),
    material: "body",
    position: [0, 0.22, 0.14],
    scale: [1, 1, 0.7],
  },
];

const HELMET_PROFILE: [number, number][] = [
  [0.46, -0.62],
  [0.52, -0.4],
  [0.54, 0],
  [0.5, 0.35],
  [0.32, 0.62],
  [0, 0.72],
];

const helmet: Part[] = [
  { geometry: lathe(smooth(HELMET_PROFILE)), material: "body" },
  { geometry: helmetBand([0.545, 0.02], [0.55, 0.13], 0.75), material: "accent" },
  { geometry: helmetBand([0.55, -0.28], [0.555, 0.06], 0.09), material: "accent" },
  {
    geometry: shade(new TorusGeometry(0.49, 0.05, 16, 48)),
    material: "accent",
    position: [0, -0.6, 0],
    rotation: FLAT,
  },
  {
    geometry: extrude(polygon([...arc(0.4752, 0.5), ...arc(0.36, 0.36).reverse()]), 0.05, 0.02),
    material: "accent",
    position: [0, 0.31, 0],
    rotation: [0, Math.PI / 2, 0],
  },
];

const gem: Part[] = [{ geometry: gemstone(), material: "body" }];

const key: Part[] = [
  ...[
    [-0.17, 0.62],
    [0.17, 0.62],
    [0, 0.88],
  ].map(
    ([x = 0, y = 0]): Part => ({
      geometry: shade(new TorusGeometry(0.17, 0.05, 20, 48)),
      material: "body",
      position: [x, y, 0],
    }),
  ),
  {
    geometry: lathe([
      [0, -0.9],
      [0.06, -0.88],
      [0.06, 0.24],
      [0.11, 0.27],
      [0.11, 0.33],
      [0.06, 0.36],
      [0.06, 0.52],
      [0, 0.54],
    ]),
    material: "body",
  },
  { geometry: box(0.3, 0.12, 0.08), material: "accent", position: [0.18, -0.76, 0] },
  { geometry: box(0.22, 0.12, 0.08), material: "accent", position: [0.14, -0.54, 0] },
];

export const MODELS = {
  sword: { parts: sword, rotation: [0.1, 0.5, -0.5], scale: 0.72 },
  hat: { parts: hat, rotation: [0.25, 0.3, 0.1], scale: 1 },
  coin: { parts: looseCoin, rotation: [0.75, 0.3, 0], scale: 2 },
  coins: { parts: coins, rotation: [0.55, 0.3, 0], scale: 0.95 },
  rune: { parts: rune, rotation: [0.1, 0.45, 0.12], scale: 1.05 },
  chest: { parts: chest, rotation: [0.4, -0.5, 0], scale: 0.95 },
  knife: { parts: knife, rotation: [0.1, -0.35, -0.15], scale: 0.95 },
  adventurer: { parts: adventurer, rotation: [0.15, -0.3, 0], scale: 0.9 },
  gem: { parts: gem, rotation: [0.3, 0.3, 0.2], scale: 0.85 },
  shield: { parts: shield, rotation: [0.05, 0.45, -0.1], scale: 0.95 },
  potion: { parts: potion, rotation: [0.2, 0, 0.14], scale: 1 },
  helmet: { parts: helmet, rotation: [0.15, -0.45, 0.05], scale: 1 },
  key: { parts: key, rotation: [0.1, 0.4, 0.7], scale: 0.85 },
} satisfies Record<string, Model>;

export type ModelName = keyof typeof MODELS;

function gemstone(): BufferGeometry {
  return facet(
    new LatheGeometry([new Vector2(0, -0.85), new Vector2(0.8, 0.2), new Vector2(0.5, 0.6), new Vector2(0, 0.6)], 8),
  );
}

function rectangle(width: number, height: number) {
  return polygon([
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ]);
}

function box(width: number, height: number, depth: number): BufferGeometry {
  return extrude(rectangle(width, height), depth - 0.04, 0.02);
}

function chestLid(width: number, depth: number, height: number): BufferGeometry {
  const curve = Array.from({ length: 33 }, (_, index): [number, number] => {
    const angle = (index / 32) * Math.PI;

    return [Math.cos(angle) * depth, Math.sin(angle) * height];
  });

  return extrude(polygon(curve), width - 0.04, 0.02).rotateY(Math.PI / 2);
}

function heater(size: number): BufferGeometry {
  const right = Array.from({ length: 25 }, (_, index): [number, number] => {
    const along = index / 24;

    return [0.62 * size * Math.cos((along * Math.PI) / 2) ** 0.75, (0.1 - 0.95 * along) * size];
  });
  const left = right.slice(0, -1).map(([x, y]): [number, number] => [-x, y]);

  return extrude(
    polygon([[-0.62 * size, 0.68 * size], ...left, ...right.toReversed(), [0.62 * size, 0.68 * size]]),
    0.08,
    0.03,
  );
}

function helmetBand(bottom: [number, number], top: [number, number], halfAngle: number): BufferGeometry {
  return lathe([bottom, top], { start: -halfAngle, length: halfAngle * 2 });
}

function arc(radiusX: number, radiusY: number): [number, number][] {
  return Array.from({ length: 33 }, (_, index) => {
    const angle = (index / 32) * Math.PI;

    return [Math.cos(angle) * radiusX, Math.sin(angle) * radiusY];
  });
}

function stroke([fromX, fromY]: [number, number], [toX, toY]: [number, number]): BufferGeometry {
  const length = Math.hypot(toX - fromX, toY - fromY);

  return extrude(rectangle(length + 0.07, 0.07), 0.02, 0.012)
    .rotateZ(Math.atan2(toY - fromY, toX - fromX))
    .translate((fromX + toX) / 2, (fromY + toY) / 2, 0);
}

function onKnifeArc(degrees: number, offset = 0): [number, number] {
  const angle = (degrees * Math.PI) / 180;

  return [
    KNIFE_CENTER.x + Math.cos(angle) * (KNIFE_RADIUS + offset),
    KNIFE_CENTER.y + Math.sin(angle) * (KNIFE_RADIUS + offset),
  ];
}

function crescent(from: number, to: number, halfWidth: (along: number) => number) {
  const steps = Array.from({ length: 49 }, (_, index) => index / 48);
  const at = (along: number) => from + (to - from) * along;
  const outer = steps.map((along) => onKnifeArc(at(along), halfWidth(along)));
  const inner = steps.map((along) => onKnifeArc(at(along), -halfWidth(along)));

  return polygon([...outer, ...inner.slice(0, halfWidth(1) === 0 ? -1 : undefined).reverse()]);
}
