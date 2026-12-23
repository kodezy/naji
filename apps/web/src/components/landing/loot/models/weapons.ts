import {
  type BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import {
  box,
  ellipse,
  extrude,
  lathe,
  type Point,
  polygon,
  ribbon,
  shade,
  tube,
} from "@/components/landing/loot/geometry";
import { emblem } from "@/components/landing/loot/models/emblem";
import type { Model, Part, Vector } from "@/components/landing/loot/models/model";

const ALONG_BARREL: Vector = [0, 0, -Math.PI / 2];
const CHAIN_LINKS = 34;

const lash = new CatmullRomCurve3(
  (
    [
      [-0.62, -0.28],
      [-0.56, 0.3],
      [-0.12, 0.74],
      [0.46, 0.66],
      [0.6, 0.2],
      [0.18, -0.06],
      [0.06, -0.42],
      [0.4, -0.72],
      [0.78, -0.56],
    ] as Point[]
  ).map(([x, y], index) => new Vector3(x, y, Math.sin(index) * 0.06)),
);

export const chainWhip: Model = {
  parts: [
    { geometry: chain(), material: "body" },
    {
      geometry: grip([-0.76, -0.94], [-0.63, -0.32], 0.085),
      material: "accent",
    },
    { geometry: shade(new SphereGeometry(0.115, 24, 16)), material: "body", position: [-0.77, -0.97, 0] },
    { geometry: shade(new TorusGeometry(0.09, 0.03, 12, 32)), material: "body", position: [-0.625, -0.3, 0] },
    {
      geometry: shade(new ConeGeometry(0.075, 0.3, 4)),
      material: "accent",
      position: [0.88, -0.45, 0],
      rotation: [0, 0, -0.78],
    },
  ],
  rotation: [0, 0.2, 0],
  scale: 0.73,
};

export const scimitar: Model = {
  parts: [
    {
      geometry: extrude(
        polygon(
          ribbon(
            [
              [-0.3, -0.42],
              [0.06, -0.06],
              [0.32, 0.4],
              [0.36, 0.98],
            ],
            (along) => (0.095 + 0.06 * Math.sin(along * Math.PI * 0.8)) * Math.min((1 - along) * 4, 1) ** 0.7,
          ),
        ),
        0.01,
        0.04,
      ),
      material: "body",
    },
    {
      geometry: extrude(
        polygon(
          ribbon(
            [
              [-0.27, -0.34],
              [0.05, 0],
              [0.27, 0.38],
              [0.31, 0.68],
            ],
            (along) => 0.018 * (1 - along * 0.7),
          ),
        ),
        0.092,
        0.004,
      ),
      material: "accent",
    },
    {
      geometry: tube(
        [
          [-0.56, -0.24, 0],
          [-0.46, -0.32, 0],
          [-0.33, -0.46, 0],
          [-0.2, -0.62, 0],
          [-0.24, -0.82, 0],
          [-0.44, -0.93, 0],
          [-0.62, -0.88, 0],
        ],
        (along) => 0.055 - 0.02 * along,
      ),
      material: "accent",
    },
    { geometry: shade(new SphereGeometry(0.075, 24, 16)), material: "accent", position: [-0.57, -0.23, 0] },
    { geometry: grip([-0.34, -0.46], [-0.64, -0.82], 0.07), material: "accent" },
    { geometry: shade(new SphereGeometry(0.115, 24, 16)), material: "body", position: [-0.67, -0.86, 0] },
  ],
  rotation: [0, 0.25, -0.1],
  scale: 0.82,
};

export const clawKnife: Model = {
  parts: [
    {
      geometry: extrude(
        polygon(
          ribbon(
            [
              [0.06, 0.34],
              [-0.34, 0.34],
              [-0.7, 0.08],
              [-0.86, -0.42],
            ],
            (along) => 0.17 * (1 - along) ** 0.62,
          ),
          [
            [-0.12, 0.36],
            [-0.28, 0.33],
            [-0.42, 0.26],
          ].map((center, index) => ellipse(0.045 - index * 0.007, 0.045 - index * 0.007, center as Point).reverse()),
        ),
        0.01,
        0.035,
      ),
      material: "body",
    },
    { geometry: box(0.12, 0.44, 0.16, 0.03), material: "body", position: [0.08, 0.32, 0], rotation: [0, 0, -0.15] },
    {
      geometry: extrude(
        polygon(
          ribbon(
            [
              [0.1, 0.32],
              [0.4, 0.2],
              [0.6, -0.08],
              [0.66, -0.4],
            ],
            (along) => 0.115 + 0.014 * Math.cos(along * Math.PI * 6),
          ),
        ),
        0.09,
        0.035,
      ),
      material: "accent",
    },
    ...[-1, 1].flatMap((side) =>
      [
        [0.27, 0.26],
        [0.51, 0.08],
        [0.64, -0.22],
      ].map(
        ([x = 0, y = 0]): Part => ({
          geometry: shade(new SphereGeometry(0.04, 16, 12)),
          material: "body",
          position: [x, y, side * 0.07],
          scale: [1, 1, 0.5],
        }),
      ),
    ),
    { geometry: shade(new TorusGeometry(0.155, 0.045, 16, 48)), material: "body", position: [0.67, -0.56, 0] },
  ],
  rotation: [0, 0.2, 0],
  scale: 0.93,
};

export const sword: Model = {
  parts: [
    {
      geometry: extrude(
        polygon([
          [-0.13, -0.42],
          [0.13, -0.42],
          [0.1, -0.05],
          [0.135, 0.45],
          [0.1, 0.72],
          [0, 1],
          [-0.1, 0.72],
          [-0.135, 0.45],
          [-0.1, -0.05],
        ]),
        0.01,
        0.05,
      ),
      material: "body",
    },
    { geometry: box(0.045, 0.78, 0.118, 0.01), material: "accent", position: [0, 0.02, 0] },
    ...[-1, 1].map(
      (side): Part => ({
        geometry: extrude(
          polygon(
            [
              [0, -0.52],
              [0.16, -0.5],
              [0.34, -0.42],
              [0.5, -0.2],
              [0.38, -0.27],
              [0.34, -0.17],
              [0.25, -0.29],
              [0.18, -0.24],
              [0.12, -0.36],
              [0, -0.36],
            ].map(([x = 0, y = 0]): Point => [x * side, y]),
          ),
          0.08,
          0.025,
        ),
        material: "accent",
      }),
    ),
    {
      geometry: shade(new OctahedronGeometry(0.115)),
      material: "body",
      position: [0, -0.43, 0.06],
      scale: [0.8, 1, 0.8],
    },
    { geometry: grip([0, -0.5], [0, -0.84], 0.062), material: "accent" },
    { geometry: shade(new OctahedronGeometry(0.13)), material: "body", position: [0, -0.92, 0] },
  ],
  rotation: [0.1, 0.35, 0.72],
  scale: 0.96,
};

export const sniperRifle: Model = {
  parts: [
    {
      geometry: lathe(
        [
          [0, -1],
          [0.05, -1],
          [0.05, -0.965],
          [0.03, -0.96],
          [0.03, -0.94],
          [0.05, -0.935],
          [0.05, -0.9],
          [0.03, -0.895],
          [0.03, -0.875],
          [0.05, -0.87],
          [0.05, -0.83],
          [0.027, -0.8],
          [0.032, -0.2],
          [0, -0.2],
        ],
        32,
      ),
      material: "body",
      rotation: ALONG_BARREL,
    },
    { geometry: box(0.62, 0.11, 0.1, 0.03), material: "accent", position: [-0.18, -0.01, 0] },
    ...[-1, 1].flatMap((side) => [
      ...[-0.4, -0.29, -0.18, -0.07, 0.04].map(
        (x): Part => ({
          geometry: box(0.065, 0.035, 0.012, 0.004),
          material: "shadow",
          position: [x, 0, side * 0.049],
        }),
      ),
      {
        geometry: tube(
          [
            [-0.36, -0.06, side * 0.03],
            [-0.41, -0.22, side * 0.09],
            [-0.46, -0.4, side * 0.15],
          ],
          (along) => (along > 0.9 ? 0.028 : 0.017),
        ),
        material: "accent",
      } satisfies Part,
    ]),
    {
      geometry: extrude(
        polygon([
          [0.1, 0.055],
          [0.56, 0.055],
          [0.6, 0.02],
          [0.6, -0.08],
          [0.52, -0.11],
          [0.1, -0.09],
        ]),
        0.06,
        0.015,
      ),
      material: "body",
    },
    { geometry: box(0.52, 0.03, 0.05, 0.008), material: "accent", position: [0.28, 0.07, 0] },
    {
      geometry: extrude(
        polygon([
          [0.2, -0.08],
          [0.35, -0.09],
          [0.33, -0.27],
          [0.2, -0.24],
        ]),
        0.035,
        0.012,
      ),
      material: "accent",
    },
    {
      geometry: extrude(
        polygon([
          [0.47, -0.08],
          [0.59, -0.07],
          [0.67, -0.31],
          [0.57, -0.34],
          [0.52, -0.24],
        ]),
        0.04,
        0.018,
      ),
      material: "accent",
    },
    {
      geometry: tube(
        [
          [0.36, -0.1, 0],
          [0.38, -0.18, 0],
          [0.48, -0.18, 0],
          [0.51, -0.12, 0],
        ],
        () => 0.01,
      ),
      material: "accent",
    },
    {
      geometry: extrude(
        polygon(
          [
            [0.57, 0.03],
            [0.95, 0.045],
            [0.95, -0.27],
            [0.86, -0.27],
            [0.68, -0.11],
            [0.57, -0.09],
          ],
          [
            [
              [0.71, -0.07],
              [0.89, -0.21],
              [0.89, -0.03],
              [0.71, -0.03],
            ],
          ],
        ),
        0.04,
        0.014,
      ),
      material: "body",
    },
    { geometry: box(0.22, 0.045, 0.075), material: "accent", position: [0.79, 0.06, 0] },
    { geometry: box(0.05, 0.35, 0.09), material: "accent", position: [0.97, -0.11, 0] },
    {
      geometry: tube(
        [
          [0.44, 0.01, 0.04],
          [0.45, -0.01, 0.1],
          [0.47, -0.05, 0.14],
        ],
        (along) => (along > 0.75 ? 0.024 : 0.012),
      ),
      material: "body",
    },
    {
      geometry: lathe(
        [
          [0, 0.02],
          [0.058, 0.02],
          [0.064, 0],
          [0.068, 0],
          [0.068, 0.17],
          [0.036, 0.25],
          [0.036, 0.42],
          [0.056, 0.48],
          [0.056, 0.58],
          [0, 0.58],
        ],
        32,
      ),
      material: "accent",
      rotation: ALONG_BARREL,
      position: [0, 0.18, 0],
    },
    { geometry: box(0.07, 0.06, 0.07, 0.015), material: "body", position: [0.33, 0.225, 0] },
    ...[0.27, 0.4].map(
      (x): Part => ({ geometry: box(0.045, 0.1, 0.08, 0.01), material: "body", position: [x, 0.12, 0] }),
    ),
    { geometry: emblem(0.05, 0.01), material: "accent", position: [0.17, -0.015, 0.047] },
  ],
  rotation: [0.05, 0.3, -0.22],
  scale: 0.97,
};

function grip([fromX, fromY]: Point, [toX, toY]: Point, radius: number): BufferGeometry {
  const length = Math.hypot(toX - fromX, toY - fromY);
  const wraps = Array.from({ length: 9 }, (_, index): Point[] => {
    const start = (index / 9) * length;

    return [
      [radius * 0.86, start],
      [radius, start + length * 0.03],
      [radius, start + length * 0.085],
    ];
  }).flat();

  return lathe([[0, 0], ...wraps, [radius * 0.86, length], [0, length]], 32)
    .rotateZ(Math.atan2(toY - fromY, toX - fromX) - Math.PI / 2)
    .translate(fromX, fromY, 0);
}

function chain(): BufferGeometry {
  return mergeGeometries(
    Array.from({ length: CHAIN_LINKS }, (_, index) => {
      const along = (index + 0.5) / CHAIN_LINKS;
      const center = lash.getPointAt(along);
      const direction = lash.getTangentAt(along);
      const size = 1 - along * 0.35;

      return shade(new TorusGeometry(0.058, 0.021, 8, 16))
        .scale(1.35 * size, size, size)
        .rotateX(index % 2 === 0 ? 0.5 : Math.PI / 2 + 0.5)
        .rotateZ(Math.atan2(direction.y, direction.x))
        .translate(center.x, center.y, center.z);
    }),
  );
}
