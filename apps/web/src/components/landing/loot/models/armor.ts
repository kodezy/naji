import {
  ConeGeometry,
  LatheGeometry,
  OctahedronGeometry,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";

import {
  bend,
  box,
  contains,
  extrude,
  lathe,
  type Point,
  polygon,
  rounded,
  shade,
  tint,
  tube,
} from "@/components/landing/loot/geometry";
import { emblem } from "@/components/landing/loot/models/emblem";
import type { Model, Part, Vector } from "@/components/landing/loot/models/model";

const HELMET_RADIUS = 0.54;
const DOME_BASE = 0.08;
const CROWN_POINTS = 8;
const SIDES = [-1, 1] as const;

const visor: Point[] = [
  [0.07, -0.06],
  [0.2, 0.05],
  [0.4, 0.13],
  [0.43, 0.02],
  [0.3, -0.09],
  [0.13, -0.14],
];

export const hornedHelmet: Model = {
  parts: [
    { geometry: helmetShell(), material: "accent" },
    ...SIDES.flatMap((side): Part[] => [
      {
        geometry: tube(
          [
            [side * 0.42, 0.26, 0],
            [side * 0.72, 0.28, 0.02],
            [side * 0.93, 0.5, 0.04],
            [side * 0.88, 0.92, 0.08],
          ],
          (along) => 0.135 * (1 - along) ** 0.7 * (1 + 0.05 * Math.sin(along * 60)) + 0.006,
        ),
        material: "body",
      },
      {
        geometry: shade(new TorusGeometry(0.135, 0.035, 12, 32)),
        material: "accent",
        position: [side * 0.52, 0.255, 0],
        rotation: [0, Math.PI / 2, 0],
      },
      {
        geometry: tube(
          visor.map(([x, y]) => onHelmet([x * side, y])),
          () => 0.02,
          true,
        ),
        material: "body",
      },
      ...[0.1, 0.19, 0.28].map(
        (x): Part => ({
          geometry: tube(
            [-0.32, -0.42, -0.52].map((y) => onHelmet([x * side, y])),
            () => 0.017,
          ),
          material: "shadow",
        }),
      ),
    ]),
    {
      geometry: tube(
        [0.5, 0.3, 0.1, -0.1, -0.3, -0.5, -0.7].map((y) => onHelmet([0, y])),
        (along) => 0.045 - 0.015 * along,
      ),
      material: "body",
    },
    {
      geometry: tube(
        Array.from({ length: 24 }, (_, index): Vector => {
          const angle = (index / 24) * Math.PI * 2;
          const front = Math.max(Math.cos(angle), 0);

          return [Math.sin(angle) * HELMET_RADIUS, -0.66 - 0.12 * front ** 2, Math.cos(angle) * HELMET_RADIUS];
        }),
        () => 0.045,
        true,
      ),
      material: "body",
    },
    ...[55, 78, 101, 124, 147].map((degrees, index): Part => {
      const angle = (degrees * Math.PI) / 180;
      const height = 0.32 - Math.abs(index - 1.5) * 0.05;
      const reach = HELMET_RADIUS + height * 0.4;

      return {
        geometry: shade(new ConeGeometry(0.09, height, 16)),
        material: "accent",
        position: [0, DOME_BASE + Math.sin(angle) * reach, Math.cos(angle) * reach],
        rotation: [Math.PI / 2 - angle, 0, 0],
        scale: [0.55, 1, 1],
      };
    }),
  ],
  rotation: [0.1, -0.35, 0],
  scale: 0.78,
};

export const dragonShield: Model = {
  parts: [
    {
      geometry: bend(new PlaneGeometry(1, 1, 32, 48), (x, y) => onShield(x * 2, 0.5 - y), Math.PI),
      material: "accent",
    },
    { geometry: tube(shieldRim(), () => 0.055, true), material: "body" },
    ...(
      [
        [-0.8, 0.09],
        [0.8, 0.09],
        [-0.84, 0.45],
        [0.84, 0.45],
        [0, 0.86],
      ] as Point[]
    ).map(
      ([across, down]): Part => ({
        geometry: shade(new SphereGeometry(0.045, 16, 12)),
        material: "body",
        position: onShield(across, down),
      }),
    ),
    { geometry: emblem(0.44, 0.06), material: "body", position: [0, 0.2, 0.22] },
  ],
  rotation: [0, 0.3, 0],
  scale: 0.95,
};

export const tacticalGloves: Model = {
  parts: [
    ...glove().map(
      (part): Part => ({ ...part, position: [0.36, 0.02, -0.18], rotation: [0, 0, -0.38], scale: [-1, 1, 1] }),
    ),
    ...glove().map((part): Part => ({ ...part, position: [-0.3, -0.04, 0.16], rotation: [0, 0, 0.3] })),
  ],
  rotation: [0, 0.15, 0],
  scale: 0.93,
};

export const cloak: Model = {
  parts: [
    {
      geometry: bend(new PlaneGeometry(1, 1, 72, 40), (x, y) => onCloak(x * 2, 0.5 - y), Math.PI),
      material: "accent",
    },
    { geometry: tube(cloakTrim(onCloak), () => 0.022), material: "body" },
    {
      geometry: bend(new PlaneGeometry(1, 1, 48, 16), (x, y) => onMantle(x * 2, 0.5 - y), Math.PI),
      material: "accent",
    },
    { geometry: tube(cloakTrim(onMantle), () => 0.022), material: "body" },
    {
      geometry: shade(new TorusGeometry(0.27, 0.085, 16, 48)),
      material: "accent",
      position: [0, 0.8, -0.05],
      rotation: [Math.PI / 2 - 0.35, 0, 0],
      scale: [1, 0.75, 1],
    },
    ...SIDES.map(
      (side): Part => ({
        geometry: shade(new OctahedronGeometry(0.09)),
        material: "body",
        position: [side * 0.17, 0.72, 0.24],
        scale: [1, 1, 0.5],
      }),
    ),
    {
      geometry: tube(
        [
          [-0.17, 0.72, 0.26],
          [0, 0.64, 0.29],
          [0.17, 0.72, 0.26],
        ],
        () => 0.018,
      ),
      material: "body",
    },
  ],
  rotation: [0.1, 0.3, -0.12],
  scale: 0.88,
};

export const crown: Model = {
  parts: [
    {
      geometry: lathe([
        [0.7, -0.5],
        [0.78, -0.5],
        [0.8, -0.46],
        [0.8, -0.38],
        [0.76, -0.34],
        [0.77, -0.12],
        [0.81, -0.08],
        [0.81, -0.02],
        [0.72, 0.02],
      ]),
      material: "body",
    },
    {
      geometry: lathe([
        [0.7, -0.3],
        [0.66, 0.08],
        [0.4, 0.26],
        [0, 0.3],
      ]),
      material: "accent",
    },
    ...Array.from({ length: CROWN_POINTS }, (_, index) => (index / CROWN_POINTS) * Math.PI * 2).flatMap(
      (angle, index): Part[] => {
        const tall = index % 2 === 0;
        const height = tall ? 0.62 : 0.42;
        const around = (radius: number, y: number): Vector => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];

        return [
          {
            geometry: extrude(
              polygon([
                [-0.23, 0],
                [0.23, 0],
                [0.07, height * 0.45],
                [0, height],
                [-0.07, height * 0.45],
              ]),
              0.03,
              0.02,
            ),
            material: "body",
            position: around(0.76, -0.06),
            rotation: [0, angle, 0],
          },
          {
            geometry: shade(new SphereGeometry(tall ? 0.075 : 0.055, 20, 14)),
            material: "body",
            position: around(0.76, height - 0.04),
          },
          {
            geometry: shade(new OctahedronGeometry(tall ? 0.1 : 0.07)),
            material: "accent",
            position: around(0.79, -0.23),
            rotation: [0, angle, 0],
            scale: [1, 1, 0.5],
          },
        ];
      },
    ),
  ],
  rotation: [0.32, 0.2, 0],
  scale: 0.96,
};

function onHelmet([x, y]: Point): Vector {
  const radius = helmetRadius(y);

  return [x, y, Math.sqrt(Math.max(radius ** 2 - x ** 2, 0)) + 0.008];
}

function helmetRadius(y: number): number {
  const dome = Math.min(Math.max((y - DOME_BASE) / HELMET_RADIUS, 0), 1);

  return HELMET_RADIUS * Math.sqrt(1 - dome ** 2);
}

function helmetShell() {
  const top = DOME_BASE + HELMET_RADIUS;
  const profile = Array.from({ length: 73 }, (_, index) => {
    const y = -0.66 + (top + 0.66) * Math.sin(((index / 72) * Math.PI) / 2);

    return new Vector2(helmetRadius(y), y);
  });
  const shell = bend(
    new LatheGeometry(profile, 80),
    (x, y, z) => {
      const chin = Math.min(Math.max((-0.4 - y) / 0.26, 0), 1);

      return [x, y - 0.12 * chin * (Math.max(z, 0) / HELMET_RADIUS) ** 2, z];
    },
    Math.PI,
  );

  return tint(shell, (x, y, z) => (z > 0 && contains(visor, Math.abs(x), y) ? 0.02 : 1.1));
}

function onShield(across: number, down: number): Vector {
  const taper = Math.cos((Math.max(down - 0.35, 0) / 0.65) * (Math.PI / 2)) ** 0.75;
  const shoulder = 0.1 * across ** 2 * (1 - down) ** 2;

  return [across * 0.72 * taper, 0.86 - down * 1.78 - shoulder, 0.2 * (1 - (across * taper) ** 2) * (1 - down ** 4)];
}

function shieldRim(): Vector[] {
  const right = Array.from({ length: 15 }, (_, index) => onShield(1, index / 15));
  const left = right.toReversed().map(([x, y, z]): Vector => [-x, y, z]);
  const top = [-0.6, -0.2, 0.2, 0.6].map((across) => onShield(across, 0));

  return [...right, onShield(0, 1), ...left, ...top];
}

function onCloak(across: number, down: number): Vector {
  const width = 0.3 + 0.44 * down ** 0.7;
  const fold = Math.cos(across * Math.PI * 4) * 0.075 * down;
  const drape = 0.14 * (1 - across ** 2);

  return [across * width, 0.76 - 1.6 * down - 0.06 * (1 - across ** 2) * down, fold + drape * (1 - down * 0.5)];
}

function onMantle(across: number, down: number): Vector {
  const [x, y, z] = onCloak(across, down * 0.3);

  return [x * 1.12, y + 0.02 - 0.05 * down * (1 - Math.abs(across)), z + 0.07];
}

function cloakTrim(surface: (across: number, down: number) => Vector): Vector[] {
  const drops = [0.05, 0.25, 0.5, 0.75];

  return [
    ...drops.map((down) => surface(-1, down)),
    ...Array.from({ length: 25 }, (_, index) => surface(index / 12 - 1, 1)),
    ...drops.toReversed().map((down) => surface(1, down)),
  ];
}

function glove(): Part[] {
  const fingers: [Point, Point][] = [
    [
      [-0.25, 0.2],
      [-0.35, 0.68],
    ],
    [
      [-0.085, 0.24],
      [-0.12, 0.86],
    ],
    [
      [0.085, 0.24],
      [0.1, 0.8],
    ],
    [
      [0.245, 0.18],
      [0.31, 0.6],
    ],
  ];

  return [
    {
      geometry: extrude(
        polygon(
          rounded([
            [-0.27, -0.42],
            [0.25, -0.42],
            [0.34, -0.05],
            [0.32, 0.26],
            [0, 0.34],
            [-0.33, 0.28],
            [-0.35, -0.05],
          ]),
        ),
        0.05,
        0.09,
      ),
      material: "accent",
    },
    {
      geometry: finger([
        [-0.24, -0.2],
        [-0.46, 0],
        [-0.56, 0.32],
      ]),
      material: "accent",
    },
    ...fingers.flatMap(([base, tip]): Part[] => {
      const [baseX, baseY] = base;
      const [tipX, tipY] = tip;
      const lean = Math.atan2(tipY - baseY, tipX - baseX) - Math.PI / 2;
      const at = (along: number): Point => [baseX + (tipX - baseX) * along, baseY + (tipY - baseY) * along];
      const plate = (along: number, height: number, depth: number) => {
        const [x, y] = at(along);

        return box(0.125, height, 0.06, 0.025).rotateZ(lean).translate(x, y, depth);
      };

      return [
        { geometry: finger([base, at(0.5), tip]), material: "accent" },
        { geometry: plate(0.12, 0.15, 0.115), material: "body" },
        { geometry: plate(0.5, 0.13, 0.085), material: "body" },
      ];
    }),
    {
      geometry: extrude(
        polygon([
          [-0.17, -0.24],
          [0.15, -0.24],
          [0.22, 0],
          [0.17, 0.12],
          [-0.19, 0.12],
          [-0.24, 0],
        ]),
        0.03,
        0.02,
      ).translate(0, 0, 0.13),
      material: "body",
    },
    {
      geometry: lathe([
        [0.25, -0.34],
        [0.27, -0.45],
        [0.32, -0.76],
        [0.35, -0.79],
        [0.3, -0.8],
      ]).scale(1, 1, 0.6),
      material: "accent",
    },
    {
      geometry: lathe([
        [0.27, -0.56],
        [0.315, -0.55],
        [0.3, -0.43],
        [0.26, -0.42],
      ]).scale(1, 1, 0.62),
      material: "body",
    },
    { geometry: box(0.15, 0.17, 0.05).translate(0.08, -0.49, 0.2), material: "accent" },
  ];
}

function finger(path: Point[]) {
  return tube(
    path.map(([x, y]): Vector => [x, y, 0]),
    (along) => 0.092 * Math.sqrt(Math.max(1 - (Math.max(along - 0.84, 0) / 0.16) ** 2, 0.0001)),
  );
}
